// Date rules, validation before saving, and recovery of damaged snapshots. Fictional data only.
const assert=require('node:assert/strict'),{start,settle}=require('./test-client.cjs')
// Submit the transaction form the way the browser does, with the given field values.
function submit(app,values,id=-1){
 app.values={kind:'expense',label:'Teszt',amount:'1000',account:'0',category:'0',url:'',...values}
 app.node('dialog form').elements=Object.fromEntries(['label','kind','account','date','target','category'].map(key=>[key,{parentElement:{firstChild:{}}}]))
 app.run(`FormData=class{constructor(){return ${JSON.stringify(Object.entries(app.values))}}};openForm('entry',${id});form.onsubmit({preventDefault(){}})`)
 return app.node('[role=alert]').textContent
}
async function main(){
 {
  const {run}=await start()
  const valid=s=>run(`validDate(${JSON.stringify(s)})`),calendar=s=>run(`calendarDate(${JSON.stringify(s)})`)
  for(const s of ['2000-01-01','2026-12-23','2028-02-29','2099-12-31'])assert.equal(valid(s),true,s)
  for(const s of ['0026-12-20','1999-12-31','2100-01-01','2027-02-29','2026-13-01','2026-00-10','2026-04-31','2026-4-3','26-12-20','','2026-12-20 ',null])assert.equal(valid(s),false,String(s))
  for(const s of ['0026-12-20','1996-02-29','2000-02-29'])assert.equal(calendar(s),true,s)
  for(const s of ['1900-02-29','2026-02-30'])assert.equal(calendar(s),false,s)
  console.log('Date rules passed')
 }
 {
  const app=await start()
  await settle()
  const count=app.run('entries.length'),saves=app.server.saves
  assert(submit(app,{date:'0026-12-20'}).includes('évszám'))
  assert(submit(app,{date:'0026-12-20'},0).includes('évszám'))
  assert(submit(app,{date:'2098-01-01'}).includes('későbbi'))
  await settle()
  assert.equal(app.run('entries.length'),count)
  assert.equal(app.server.saves,saves)
  assert.equal(submit(app,{date:app.run('today')}),'')
  await settle()
  assert.equal(app.run('entries.length'),count+1)
  assert.equal(app.server.db.payload.entries.length,count+1)
  // The stored result must load again.
  assert.doesNotThrow(()=>app.run(`validateBackup(${JSON.stringify(JSON.stringify(app.server.db.payload))})`))
  console.log('Entry form rejects implausible dates and saved data loads again')
 }
 {
  // Data stored by 0.9.1 with a mistyped year must open, so that it can be corrected.
  const app=await start(payload=>{payload.entries[0].date='0026-12-20'})
  assert.equal(app.run('ready'),true)
  assert.equal(app.run('recovery'),null)
  assert.equal(app.run('entries[0].date'),'0026-12-20')
  assert.equal(submit(app,{date:'2026-12-20'},0),'')
  await settle()
  assert.equal(app.server.db.payload.entries[0].date,'2026-12-20')
  console.log('Snapshot locked out by 0.9.1 opens and can be corrected')
 }
 {
  const app=await start()
  await settle()
  const before=JSON.stringify(app.server.db)
  app.run('entries[0].amount=0.5;sync()')
  await settle()
  assert.equal(JSON.stringify(app.server.db),before)
  assert(app.node('#sync').textContent.includes('Tranzakciók · 1. tétel'))
  app.run('entries[0].amount=5;sync()')
  await settle()
  assert.equal(app.server.db.payload.entries[0].amount,5)
  assert.equal(app.node('#sync').textContent,'Mentve')
  console.log('Invalid state is never saved and saving resumes after a correction')
 }
 {
  const app=await start(payload=>{payload.entries[2].amount=-1})
  const stored=JSON.stringify(app.server.db)
  assert.equal(app.run('ready'),false)
  assert.equal(app.node('#recovery').hidden,false)
  assert.equal(app.node('#recoveryLoad').disabled,true)
  assert(app.node('#recoveryPlace').textContent.includes('Tranzakciók · 3. tétel'))
  app.run('targets[0]=123;draw();sync()')
  await settle()
  assert.equal(JSON.stringify(app.server.db),stored)
  app.node('#recoverySave').onclick()
  assert.equal(app.files.at(-1),JSON.stringify(app.server.db.payload))
  assert.equal(app.node('#recoveryLoad').disabled,false)
  const replace=async text=>{app.run(`replaceDamaged({size:1,text:async()=>${JSON.stringify(text)}})`);await settle()}
  await replace(app.files.at(-1))
  await replace('not json')
  assert.equal(JSON.stringify(app.server.db),stored)
  assert.equal(app.run('ready'),false)
  const repaired=JSON.parse(app.files.at(-1))
  repaired.entries[2].amount=777
  await replace(JSON.stringify(repaired))
  assert.equal(app.run('ready'),true)
  assert.equal(app.server.db.revision,2)
  assert.equal(app.server.db.payload.entries[2].amount,777)
  console.log('Recovery exports the original, never overwrites it unasked and restores a valid backup')
 }
 // Ending the recovery while a chosen file is still being read must not reopen the app.
 for(const end of ["$('#recoveryExit').onclick()",'expireSession()','lock()']){
  const app=await start(payload=>{payload.entries[2].amount=-1})
  const stored=JSON.stringify(app.server.db)
  const valid=JSON.parse(stored).payload
  valid.entries[2].amount=777
  app.node('#recoverySave').onclick()
  let finishLogout
  app.server.logout=new Promise(resolve=>{finishLogout=resolve})
  app.run(`let finishRead;replaceDamaged({size:1,text:()=>new Promise(resolve=>{finishRead=resolve})})`)
  app.run(end)
  for(const id of ['Save','Load','Exit'])assert.equal(app.node('#recovery'+id).disabled,true,end)
  app.run(`finishRead(${JSON.stringify(JSON.stringify(valid))})`)
  await settle()
  assert.equal(app.run('ready'),false,end)
  assert.equal(app.run('signedIn()'),false,end)
  // A read started after the end is ignored too.
  app.run(`replaceDamaged({size:1,text:async()=>${JSON.stringify(JSON.stringify(valid))}})`)
  finishLogout()
  await settle()
  assert.equal(app.run('ready'),false,end)
  assert.equal(app.server.saves,0,end)
  assert.equal(JSON.stringify(app.server.db),stored,end)
 }
 console.log('Logout, expiry and lock cancel a pending recovery')
}
main().catch(error=>{console.error(error);process.exitCode=1})
