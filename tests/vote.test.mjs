import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {handle} from '../lib/api.mjs'
import {mean,csv,fmt,averages,parseRoster} from '../lib/report.mjs'

// Adaptateur D1 minimal pour tester le SQL réellement exécuté par la route.
const sql=new DatabaseSync(':memory:')
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'))
const env={ADMIN_PASSWORD:crypto.randomUUID(),VOTE_PASSWORD:crypto.randomUUID(),SESSION_KEY:crypto.randomUUID(),DB:{
 prepare(query){
 const stmt=sql.prepare(query)
 let values=[]
 return {execute:()=>stmt.columns().length?{results:stmt.all(...values)}:{meta:stmt.run(...values)},bind(...args){values=args;return this},run:()=>({meta:stmt.run(...values)}),
 first:()=>stmt.get(...values),all:()=>({results:stmt.all(...values)})}
 },batch:ops=>ops.map(op=>op.execute())
}}
function client(){
 let cookie=''
 return async(method='GET',body,status=200,header=true)=>{
 const res=await handle(new Request('https://example.org/api/vote',{method,headers:{cookie,...header?{'X-Trust':'1'}:{}},body:JSON.stringify(body)}),env)
 assert.equal(res.status,status)
 if(res.headers.has('set-cookie')){
 const value=res.headers.get('set-cookie')
 assert.match(value,/HttpOnly; Secure; SameSite=Strict/)
 cookie=value.split(';')[0]
 }
 return res.json()
 }
}
const login={action:'login',password:env.VOTE_PASSWORD,name:'Étoile',role:'DEV'}
const vote={action:'vote',cadence:1,score:0,comment:'=1+2',squad:'Digit'}
const admin=env.ADMIN_PASSWORD
const reset={action:'reset',admin,confirm:'EFFACER'}
test('refus sans session, nom, code ou en-tête',async()=>{
 const a=client()
 await a('GET',undefined,401);await a('POST',{...login,password:'incorrect'},401)
 await a('POST',{...login,name:'  '},400)
 await a('PUT',vote,401);await a('DELETE',reset,401);await a('POST',login,403,false)
})
test('inscription sans profils par défaut et reconnexion sans doublons',async()=>{
 const a=client(),b=client()
 await a('POST',login);await a('PUT',vote)
 await b('GET',undefined,401);await b('POST',{...login,name:' ÉTOILE '})
 const data=await b()
 assert.equal(data.members.length,1);assert.equal(data.cadence.target,4)
 assert.equal(mean(data.votes),0);assert.ok(csv(data).includes("'=1+2"))
 await b('PUT',{...vote,score:4.5,comment:'a;"b"'})
 const updated=await a()
 assert.equal(updated.votes.length,1);assert.equal(mean(updated.votes),4.5)
 assert.ok(csv(updated).includes('"a;""b"""'))
 await b('DELETE',vote);assert.equal(mean((await a()).votes),null)
 await b('POST',{action:'logout'});await b('GET',undefined,401)
 await a('DELETE',reset)
})
test('validation serveur et contraintes SQLite',async()=>{
 const a=client();await a('POST',login)
 for(const score of [-1,0.2,5.5,null,'3'])await a('PUT',{...vote,score},400)
 await a('PUT',{...vote,squad:''},400)
 await a('PUT',{...vote,comment:'x'.repeat(501)},400)
 await a('PUT',{...vote,cadence:2},409)
 assert.throws(()=>sql.exec("INSERT INTO votes VALUES (1,1,3.3,'','')"),/CHECK/)
 assert.throws(()=>sql.exec("INSERT INTO votes VALUES (1,999,3,'','')"),/FOREIGN/)
 await a('DELETE',reset)
})
test('import complet, doublons, rôles, calcul des deux équipes',async()=>{
 const a=client(),b=client()
 await a('POST',login)
 const roster=Array.from({length:20},(_,i)=>(i<5?'🔍':i<15?'🚀':'🧭')+' Pseudo '+i).join('\n')
 assert.equal(parseRoster(roster).length,20)
 assert.equal(parseRoster('🔍 A\n🚀 a'),null)
 const request={action:'import',roster}
 assert.equal((await a('POST',request)).added,20)
 assert.equal((await a('POST',request)).added,0)
 await a('POST',{...request,roster:'???'},400)
 await b('POST',{...login,name:'Pseudo 5',role:'TEST'})
 await a('PUT',{...vote,score:4.5});await b('PUT',{...vote,squad:'Solaris',score:5})
 const data=await a()
 assert.equal(data.members.length,21)
 assert.deepEqual(averages(data).map(x=>x.average),[4.75,4.5,5,null,null])
 assert.ok(csv(data).includes('PO/BA'))
 assert.equal(fmt(mean(data.votes)),'4,75')
 await a('DELETE',reset)
})
test('suppression sur toutes les cadences, recalcul, révocation et clôture',async()=>{
 const a=client(),b=client()
 await a('POST',login);await b('POST',{...login,name:'Test B'})
 await a('PUT',vote);await b('PUT',{...vote,score:5})
 sql.exec("INSERT INTO cadences VALUES (2,'PI 02',4)")
 await b('PUT',{...vote,cadence:2})
 const remove={action:'remove',member:(await b()).me,name:'Test B',admin}
 await a('DELETE',{...remove,admin:'incorrect'},403)
 assert.equal((await a()).votes.length,1)
 await a('DELETE',remove)
 assert.equal((await a()).members.length,1)
 assert.equal((await a()).votes.length,0)
 assert.equal(sql.prepare('SELECT count(*) n FROM votes').get().n,1)
 await b('GET',undefined,401)
 await a('DELETE',{...reset,confirm:''},400)
 await a('DELETE',{...reset,admin:''},403)
 await a('DELETE',reset)
 for(const t of ['team_members','votes','cadences'])assert.equal(sql.prepare('SELECT count(*) n FROM '+t).get().n,0)
 await b('POST',login)
 await a('GET',undefined,401)
 assert.equal((await b()).members.length,1)
 await b('DELETE',reset)
})
