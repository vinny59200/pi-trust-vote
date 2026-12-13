const SUPABASE_URL = "https://anuyzpyraakbcumybhbj.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_1GxlbnL9C_V9DIqEveoA9g_7zC2rmFa"
const key='trust-vote:'+SUPABASE_URL+location.pathname

export async function api(method='GET',body={}){
 const token=sessionStorage.getItem(key)
 if(!token && method==='GET')throw 401
 const response=await fetch(SUPABASE_URL+'/rest/v1/rpc/pi_trust_vote',{
  method:'POST',cache:'no-store',credentials:'omit',
  headers:{apikey:SUPABASE_ANON_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({request:{...body,method,token}})
 })
 if(!response.ok)throw 503
 const result=await response.json()
 if(result.status===401||result.closed)sessionStorage.removeItem(key)
 if(result.status)throw result.status
 if(result.token)sessionStorage.setItem(key,result.token)
 return result
}
