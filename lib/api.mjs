import {initialize} from '../db/seed.mjs'
const enc=new TextEncoder()
const cookie=(value,ttl)=>'trust='+value+'; Path=/; Max-Age='+ttl+'; HttpOnly; Secure; SameSite=Strict'
const reply=(body,status=200,session)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store',...(session?{'Set-Cookie':session}:{})
}})
async function signature(env,expiry){
 const key=await crypto.subtle.importKey('raw',enc.encode(env.SESSION_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const bytes=await crypto.subtle.sign('HMAC',key,enc.encode(expiry+':'+env.VOTE_PASSWORD))
 return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}
export async function handle(req,env){
 try{
 const db=env.DB
 if(!db||!env.VOTE_PASSWORD||!env.SESSION_KEY)return reply({},503)
 const method=req.method
 if(method!=='GET'&&req.headers.get('X-Trust')!=='1')return reply({},403)
 const body=method==='GET'?{}:await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return reply({},400)
 if(method==='POST'){
  if(body.logout)return reply({},200,cookie('',0))
  if(body.password!==env.VOTE_PASSWORD)return reply({},401)
  const expiry=Date.now()+8*3600000
  return reply({},200,cookie(expiry+'.'+await signature(env,expiry),28800))
 }
 const token=req.headers.get('cookie')?.match(/(?:^|; *)trust=([^;]+)/)?.[1]||''
 const expiry=token.split('.')[0]
 if(!(Number(expiry)>Date.now())||token!==expiry+'.'+await signature(env,expiry))return reply({},401)
 const latest=()=>db.prepare('SELECT * FROM cadences ORDER BY id DESC LIMIT 1').first()
 let cadence=await latest()
 if(!cadence){await initialize(db);cadence=await latest()}
 const members=(await db.prepare('SELECT * FROM team_members ORDER BY id').all()).results
 if(method!=='GET'){
  const {member,score,comment}=body
  if(body.cadence!==cadence.id)return reply({},409)
  if(!members.some(m=>m.id===member))return reply({},400)
  if(method==='DELETE'){
   await db.prepare('DELETE FROM votes WHERE cadence_id=? AND member_id=?').bind(cadence.id,member).run()
  }else if(method==='PUT'){
   if(!Number.isFinite(score)||score<0||score>5||!Number.isInteger(2*score)||typeof comment!=='string'||comment.length>500)return reply({},400)
   await db.prepare(`INSERT INTO votes (cadence_id,member_id,confidence_score,comment,updated_at)
    VALUES (?,?,?,?,?) ON CONFLICT(cadence_id,member_id) DO UPDATE SET
    confidence_score=excluded.confidence_score,comment=excluded.comment,updated_at=excluded.updated_at`)
    .bind(cadence.id,member,score,comment.trim(),new Date().toISOString()).run()
  }else return reply({},405)
 }
 const votes=(await db.prepare('SELECT * FROM votes WHERE cadence_id=? ORDER BY confidence_score DESC,member_id').bind(cadence.id).all()).results
 return reply({cadence,members,votes})
 }catch(e){console.error('Vote API',e instanceof Error?e.name:'failure');return reply({},500)}
}
