export const mean=rows=>rows.length?rows.reduce((s,v)=>s+v.confidence_score,0)/rows.length:null
export const fmt=n=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2})
function cell(value){
 const s=String(value)
 return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'
}
export function csv({members,cadence,votes}){
 return '\uFEFF'+[['Cadence','Participant','Rôle','Équipe','Confiance','Commentaire','Modification UTC'],...members.map(m=>{
 const v=votes.find(v=>v.member_id===m.id)
 return [cadence.title,m.display_name,roleLabel(m.role),m.squad??'',v?fmt(v.confidence_score):'',v?.comment??'',v?.updated_at??'']
 })].map(row=>row.map(cell).join(';')).join('\r\n')
}

export const icons={DEV:'🚀',PO:'🧭',TEST:'🔍'}
export const roleLabel=role=>role==='PO'?'PO/BA':role
export function normalizeName(value){
 if(typeof value!=='string')return ''
 const name=value.normalize('NFC').trim().replace(/ +/g,' ')
 return name.length<=60 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'_-]*$/u.test(name)?name:''
}
export const nameKey=name=>name.toLocaleLowerCase('fr')
export function parseRoster(input){
 if(typeof input!=='string'||input.length>8000)return null
 const entries=new Map()
 for(const line of input.split(/\r?\n/)){
  if(!line.trim())continue
  const match=line.trim().match(/^(🚀|🧭|🔍)\uFE0F?\s*(.+)$/u)
  const name=normalizeName(match?.[2])
  if(!name)return null
  const role=Object.keys(icons).find(key=>icons[key]===match[1])
  const key=nameKey(name)
  if(entries.has(key)&&entries.get(key).role!==role)return null
  entries.set(key,{name,role})
 }
 return entries.size&&entries.size<=80?[...entries.values()]:null
}
export function averages({members,votes}){
 const byId=new Map(members.map(m=>[m.id,m]))
 return ['DEV','Digit','Solaris','PO','TEST'].map(key=>{
  const rows=votes.filter(v=>{
   const member=byId.get(v.member_id)
   return member?.role===key||(member?.role==='DEV'&&member.squad===key)
  })
  return {key,average:mean(rows),count:rows.length}
 })
}
