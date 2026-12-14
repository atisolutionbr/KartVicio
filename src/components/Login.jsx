import React,{useEffect,useState} from 'react';
import { InstallPwaButton } from '@/components/pwa/InstallPwaPrompt';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
const messages={not_configured:'Este provedor ainda não foi ativado.',provider_unavailable:'Provedor indisponível. Tente novamente.',invalid:'Não foi possível validar o acesso. Tente novamente.',not_allowed:'Seu cadastro está inativo ou não possui acesso.',link_required:'Esta conta precisa ser vinculada ao seu cadastro antes do primeiro acesso.'};
export default function Login({login,email,setEmail,password,setPassword,error,busy}) {
 const [providers,setProviders]=useState({google:false,microsoft:false});
 useEffect(()=>{fetch('/api/auth/providers').then(r=>r.ok?r.json():{}).then(setProviders).catch(()=>{});},[]);
 const message=error||messages[new URLSearchParams(window.location.search).get('auth_error')];
 const [showPassword,setShowPassword]=useState(false);
 const enabled = [['google','Google'],['microsoft','Microsoft']].filter(([key])=>providers[key]);
 const field = "w-full rounded-xl border border-slate-300 bg-white py-4 pl-12 pr-4 text-lg focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100";
 return (
  <main className="login-track relative isolate flex items-center justify-center">
   <section className="relative w-full max-w-[34rem] overflow-hidden rounded-3xl bg-white shadow-2xl">
    <div aria-hidden="true" className="login-stripe h-5"/>
    <form onSubmit={login} aria-busy={busy} className="flex flex-col gap-5 p-6 sm:p-10 text-slate-900">
     <div className="text-center">
      <img className="login-logo rounded-full mx-auto mb-3 h-32 w-32 object-contain" src="/media/kartvicio-logo.png" alt="KartVicio"/>
      <h1 className="text-3xl font-extrabold tracking-tight">Entrar no KartVicio</h1>
      <p className="mt-2 text-lg text-slate-600">Acompanhe seus campeonatos e resultados.</p>
     </div>
     {enabled.map(([key,name])=><button key={key} type="button" disabled={busy}
      onClick={()=>window.location.assign('/api/auth/'+key+'/start')}
      className="flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white p-4 text-lg font-semibold hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-blue-200">
      {key==='google' && <span aria-hidden="true" className="text-2xl font-black text-blue-600">G</span>}
      Continuar com {name}
     </button>)}
     {enabled.length>0 && <div className="flex items-center gap-4 text-base text-slate-500"><hr className="flex-1"/>ou use seu e-mail<hr className="flex-1"/></div>}
     <div>
      <label htmlFor="login-email" className="font-semibold">E-mail</label>
      <div className="relative mt-2"><Mail aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={21}/>
       <input id="login-email" name="email" className={field} type="email" autoCapitalize="none" spellCheck={false} autoComplete="username" placeholder="nome@exemplo.com" required value={email} onChange={e=>setEmail(e.target.value)}/>
      </div>
     </div>
     <div>
      <label htmlFor="login-password" className="font-semibold">Senha</label>
      <div className="relative mt-2"><LockKeyhole aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={21}/>
       <input id="login-password" name="password" className={field+" !pr-16"} type={showPassword?'text':'password'} placeholder="Sua senha" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/>
       <button type="button" className="absolute inset-y-0 right-0 grid w-14 place-items-center rounded-xl text-slate-600 hover:text-blue-700" aria-label={showPassword?'Ocultar senha':'Mostrar senha'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={22}/>:<Eye size={22}/>}</button>
      </div>
     </div>
     {message&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{message}</p>}
     <button type="submit" disabled={busy} className="flex items-center justify-center gap-3 rounded-xl bg-amber-400 p-4 text-xl font-bold hover:bg-amber-300 disabled:opacity-60">{busy?'Entrando…':'Entrar'}<ArrowRight aria-hidden="true" size={22}/></button>
    </form>
    <InstallPwaButton className="mx-auto mb-5 flex h-14 text-lg font-semibold text-blue-800" />
   </section>
  </main>
 );
}
