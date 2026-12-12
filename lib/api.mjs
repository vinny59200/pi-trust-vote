import {initialize} from '../db/seed.mjs'
import {icons,nameKey,normalizeName,parseRoster} from './report.mjs'

const enc=new TextEncoder()
const cookie=(value,ttl)=>'trust='+value+'; Path=/; Max-Age='+ttl+'; HttpOnly; Secure; SameSite=Strict'
const reply=(body,status=200,session)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store',...(session?{'Set-Cookie':session}:{})
}})
const logout=()=>reply({closed:true},200,cookie('',0))
async function signature(env,payload){
 const key=await crypto.subtle.importKey('raw',enc.encode(env.SESSION_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const bytes=await crypto.subtle.sign('HMAC',key,enc.encode(payload+':'+env.VOTE_PASSWORD))
 return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}
function add(db,name,role){
 return db.prepare(`INSERT INTO team_members(display_name,role,name_key,identity)
   VALUES (?,?,?,?) ON CONFLICT(name_key) DO NOTHING`)
  .bind(name,role,nameKey(name),crypto.randomUUID())
}
async function authenticate(req,env,body){
 const db=env.DB
 if(body.password!==env.VOTE_PASSWORD)return reply({},401)
 const name=normalizeName(body.name)
 if(!name||!Object.hasOwn(icons,body.role))return reply({},400)
 await initialize(db)
 const result=await add(db,name,body.role).run()
 const member=await db.prepare('SELECT identity FROM team_members WHERE name_key=?').bind(nameKey(name)).first()
 if(!member)return reply({},409)
 const payload=(Date.now()+28800000)+'.'+member.identity
 return reply({created:!!result.meta.changes},200,cookie(payload+'.'+await signature(env,payload),28800))
}
async function session(req,env){
 const token=req.headers.get('cookie')?.match(/(?:^|; *)trust=([^;]+)/)?.[1]||''
 const [expiry,identity]=token.split('.')
 const payload=expiry+'.'+identity
 if(!(Number(expiry)>Date.now())||!identity||token!==payload+'.'+await signature(env,payload))return null
 return env.DB.prepare('SELECT id,role FROM team_members WHERE identity=?').bind(identity).first()
}
async function dashboard(db,me){
 const cadence=await db.prepare('SELECT * FROM cadences ORDER BY id DESC LIMIT 1').first()
 if(!cadence)return reply({},401)
 const [members,votes]=await db.batch([
  db.prepare('SELECT id,display_name,role,squad FROM team_members ORDER BY display_name'),
  db.prepare('SELECT * FROM votes WHERE cadence_id=? ORDER BY confidence_score DESC,member_id').bind(cadence.id)
 ])
 if(!members.results.some(m=>m.id===me.id))return reply({},401)
 return reply({cadence,members:members.results,votes:votes.results,me:me.id})
}
async function processRequest(req,env){
 const db=env.DB
 if(!db||!env.VOTE_PASSWORD||!env.SESSION_KEY)return reply({},503)
 const method=req.method
 if(method==='GET'){
  const me=await session(req,env)
  return me?dashboard(db,me):reply({},401)
 }
 if(req.headers.get('X-Trust')!=='1')return reply({},403)
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return reply({},400)
 const {action,member,cadence,score,comment,squad}=body
 if(method==='POST'&&action==='logout')return logout()
 if(method==='POST'&&action==='login')return authenticate(req,env,body)
 const me=await session(req,env)
 if(!me)return reply({},401)
 if(method==='POST'&&action==='import'){
  const rows=parseRoster(body.roster)
  if(!rows)return reply({},400)
  const results=await db.batch(rows.map(row=>add(db,row.name,row.role)))
  return reply({added:results.reduce((n,r)=>n+r.meta.changes,0)})
 }
 if(method==='DELETE'&&(action==='remove'||action==='reset')){
  if(!env.ADMIN_PASSWORD||body.admin!==env.ADMIN_PASSWORD)return reply({},403)
  if(action==='reset'){
   if(body.confirm!=='EFFACER')return reply({},400)
   await db.batch(['votes','team_members','cadences'].map(t=>db.prepare('DELETE FROM '+t)))
   return logout()
  }
  if(!Number.isSafeInteger(member)||typeof body.name!=='string')return reply({},400)
  const match='SELECT id FROM team_members WHERE id=? AND display_name=?'
  await db.batch([
   db.prepare('DELETE FROM votes WHERE member_id IN ('+match+')').bind(member,body.name),
   db.prepare('DELETE FROM team_members WHERE id=? AND display_name=?').bind(member,body.name)
  ])
  return member===me.id?logout():reply({})
 }
 if(action!=='vote'||!['PUT','DELETE'].includes(method))return reply({},400)
 const latest=await db.prepare('SELECT id FROM cadences ORDER BY id DESC LIMIT 1').first()
 if(!latest||cadence!==latest.id)return reply({},409)
 if(method==='DELETE'){
  await db.prepare('DELETE FROM votes WHERE cadence_id=? AND member_id=?').bind(cadence,me.id).run()
  return reply({})
 }
 if(!Number.isFinite(score)||score<0||score>5||!Number.isInteger(2*score)||typeof comment!=='string'||comment.length>500)return reply({},400)
 if(me.role==='DEV'&&!['Digit','Solaris'].includes(squad))return reply({},400)
 const statements=[]
 if(me.role==='DEV')statements.push(db.prepare('UPDATE team_members SET squad=? WHERE id=?').bind(squad,me.id))
 statements.push(db.prepare(`INSERT INTO votes (cadence_id,member_id,confidence_score,comment,updated_at)
  VALUES (?,?,?,?,?) ON CONFLICT(cadence_id,member_id) DO UPDATE SET
  confidence_score=excluded.confidence_score,comment=excluded.comment,updated_at=excluded.updated_at`)
  .bind(cadence,me.id,score,comment.trim(),new Date().toISOString()))
 await db.batch(statements)
 return reply({})
}
export async function handle(req,env){
 try{return await processRequest(req,env)}
 catch(e){console.error('Vote API',e instanceof Error?e.name:'failure');return reply({},500)}
}
