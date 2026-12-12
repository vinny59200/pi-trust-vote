// Ne jamais recréer de participants après une clôture.
export async function initialize(db){
 await db.prepare("INSERT OR IGNORE INTO cadences (id,title,target) SELECT 1,'PI 01',4 WHERE NOT EXISTS (SELECT 1 FROM cadences)").run()
}
