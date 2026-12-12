export const mean=rows=>rows.length?rows.reduce((s,v)=>s+v.confidence_score,0)/rows.length:null
export const fmt=n=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2})
function cell(value){
 const s=String(value)
 return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'
}
export function csv({members,cadence,votes}){
 return '\uFEFF'+[['Cadence','Participant','Rôle','Confiance','Commentaire','Modification UTC'],...members.map(m=>{
 const v=votes.find(v=>v.member_id===m.id)
 return [cadence.title,m.display_name,m.role,v?fmt(v.confidence_score):'',v?.comment??'',v?.updated_at??'']
 })].map(row=>row.map(cell).join(';')).join('\r\n')
}
