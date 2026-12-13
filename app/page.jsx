'use client'
import {useEffect,useState,useRef} from 'react'
import {Eye,EyeOff,KeyRound,Sun,Moon,LogOut,Download,ChevronDown,LockKeyhole,ChartNoAxesColumn,Check,Users,Target,Trash2,X,ShieldAlert} from 'lucide-react'
import {mean,fmt,csv,roleLabel,icons,averages} from '../lib/report.mjs'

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
  try{const state=await api();if(id===version.current){set(state);down(false);return true}}
  catch(e){if(version.current!==id)return
   if(e===401){set(null);if(data)msg('Session terminée. Reconnectez-vous.')}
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
   if(result.closed){
    set(null);reveal(false)
    msg(body.action==='reset'?'Vote clôturé. Toutes les données ont été effacées.':body.action==='remove'?'Participant supprimé.':'')
    return true
   }
   if(!await refresh()){msg('Actualisation impossible. Vérifiez la connexion.');return false}
   reveal(false)
   const messages={login:result.created?'Inscription réussie !':'Bon retour !',vote:method==='PUT'?'Vote enregistré !':'Vote supprimé.',remove:'Participant et votes supprimés.'}
   msg(messages[body.action])
   return true
  }catch(e){
   if(e===401){set(null);msg(data?'Session expirée.':'Mot de passe incorrect.')}
   else if(e===403)msg('Mot de passe administrateur incorrect.')
   else if(e===400)msg('Vérifiez les champs saisis.')
   else if(e===409){await refresh();msg('La cadence a changé. Vérifiez votre vote.')}
   else msg('Opération impossible. Réessayez.')
   return false
  }finally{wait(false)}
 }
 return <div className={'shell '+(dark?'dark':'')}>
 <header><div className="brand"><img src="/favicon.svg" width="36" alt=""/>Trust Vote <small>PI Planning</small></div>
 <button className="icon" aria-label="Changer de thème" onClick={()=>{localStorage.theme=dark?'light':'dark';theme(!dark)}}>{dark?<Sun/>:<Moon/>}</button>
 {data&&<button className="icon" disabled={busy} aria-label="Déconnexion" onClick={()=>send('POST',{action:'logout'})}><LogOut/></button>}</header>
 {!data?<main className="entry"><section className="gate">
 <img className="art" src="/summit.svg" alt=""/>
 <form onSubmit={e=>{e.preventDefault();send('POST',{action:'login',...Object.fromEntries(new FormData(e.currentTarget))})}}>
 <h1>Vote de confiance</h1><p>Entrez votre nom pour rejoindre la squad ou retrouver votre vote.</p>
 <label htmlFor="name">Nom ou pseudo</label>
 <input id="name" name="name" autoComplete="username" required maxLength={60} placeholder="Votre nom"/>
 <label htmlFor="role">Rôle à l’inscription</label>
 <div className="choose"><select name="role" id="role" required defaultValue=""><option value="" disabled>Choisir mon rôle</option>{Object.keys(icons).map(r=><option key={r} value={r}>{icons[r]} {roleLabel(r)}</option>)}</select><ChevronDown/></div>
 <small>Un profil existant conserve son rôle.</small>
 <label htmlFor="pwd">Mot de passe</label>
 <div className="pwd"><KeyRound/><input id="pwd" type={show?'text':'password'} name="password" autoComplete="current-password" placeholder="Mot de passe partagé" required/>
 <button type="button" className="icon" aria-label={show?'Masquer':'Afficher'} onClick={()=>reveal(!show)}>{show?<EyeOff/>:<Eye/>}</button></div>
 {notice&&<p role="status">{notice}</p>}
 <button className="primary" disabled={busy}>{busy?'Connexion…':'Accéder au vote'}</button>
 </form></section><span className="hint"><LockKeyhole/> Accès réservé à la squad</span></main>:
 <Dashboard key={data.cadence.id+'-'+data.me} {...{data,send,notice,busy,offline,msg}}/>}
 </div>
}
function Dashboard({data,send,notice,busy,offline,msg}){
 const {members,votes,cadence,me}=data
 const self=members.find(m=>m.id===me)
 const [score,rate]=useState(3),[comment,edit]=useState(''),[dirty,change]=useState(false),[squad,team]=useState(''),[modal,open]=useState(null)
 const current=votes.find(v=>v.member_id===me)
 useEffect(()=>{if(!dirty){rate(current?.confidence_score??3);edit(current?.comment??'');team(self.squad||'')}},[current?.updated_at,self.squad,dirty])
 const avg=mean(votes),pct=Math.round(100*votes.length/members.length)
 function download(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv(data)],{type:'text/csv;charset=utf-8'}))
 a.download='trust-vote-'+cadence.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 async function save(method){
 if(method==='DELETE'&&!confirm('Supprimer votre vote pour cette cadence ?'))return
 const entry={score,comment:comment.trim(),squad}
 if(await send(method,{action:'vote',...entry,cadence:cadence.id})){
  change(false)
  if(method==='PUT')show('receipt',{...entry,name:self.display_name,role:self.role})
 }
 }
 function show(action,target){msg('');open({action,target})}
 return <main className="dash"><div className="line"><h1>Vote de confiance pour la prochaine cadence</h1><small>{offline?'Actualisation interrompue':'Actualisation toutes les 15 s'}</small></div>
 {!modal&&notice&&<div className="toast" role="status">{notice}<button className="icon" aria-label="Fermer" onClick={()=>msg('')}><X/></button></div>}
 <div className="grid">
 <section><h2>Mon vote</h2>
 <fieldset disabled={busy}>
 <div className="person">{icons[self.role]} {self.display_name} · {roleLabel(self.role)}</div>
 {self.role==='DEV'&&<fieldset className="teams"><legend>Mon équipe</legend>{['Digit','Solaris'].map(s=><label key={s}><input type="radio" name="team" value={s} checked={squad===s} onChange={()=>{team(s);change(true);msg('')}}/>{s}</label>)}</fieldset>}
 <div className="line"><label htmlFor="score">Niveau de confiance</label><strong>{fmt(score)} / 5</strong></div>
 <input id="score" type="range" min="0" max="5" step=".5" value={score} onChange={e=>{rate(+e.target.value);change(true);msg('')}}/>
 <div className="line"><small>0 · Aucun</small><small>5 · Très élevé</small></div>
 <label htmlFor="comment">Commentaire facultatif</label><textarea id="comment" rows="3" maxLength="500" placeholder="Un risque, un point à clarifier…" value={comment} onChange={e=>{edit(e.target.value);change(true);msg('')}}/>
 <small>Vote et commentaire visibles par la squad.</small>
 <button className="primary" disabled={self.role==='DEV'&&!squad} onClick={()=>save('PUT')}><Check/>{current?'Modifier mon vote':'Enregistrer mon vote'}</button>
 {current&&<button className="danger" onClick={()=>save('DELETE')}><Trash2/>Supprimer mon vote</button>}</fieldset>
 </section>
 <div className="stats"><section className="metrics">{[[ChartNoAxesColumn,'Moyenne',fmt(avg)+'/5'],[Target,'Objectif',fmt(cadence.target)+'/5'],[Users,'Participation',pct+' %']].map(([Icon,name,value])=><div key={name}><Icon/><small>{name}</small><strong>{value}</strong></div>)}</section>
 <section><h2>Moyenne par rôle</h2>{averages(data).map(({key,average,count})=>
 <div className={'bar '+(['Digit','Solaris'].includes(key)?'sub':'')} key={key}><b>{roleLabel(key)} <small>({count})</small></b><div><i style={{width:(average||0)*20+'%'}}/></div>{fmt(average)}</div>)}</section>
 <section><h2>Répartition des votes</h2><div className="hist">{Array.from({length:11},(_,i)=>{
 const count=votes.filter(v=>v.confidence_score===i/2).length
 return <div key={i}><b>{count||''}</b><i style={{height:3+68*count/Math.max(1,votes.length)}}/><small>{fmt(i/2)}</small></div>
 })}</div></section></div></div>
 <section><div className="line"><h2>Classement · {votes.length}/{members.length}</h2><div className="tools"><button onClick={download}><Download/>Export CSV</button></div></div>
 {[...votes,...members.filter(m=>!votes.some(v=>v.member_id===m.id)).map(m=>({member_id:m.id}))].map((v,i)=>{
 const m=members.find(m=>m.id===v.member_id)
 return <div className="row" key={m.id}><small>{i<votes.length?i+1:'–'}</small><b>{m.display_name}</b><small>{roleLabel(m.role)} {m.squad}</small><span>{v.comment}</span><small>{v.updated_at?new Date(v.updated_at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'En attente'}</small><b>{fmt(v.confidence_score)}</b><button className="cross" aria-label={'Supprimer '+m.display_name} onClick={()=>show('remove',m)}><X/></button></div>
 })}</section>
 <button className="danger reset" onClick={()=>show('reset')}><ShieldAlert/>Clôturer et effacer les données</button>
 {modal?.action==='receipt'?<VoteReceipt entry={modal.target} onDismiss={()=>open(null)}/>:
 modal&&<ActionDialog {...{...modal,busy,notice,send}} close={()=>{open(null);msg('')}} done={()=>open(null)}/>}
 </main>
}
function ActionDialog({action,target,close,done,busy,notice,send}){
 const ref=useRef(null)
 const reset=action==='reset'
 useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
 async function submit(e){
  e.preventDefault()
  const values=Object.fromEntries(new FormData(e.currentTarget))
  if(await send('DELETE',{action,member:target?.id,name:target?.display_name,...values}))done()
 }
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <form onSubmit={submit}><h2>{reset?'Autodestruction des données':'Supprimer '+target.display_name+' ?'}</h2>
 <p>{reset?'Tous les participants, votes, commentaires et cadences seront définitivement supprimés. Les sessions seront fermées. Exportez le CSV avant de continuer.':'Ce profil et tous ses votes et commentaires seront effacés sur toutes les cadences. Les statistiques seront recalculées.'}</p>
 <label htmlFor="admin">Mot de passe administrateur</label><input id="admin" required type="password" name="admin" autoComplete="off"/>
 {reset&&<><label htmlFor="confirm">Tapez EFFACER pour confirmer</label><input id="confirm" required name="confirm" pattern="EFFACER" autoComplete="off"/></>}
 {notice&&<p role="alert">{notice}</p>}
 <button className="primary destroy" disabled={busy}>{reset?'Tout effacer définitivement':'Supprimer définitivement'}</button>
 <button className="cancel" type="button" disabled={busy} onClick={close}>Annuler</button></form></dialog>
}

function VoteReceipt({entry,onDismiss}){
 const ref=useRef(null)
 useEffect(()=>{
  const dialog=ref.current
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 return <dialog className="receipt" ref={ref} aria-labelledby="receipt-title"
   onCancel={event=>{event.preventDefault();onDismiss()}}>
  <div className="receipt-mark" aria-hidden="true"><Check size={26}/></div>
  <h2 id="receipt-title">Vote enregistré</h2>
  <p>Votre confiance pour la prochaine cadence</p>
  <div className="receipt-score">{fmt(entry.score)} <span>/ 5</span></div>
  <dl>
   <div><dt>Participant</dt><dd>{entry.name}</dd></div>
   <div><dt>Rôle</dt><dd>{roleLabel(entry.role)}</dd></div>
   {entry.role==='DEV'&&<div><dt>Équipe</dt><dd>{entry.squad}</dd></div>}
   <div className="receipt-comment"><dt>Commentaire</dt><dd>{entry.comment||'Aucun commentaire'}</dd></div>
  </dl>
  <button type="button" className="primary" onClick={onDismiss}>Fermer</button>
 </dialog>
}
