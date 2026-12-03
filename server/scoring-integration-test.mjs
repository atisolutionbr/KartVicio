import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import pg from 'pg';
if(!/^kv_scoring_review_[0-9]+$/.test(process.env.PGDATABASE || ''))throw Error('Disposable database required');
const db=new pg.Pool({password:process.env.POSTGRES_PASSWORD});
const owner='score-test@example.com',password=crypto.randomBytes(24).toString('hex'),salt=crypto.randomBytes(16).toString('hex');
const target='68afb75582eaf03023cf1ed0';
let app,cookie='';
const read=async(id)=>(await db.query("SELECT data FROM kartvicio.records WHERE entity='ResultadoEtapa' AND id=$1",[id])).rows[0]?.data;
const insert=async(entity,id,data)=>db.query('INSERT INTO kartvicio.records VALUES($1,$2,$3)',[entity,id,{id,...data}]);
async function request(path,data){return fetch('http://127.0.0.1:6300'+path,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(data)});}
async function call(entity,action,data){const r=await request('/api/entities/'+entity+'/'+action,data);const value=await r.json();assert.equal(r.status,200,JSON.stringify(value));return value;}
try{
 await db.query(`CREATE SCHEMA kartvicio; CREATE TABLE kartvicio.records(entity text,id text,data jsonb,PRIMARY KEY(entity,id));
 CREATE TABLE kartvicio.migrations(name text PRIMARY KEY,applied_at timestamptz DEFAULT now());
 INSERT INTO kartvicio.migrations(name) VALUES('base44-initial');
 CREATE TABLE kartvicio.accounts(email text PRIMARY KEY,password_hash text,full_name text);`);
 await db.query('INSERT INTO kartvicio.accounts VALUES($1,$2,$3)',[owner,salt+':'+crypto.scryptSync(password,salt,64).toString('hex'),'Score test']);
 await insert('Usuario','owner',{email:owner,permissao:'admin',ativo:true});
 await insert('Campeonato','camp',{nome:'Synthetic scoring',ano:2026});
 for(const [id,nome] of [[target,'Jonatha Soares'],['other','Audit Driver']]){
  await insert('Piloto',id,{nome,ativo:true});
  await insert('InscricaoPiloto','link-'+id,{piloto_nome:nome,piloto_id:id,campeonato_id:'camp',ativo:true});
 }
 for(const id of ['s1','s2','s3'])await insert('Etapa',id,{campeonato_id:'camp',ano:2026,numero_etapa:Number(id.slice(1)),dobrar_pontos:id==='s2',finalizada:false});
 await insert('TabelaPontosCampeonato','table',{campeonato_id:'camp',posicao:1,pontos:25});
 await insert('ResultadoEtapa','r1',{etapa_id:'s1',ano:2026,piloto_nome:'Audit Driver',posicao:1,pontos:25,created_date:'2026-12-02T10:00:00Z',pontos_totais:30,pontos_melhor_volta:2,tipos_ponto_aplicados:[{valor:3}]});
 await db.query("INSERT INTO kartvicio.records SELECT entity,'r1copy',data || '{\"id\":\"r1copy\",\"created_date\":\"2026-12-03T10:00:00Z\"}'::jsonb FROM kartvicio.records WHERE id='r1'");
 await insert('ResultadoEtapa','r2',{campeonato_id:'camp',etapa_id:'s2',ano:2026,piloto_nome:'Jonatha Soares',posicao:1,pontos:50,pontos_totais:50});
 await insert('Penalidade','legacy',{etapa_id:'s1',piloto_nome:'Audit Driver',tipo:'tempo',pontos_penalidade:2});
 app=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:6300',LOCAL_ADMIN_EMAIL:owner},stdio:['ignore','pipe','pipe']});
 let output='';app.stdout.on('data',b=>output+=b);app.stderr.on('data',b=>output+=b);
 for(let i=0;i<100;i++){
  if(app.exitCode!==null)throw Error(output);
  try{const response=await fetch('http://127.0.0.1:6300/api/auth/me');if(response.status===401)break;}catch{}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 const login=await request('/api/auth/login',{email:owner,password});assert.equal(login.status,200,await login.clone().text());cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await db.query("SELECT count(*) FROM kartvicio.records WHERE entity='ResultadoEtapa' AND data->>'etapa_id'='s1'")).rows[0].count,'1');
 assert.equal((await db.query("SELECT count(*) FROM kartvicio.resultados_excluidos")).rows[0].count,'1');
 assert.equal((await read('r1')).pontos_totais,28);assert.equal((await read('r1')).campeonato_id,'camp');
 assert.equal((await read('r2')).pontos_totais,51);assert.equal((await read('r2')).piloto_id,target);
 const penalty=await call('Penalidade','create',{data:{campeonato_id:'camp',etapa_id:'s1',piloto_nome:'Audit Driver',tipo:'tempo',pontos_penalidade:3}});
 assert.equal((await read('r1')).pontos_totais,25);
 await call('Penalidade','update',{id:penalty.id,data:{pontos_penalidade:-1}});
 assert.equal((await read('r1')).pontos_totais,27);
 await call('Penalidade','delete',{id:penalty.id});assert.equal((await read('r1')).pontos_totais,28);
 const [p1,p2]=await Promise.all([2,3].map(points=>call('Penalidade','create',{data:{campeonato_id:'camp',etapa_id:'s1',piloto_nome:'Audit Driver',tipo:'tempo',pontos_penalidade:points}})));
 assert.equal((await read('r1')).pontos_totais,23);
 await call('Penalidade','update',{id:p1.id,data:{etapa_id:'s2',piloto_nome:'Jonatha Soares'}});
 assert.equal((await read('r1')).pontos_totais,25);assert.equal((await read('r2')).pontos_totais,49);
 for(let i=0;i<2;i++){const updated=await call('ResultadoEtapa','bulkUpdate',{records:[{id:'r2',pontos_totais:999}]});assert.equal(updated[0].pontos_totais,49);}
 const bad=await request('/api/entities/ResultadoEtapa/bulkUpdate',{records:[{id:'r2',pontos_melhor_volta:10},{id:'missing',pontos_totais:1}]});assert.equal(bad.status,404);assert.equal((await read('r2')).pontos_totais,49);
 await call('ResultadoEtapa','update',{id:'r2',data:{status:'NC',posicao:0}});assert.equal((await read('r2')).pontos_totais,-1);
 const imported=await request('/api/results/stage/import',{etapa_id:'s3',rows:[{piloto_nome:'Jonatha Soares',posicao:1,pontos_melhor_volta:2}]});assert.equal(imported.status,200,await imported.clone().text());
 const importedRow=(await db.query("SELECT data FROM kartvicio.records WHERE entity='ResultadoEtapa' AND data->>'etapa_id'='s3'")).rows[0].data;assert.equal(importedRow.pontos_totais,28);
 await call('TabelaPontosCampeonato','update',{id:'table',data:{pontos:30}});assert.equal((await read('r1')).pontos_totais,30);
 console.log('OK: API startup repair, create/edit/delete/move penalties, concurrent penalties, atomic bulk rollback, repeated recalc, NC, imports and table updates.');
}finally{
 if(app&&app.exitCode===null&&app.signalCode===null){app.kill();await new Promise(resolve=>app.once('exit',resolve));}
 await db.end();
}
