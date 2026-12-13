import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite({extensions:{pgcrypto}})
const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8')
await db.exec('create role anon;create role authenticated;')
await db.exec(sql('setup.sql'))
await db.exec(sql('passwords.sql').replace("'REMPLACER_VOTE'","'tester'").replace("'REMPLACER_ADMIN'","'control'"))
await db.exec('set role anon')
const call=async body=>(await db.query('select public.pi_trust_vote($1::jsonb) as result',[JSON.stringify(body)])).rows[0].result
const login={method:'POST',action:'login',name:'Alice',role:'DEV',password:'tester'}
assert.equal((await call({...login,password:'bad'})).status,401)
const {token}=await call(login)
assert.equal((await call({...login,name:' alice '})).created,false)
const get=()=>call({method:'GET',token})
const vote={method:'PUT',action:'vote',token,score:4.5,comment:'Test',cadence:1,squad:'Digit'}
assert.equal((await call({...vote,score:3.1})).status,400)
await call(vote)
assert.equal((await get()).votes[0].confidence_score,4.5)
await call({...vote,score:0,squad:'Solaris'})
const state=await get()
assert.equal(state.votes.length,1)
assert.equal(state.votes[0].confidence_score,0)
assert.equal(state.members[0].squad,'Solaris')
await call({...vote,method:'DELETE'})
assert.equal((await get()).votes.length,0)
await call(vote)
const remove={token,method:'DELETE',action:'remove',member:state.me,name:'Alice'}
assert.equal((await call(remove)).status,403)
assert.equal((await call({...remove,admin:'control'})).closed,true)
assert.equal((await get()).status,401)
const bob=await call({...login,name:'Bob',role:'PO'})
await call({...vote,token:bob.token})
await db.exec("reset role")
await db.exec(sql("setup.sql"))
await db.exec("set role anon")
assert.equal((await call({method:"GET",token:bob.token})).votes.length,1)
const reset={method:'DELETE',action:'reset',token:bob.token,admin:'control'}
assert.equal((await call(reset)).status,400)
assert.equal((await call({...reset,confirm:'EFFACER'})).closed,true)
assert.equal((await call({method:'GET',token:bob.token})).status,401)
await db.exec("reset role")
for(const table of ["members","sessions","votes"])assert.equal((await db.query("select * from pi_trust."+table)).rows.length,0)
console.log('SQL OK')
await db.close()
