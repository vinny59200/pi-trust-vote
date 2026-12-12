import {sqliteTable,integer,text,real,primaryKey,check,uniqueIndex} from 'drizzle-orm/sqlite-core'
import {sql} from 'drizzle-orm'
export const members=sqliteTable('team_members',{
 id:integer().primaryKey(), display_name:text().notNull(),role:text().notNull(),
 name_key:text(), squad:text(), identity:text()
},t=>[uniqueIndex("member_name").on(t.name_key),check('role_valid',sql`${t.role} in ('DEV','PO','TEST')`)])
export const cadences=sqliteTable('cadences',{
 id:integer().primaryKey(), title:text().notNull(), target:real().notNull().default(4)
},t=>[check('target_valid',sql`${t.target} between 0 and 5`)])
export const votes=sqliteTable('votes',{
 cadence_id:integer().notNull().references(()=>cadences.id),
 member_id:integer().notNull().references(()=>members.id),
 confidence_score:real().notNull(),comment:text().notNull().default(''),updated_at:text().notNull()
},t=>[primaryKey({columns:[t.cadence_id,t.member_id]}),
 check('score_valid',sql`${t.confidence_score} between 0 and 5 and cast(${t.confidence_score}*2 as integer)=${t.confidence_score}*2`),
 check('length_valid',sql`length(${t.comment})<=500`)])
