// Lost answers, retries, real and false conflicts, and unsaved changes at logout. Fictional data only.
const assert=require('node:assert/strict'),{start,settle}=require('./test-client.cjs')
// Like PostgreSQL JSONB: same values, other key order.
const reorder=value=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().reverse().map(key=>[key,reorder(value[key])])):value
const edit=(app,n)=>app.run(`targets[0]=${n};draw()`)
const retry=async app=>{const timer=app.timers.findLast(t=>t.fn);const fn=timer.fn;timer.fn=null;fn();await settle();await settle()}
async function open(prepare){
 const app=await start(prepare)
 await settle();await settle()
 return app
}
async function main(){
 {
  const app=await open()
  app.run('lastActive=0')
  assert.equal(app.run('idleTooLong()'),true)
  app.run('staying=true')
  assert.equal(app.run('idleTooLong()'),false)
 }
 {
  // Coming back to a page that stayed open: take over changes from another device.
  const app=await open()
  const payload={...app.server.db.payload,targets:[9,9,9]}
  app.server.answers={touch:()=>Response.json({revision:app.server.db.revision})}
  app.run('page=3;draw()')
  app.server.db={revision:5,payload}
  const saves=app.server.saves
  await app.run('refreshOnReturn()');await settle()
  assert.equal(app.run('revision'),5);assert.equal(app.run('targets[0]'),9);assert.equal(app.run('page'),3)
  assert.equal(app.server.saves,saves)
  // Unsaved changes stay, and a change made during the check stays too.
  app.server.save=502
  edit(app,77);await settle()
  app.server.db={revision:6,payload}
  await app.run('refreshOnReturn()')
  assert.equal(app.run('targets[0]'),77)
  const late=await open()
  late.server.answers={touch:()=>{late.run('targets[0]=88');return Response.json({revision:9})}}
  await late.run('refreshOnReturn()')
  assert.equal(late.run('targets[0]'),88);assert.equal(late.server.requests.filter(r=>r==='load').length,1)
  console.log('Returning to the page loads changes from elsewhere and never drops local ones')
 }
 {
  const app=await open()
  const stored=JSON.stringify(app.server.db.payload)
  const again=await open(payload=>{const next=reorder(JSON.parse(stored));for(const key of Object.keys(payload))delete payload[key];Object.assign(payload,next)})
  assert.equal(again.server.saves,0)
  assert.equal(again.run('unsaved()'),false)
  assert.equal(again.run('sameData([1,2],[2,1])'),false)
  assert.equal(again.run('sameData({a:1},{a:1,b:undefined})'),false)
  console.log('An unchanged login does not save, whatever the key order')
 }
 {
  const app=await open()
  app.server.save=502
  edit(app,501);await settle()
  assert(app.node('#sync').textContent.includes('újrapróbáljuk'))
  assert.equal(app.node('#retry').hidden,false)
  await retry(app)
  const delays=app.timers.slice(-2).map(t=>t.delay)
  assert(delays[1]>delays[0])
  app.server.save=null
  await retry(app)
  assert.equal(app.server.db.payload.targets[0],501)
  assert.equal(app.node('#sync').textContent,'Mentve')
  assert.equal(app.run('failures'),0)
  assert.equal(app.timers.some(t=>t.fn),false)
  console.log('A failed save is retried with growing delays')
 }
 {
  // The server stores the data, the answer is lost, and the owner keeps editing.
  const app=await open()
  app.server.save='lost'
  edit(app,601);await settle()
  app.server.db.payload=reorder(app.server.db.payload)
  app.server.save=null
  edit(app,602);await settle();await settle()
  assert.equal(app.run('blocked'),false)
  assert.equal(app.server.db.payload.targets[0],602)
  assert.equal(app.run('revision'),app.server.db.revision)
  assert.equal(app.node('#sync').textContent,'Mentve')
  console.log('A stored save with a lost answer is recognized')
 }
 {
  const app=await open()
  app.server.db={revision:app.server.db.revision+3,payload:reorder(app.server.db.payload)}
  edit(app,701);await settle();await settle()
  assert.equal(app.run('blocked'),false)
  assert.equal(app.server.db.payload.targets[0],701)
  const theirs={revision:app.server.db.revision+1,payload:{...app.server.db.payload,targets:[9,9,9]}}
  app.server.db=theirs
  edit(app,702);await settle();await settle()
  assert.equal(app.run('blocked'),true)
  assert.equal(app.server.db,theirs)
  assert(app.node('#sync').textContent.includes('Másik eszközön'))
  edit(app,703);await settle()
  assert.equal(app.server.db,theirs)
  console.log('Only a real change elsewhere is a conflict, and it is never overwritten')
 }
 {
  // A lost answer followed by a change on another device must stay a conflict.
  const app=await open()
  app.server.save='lost'
  edit(app,801);await settle()
  app.server.save=null
  const theirs={revision:app.server.db.revision+1,payload:{...app.server.db.payload,targets:[8,8,8]}}
  app.server.db=theirs
  await retry(app)
  assert.equal(app.run('blocked'),true)
  assert.equal(app.server.db,theirs)
  console.log('A later change elsewhere is not mistaken for a lost answer')
 }
 {
  const app=await open()
  app.server.save=413
  edit(app,901);await settle()
  assert.equal(app.timers.some(t=>t.fn),false)
  assert(app.node('#sync').textContent.includes('nem fogadta el'))
  console.log('A rejected save is not repeated')
 }
 for(const [fault,kept] of [[null,true],[502,false]]){
  const app=await open()
  app.server.save=502
  edit(app,1001);await settle()
  app.server.save=fault
  app.run('expireSession();expireSession()')
  assert.equal(app.node('#view').innerHTML,'')
  await settle();await settle();await settle()
  assert.equal(app.run('ready'),false)
  assert.equal(app.server.db.payload.targets[0]===1001,kept)
  assert.equal(app.store['cf.unsaved']!==undefined,!kept)
  assert.equal(app.server.requests.filter(action=>action==='logout').length,1)
  assert.equal(app.server.requests.at(-1),'logout')
  if(!kept){
   assert(/^\d+$/.test(app.store['cf.unsaved']))
   app.run('page=0')
   assert(app.run('reminder()').includes('talán nem mentődtek'))
   app.run("backupAction('dismiss')")
   assert(!app.run('reminder()').includes('talán nem mentődtek'))
  }
 }
 {
  const app=await open()
  app.server.save=401
  edit(app,1101);await settle()
  assert.equal(app.run('ready'),false)
  assert(app.store['cf.unsaved'])
  console.log('Expiry makes a last attempt and leaves only a dated warning')
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
