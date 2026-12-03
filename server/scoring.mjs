import { chavePenalidade, computarPontos } from '../src/utils/scoring.mjs';

export async function consolidarDuplicados(db) {
  const migration = 'scoring-identical-results-v1';
  if ((await db.query('SELECT 1 FROM kartvicio.migrations WHERE name=$1', [migration])).rowCount) return;
  const duplicates = (await db.query(`SELECT id,data FROM (
    SELECT id,data,row_number() OVER (
      PARTITION BY data - ARRAY['id','created_date','updated_date']
      ORDER BY data->>'created_date',id
    ) AS occurrence FROM kartvicio.records WHERE entity='ResultadoEtapa'
  ) AS ranked WHERE occurrence>1`)).rows;
  if (duplicates.length) {
    await db.query(`CREATE TABLE IF NOT EXISTS kartvicio.resultados_excluidos
      (batch_id text,entity text,id text,data jsonb,deleted_at timestamptz DEFAULT now(),deleted_by text)`);
    for (const row of duplicates) {
      await db.query(`INSERT INTO kartvicio.resultados_excluidos(batch_id,entity,id,data,deleted_by)
        VALUES($1,'ResultadoEtapa',$2,$3,'scoring-migration')`, [migration,row.id,row.data]);
      await db.query("DELETE FROM kartvicio.records WHERE entity='ResultadoEtapa' AND id=$1", [row.id]);
    }
  }
  await db.query('INSERT INTO kartvicio.migrations(name) VALUES($1)', [migration]);
}

// Called inside the same locked transaction as scoring-related changes.
export async function recalcularPontuacoes(db) {
  // Legacy records may omit the championship even though their stage is linked.
  await db.query(`UPDATE kartvicio.records AS r
    SET data=r.data || jsonb_build_object('campeonato_id', etapa.data->>'campeonato_id')
    FROM kartvicio.records AS etapa
    WHERE r.entity IN ('ResultadoEtapa','Penalidade') AND etapa.entity='Etapa'
      AND etapa.id=r.data->>'etapa_id' AND COALESCE(r.data->>'campeonato_id','')=''
      AND COALESCE(etapa.data->>'campeonato_id','')<>''`);
  await db.query(`WITH pilotos AS (
    SELECT lower(trim(data->>'nome')) AS nome, min(id) AS id
    FROM kartvicio.records WHERE entity='Piloto'
    GROUP BY lower(trim(data->>'nome')) HAVING count(*)=1
  ) UPDATE kartvicio.records AS r SET data=r.data || jsonb_build_object('piloto_id', pilotos.id)
    FROM pilotos WHERE r.entity IN ('ResultadoEtapa','Penalidade')
      AND COALESCE(r.data->>'piloto_id','')='' AND lower(trim(r.data->>'piloto_nome'))=pilotos.nome`);
  const entities = ['ResultadoEtapa', 'Etapa', 'Penalidade', 'TabelaPontos', 'TabelaPontosCampeonato'];
  const rows = (await db.query('SELECT entity,id,data FROM kartvicio.records WHERE entity=ANY($1)', [entities])).rows;
  const etapas = new Map(rows.filter(r => r.entity === 'Etapa').map(r => [r.id, r.data]));
  const global = {};
  const personalizadas = new Map();
  const penalidades = {};
  for (const { entity, data } of rows) {
    if (entity === 'TabelaPontos') global[data.posicao] = data;
    if (entity === 'TabelaPontosCampeonato') {
      if (!personalizadas.has(data.campeonato_id)) personalizadas.set(data.campeonato_id, {});
      personalizadas.get(data.campeonato_id)[data.posicao] = data;
    }
    if (entity === 'Penalidade') {
      const chave = chavePenalidade(data.piloto_nome, data.etapa_id);
      penalidades[chave] = (penalidades[chave] || 0) + Math.abs(Number(data.pontos_penalidade) || 0);
    }
  }
  const alterados = [];
  for (const { entity, id, data } of rows) {
    if (entity !== 'ResultadoEtapa') continue;
    const etapa = etapas.get(data.etapa_id);
    if (!etapa) continue;
    const calculado = computarPontos(data, etapa, personalizadas.get(etapa.campeonato_id) || global, penalidades);
    if (Object.entries(calculado).some(([campo, valor]) => data[campo] !== valor)) {
      alterados.push({ id, data: { ...data, ...calculado, updated_date: new Date().toISOString() } });
    }
  }
  if (alterados.length) {
    await db.query(`UPDATE kartvicio.records AS r SET data = changes.data
      FROM jsonb_to_recordset($1::jsonb) AS changes(id text, data jsonb)
      WHERE r.entity='ResultadoEtapa' AND r.id=changes.id`, [JSON.stringify(alterados)]);
  }
  return alterados;
}
