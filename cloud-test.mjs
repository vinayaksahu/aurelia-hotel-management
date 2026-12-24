import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {predict} from './orders.mjs'
const worker=(await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js').toString('base64'))).default
let db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_salty_silver_samurai.sql','utf8'))
let DB={prepare(q){let s=db.prepare(q),p=[];return {bind(...a){p=a;return this},async first(){return s.get(...p)},async all(){return {results:s.all(...p)}},async run(){return {meta:s.run(...p)}}}},batch(a){return Promise.all(a.map(x=>x.run()))}}
let cookie='',origin='https://example.test'
async function send(path,body,status=200){
let r=await worker.fetch(new Request(origin+path,{headers:{cookie,origin,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)}),{DB},{waitUntil(){}})
if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
let v=await r.json();assert.equal(r.status,status,JSON.stringify(v.error));return v}
let menu=[{name:'Paneer Tikka',id:1,price:100,active:true},{name:'Butter Naan',id:2,price:45,active:true}]
assert.deepEqual(predict('2 paneer tikka and three butter naan',menu),{1:2,2:3})
assert.deepEqual(predict('एक पनीर टिक्का और दो बटर नान',menu),{1:1,2:2})
assert((await send('/auth')).setup)
let data={action:'setup',username:'owner',password:crypto.randomUUID(),name:'Test Owner'}
await send('/auth',data,403)
await send('/auth',{...data,code:readFileSync('../Live activation.txt','utf8').trim()})
let s=await send('/api')
assert(s.user.role==='Owner')
s.menu=menu
await send('/api',s)
let url='/api?key='+Object.keys(s.keys)[0]+'&device=demo'
let result=await send(url,{cart:{1:2},type:'Dining',total:200})
assert(!result.staff&&result.jobs[0].total===200)
await send('/auth',{action:'logout'})
await send('/api',undefined,401)
console.log('Cloud bundle, schema, activation, guest isolation, Hindi and English passed')

