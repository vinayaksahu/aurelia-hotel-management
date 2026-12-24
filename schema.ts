import {sqliteTable,integer,text} from 'drizzle-orm/sqlite-core'
export const hotel=sqliteTable('hotel',{id:integer('id').primaryKey(),data:text('data').notNull()})
export const accounts=sqliteTable('accounts',{username:text('username').primaryKey(),name:text('name'),role:text('role'),secret:text('secret'),enabled:integer('enabled').default(1)})
export const sessions=sqliteTable('sessions',{id:text('id').primaryKey(),username:text('username'),until:integer('until')})
export const throttle=sqliteTable('throttle',{id:text('id').primaryKey(),counter:integer('counter')})
export const alerts=sqliteTable('alerts',{id:text('id').primaryKey(),subscription:text('subscription')})
