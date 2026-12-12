import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {handle} from '../lib/api.mjs'
import {mean,csv,fmt} from '../lib/report.mjs'

// Adaptateur D1 minimal pour tester le SQL réellement exécuté par la route.
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/'+readdirSync('drizzle').find(f=>f.endsWith('.sql')),'utf8'))
const env={VOTE_PASSWORD:crypto.randomUUID(),SESSION_KEY:crypto.randomUUID(),DB:{
 prepare(query){
 const stmt=sql.prepare(query)
 let values=[]
 return {bind(...args){values=args;return this},run:()=>stmt.run(...values),
 first:()=>stmt.get(...values),all:()=>({results:stmt.all(...values)})}
 },batch:ops=>ops.map(op=>op.run())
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
const a=client(),b=client(),login={password:env.VOTE_PASSWORD}
const vote={cadence:1,member:1,score:0,comment:'=1+2'}
test('refus des accès sans session, erronés et sans en-tête',async()=>{
 await a('GET',undefined,401);await a('POST',{password:'incorrect'},401)
 await a('PUT',vote,401);await a('DELETE',vote,401);await a('POST',login,403,false)
})
test('deux clients, zéro, modification unique, suppression et déconnexion',async()=>{
 await a('POST',login);await a('PUT',vote)
 await b('GET',undefined,401);await b('POST',login)
 const data=await b()
 assert.equal(data.members.length,20);assert.equal(data.cadence.target,4)
 assert.equal(mean(data.votes),0);assert.ok(csv(data).includes("'=1+2"))
 await b('PUT',{...vote,score:4.5,comment:'a;"b"'})
 const updated=await a()
 assert.equal(updated.votes.length,1);assert.equal(mean(updated.votes),4.5)
 assert.ok(csv(updated).includes('"a;""b"""'))
 await a('PUT',{...vote,member:2,score:5})
 assert.equal(fmt(mean((await b()).votes)),'4,75')
 await b('DELETE',vote);await a('DELETE',{...vote,member:2})
 assert.equal(mean((await b()).votes),null)
 await b('POST',{logout:true});await b('GET',undefined,401)
})
test('validation serveur et contraintes SQLite',async()=>{
 await a('POST',login)
 for(const score of [-1,0.2,5.5,null,'3'])await a('PUT',{...vote,score},400)
 await a('PUT',{...vote,member:999},400)
 await a('PUT',{...vote,comment:'x'.repeat(501)},400)
 await a('PUT',{...vote,cadence:2},409)
 assert.throws(()=>sql.exec("INSERT INTO votes VALUES (1,1,3.3,'','')"),/CHECK/)
 assert.throws(()=>sql.exec("INSERT INTO votes VALUES (1,999,3,'','')"),/FOREIGN/)
})
