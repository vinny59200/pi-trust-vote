'use client'
import {useEffect,useState,useRef} from 'react'
import {Eye,EyeOff,KeyRound,Sun,Moon,LogOut,Download,ChevronDown,LockKeyhole,ChartNoAxesColumn,Check,Users,Target,Trash2} from 'lucide-react'
import {mean,fmt,csv} from '../lib/report.mjs'
const roles=['DEV','PO','TEST']
async function api(method='GET',body){
 const res=await fetch('/api/vote',{method,cache:'no-store',headers:{'Content-Type':'application/json','X-Trust':'1'},body:JSON.stringify(body)})
 if(!res.ok)throw res.status
 return res.json()
}
export default function Home(){
 const [dark,theme]=useState(false),[data,set]=useState(null),[notice,msg]=useState(''),[busy,wait]=useState(false),[show,reveal]=useState(false),[offline,down]=useState(false)
 const version=useRef(0)
 async function refresh(){
  const id=++version.current
  try{const state=await api();if(id===version.current){set(state);down(false)}}
  catch(e){if(version.current!==id)return
   if(e===401){set(null);if(data)msg('Session expirée. Reconnectez-vous.')}
   else{down(true);if(!data)msg('Connexion indisponible. Réessayez.')}
  }
 }
 useEffect(()=>{theme(localStorage.theme==='dark');refresh()},[])
 useEffect(()=>{
  if(!data)return
  const tick=()=>{if(!document.hidden&&!busy)refresh()}
  const timer=setInterval(tick,15000)
  document.addEventListener('visibilitychange',tick)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
 },[!!data,busy])
 async function send(method,body){
  msg('');wait(true);version.current++
  try{
   const result=await api(method,body)
   if(body.logout){set(null);reveal(false)}
   else if(method==='POST'){reveal(false);await refresh()}
   else{set(result);down(false);msg(method==='PUT'?'Vote enregistré.':'Vote supprimé.');return true}
  }catch(e){
   if(e===401){set(null);msg(data?'Session expirée.':'Mot de passe incorrect.')}
   else if(e===409){await refresh();msg('La cadence a changé. Vérifiez votre vote.')}
   else msg('Opération impossible. Réessayez.')
  }finally{wait(false)}
 }
 return <div className={'shell '+(dark?'dark':'')}>
 <header><div className="brand"><img src="/favicon.svg" width="36" alt=""/>Trust Vote <small>PI Planning</small></div>
 <button className="icon" aria-label="Changer de thème" onClick={()=>{localStorage.theme=dark?'light':'dark';theme(!dark)}}>{dark?<Sun/>:<Moon/>}</button>
 {data&&<button className="icon" disabled={busy} aria-label="Déconnexion" onClick={()=>send('POST',{logout:true})}><LogOut/></button>}</header>
 {!data?<main className="entry"><section className="gate">
 <img className="art" src="/summit.svg" alt=""/>
 <form onSubmit={e=>{e.preventDefault();send('POST',{password:e.currentTarget.password.value})}}>
 <h1>Vote de confiance</h1><p>Entrez le mot de passe de la squad pour participer au vote du PI Planning.</p>
 <label htmlFor="pwd">Mot de passe</label>
 <div className="pwd"><KeyRound/><input id="pwd" type={show?'text':'password'} name="password" autoComplete="current-password" placeholder="Mot de passe partagé" required/>
 <button type="button" className="icon" aria-label={show?'Masquer':'Afficher'} onClick={()=>reveal(!show)}>{show?<EyeOff/>:<Eye/>}</button></div>
 {notice&&<p role="alert">{notice}</p>}
 <button className="primary" disabled={busy}>{busy?'Connexion…':'Accéder au vote'}</button>
 </form></section><span className="hint"><LockKeyhole size={15}/> Accès réservé à la squad</span></main>:
 <Dashboard key={data.cadence.id} {...{data,send,notice,busy,offline,msg}}/>}
 </div>
}
function Dashboard({data,send,notice,busy,offline,msg}){
 const {members,votes,cadence}=data
 const [id,select]=useState(0),[score,rate]=useState(3),[comment,edit]=useState(''),[dirty,change]=useState(false)
 const current=votes.find(v=>v.member_id===id)
 useEffect(()=>{if(!dirty){rate(current?.confidence_score??3);edit(current?.comment??'')}},[id,current?.updated_at,dirty])
 const avg=mean(votes),pct=Math.round(100*votes.length/members.length)
 function download(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv(data)],{type:'text/csv;charset=utf-8'}))
 a.download='trust-vote-'+cadence.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 async function save(method){
 if(method==='DELETE'&&!confirm('Supprimer le vote de '+members.find(m=>m.id===id).display_name+' ?'))return
 if(await send(method,{member:id,score,comment,cadence:cadence.id}))change(false)
 }
 return <main className="dash"><div className="line"><h1>{cadence.title} · Confiance</h1><small>{offline?'Actualisation interrompue':'Actualisation toutes les 15 s'}</small></div>
 <div className="grid">
 <section><h2>Mon vote</h2>
 <fieldset disabled={busy}><label htmlFor="who">Participant</label><div className="choose"><select id="who" value={id} onChange={e=>{select(+e.target.value);change(false);msg('')}}><option value="0">Choisir mon pseudo</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name} · {m.role}</option>)}</select><ChevronDown/></div>
 <div className="line"><label htmlFor="score">Niveau de confiance</label><strong>{fmt(score)} / 5</strong></div>
 <input id="score" type="range" min="0" max="5" step=".5" value={score} onChange={e=>{rate(+e.target.value);change(true);msg('')}}/>
 <div className="line"><small>0 · Aucun</small><small>5 · Très élevé</small></div>
 <label htmlFor="comment">Commentaire facultatif</label><textarea id="comment" rows="3" maxLength="500" placeholder="Un risque, un point à clarifier…" value={comment} onChange={e=>{edit(e.target.value);change(true);msg('')}}/>
 <small>Vote et commentaire visibles par la squad.</small>
 <button className="primary" disabled={!id} onClick={()=>save('PUT')}><Check/>{current?'Modifier mon vote':'Enregistrer mon vote'}</button>
 {current&&<button className="danger" onClick={()=>save('DELETE')}><Trash2/>Supprimer mon vote</button>}</fieldset>
 <div role="status">{notice}</div></section>
 <div className="stats"><section className="metrics">{[[ChartNoAxesColumn,'Moyenne',fmt(avg)+'/5'],[Target,'Objectif',fmt(cadence.target)+'/5'],[Users,'Participation',pct+' %']].map(([Icon,name,value])=><div key={name}><Icon/><small>{name}</small><strong>{value}</strong></div>)}</section>
 <section><h2>Moyenne par rôle</h2>{roles.map(role=>{
 const list=votes.filter(v=>members.find(m=>m.id===v.member_id).role===role)
 return <div className="bar" key={role}><b>{role}</b><div><i style={{width:(mean(list)||0)*20+'%'}}/></div>{fmt(mean(list))}</div>
 })}</section>
 <section><h2>Répartition des votes</h2><div className="hist">{Array.from({length:11},(_,i)=>{
 const count=votes.filter(v=>v.confidence_score===i/2).length
 return <div key={i}><b>{count||''}</b><i style={{height:3+68*count/Math.max(1,votes.length)}}/><small>{fmt(i/2)}</small></div>
 })}</div></section></div></div>
 <section><div className="line"><h2>Classement · {votes.length}/{members.length}</h2><button onClick={download}><Download/>Export CSV</button></div>
 {[...votes,...members.filter(m=>!votes.some(v=>v.member_id===m.id)).map(m=>({member_id:m.id}))].map((v,i)=>{
 const m=members.find(m=>m.id===v.member_id)
 return <div className="row" key={m.id}><small>{i<votes.length?i+1:'–'}</small><b>{m.display_name}</b><small>{m.role}</small><span>{v.comment}</span><small>{v.updated_at?new Date(v.updated_at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'En attente'}</small><b>{fmt(v.confidence_score)}</b></div>
 })}</section></main>
}
