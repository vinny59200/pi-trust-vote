// Initialisation transactionnelle, sans réintroduire de votes supprimés.
export async function initialize(db){
 const names='Atlas Nova Orion Vega Luna Sirius Comète Pluton Neptune Mars Saturne Mercure Jupiter Vénus Soleil Terre Galaxie Éclipse Aurore Cosmos'.split(' ')
 await db.batch([
  ...names.map((name,i)=>db.prepare('INSERT OR IGNORE INTO team_members VALUES (?,?,?)').bind(i+1,name,i<13?'DEV':i<15?'PO':'TEST')),
  db.prepare("INSERT OR IGNORE INTO cadences VALUES (1,'PI 01',4)")
 ])
}
