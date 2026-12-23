// Listing and restoring earlier versions. Fictional data only.
const assert=require('node:assert/strict'),{start,settle}=require('./test-client.cjs')
async function main(){
 const app=await start()
 await settle();await settle()
 const old=JSON.parse(JSON.stringify(app.server.db.payload))
 old.targets[0]=4321
 const time='2026-12-20T09:30:00+00:00'
 let answer=old
 app.server.answers={history:()=>Response.json({versions:[{id:7,revision:3,saved_at:time,bytes:2048}]}),version:body=>(assert.equal(body.id,7),Response.json({payload:answer}))}
 app.run('page=5;draw()')
 assert(app.node('#view').innerHTML.includes('Korábbi változatok'))
 app.run('listVersions()');await settle()
 assert(app.node('#versions').innerHTML.includes('2026. december 20. 10:30'))
 assert(app.node('#versions').innerHTML.includes('data-history="7"'))
 const restore=async()=>{app.run(`restoreVersion(7,'${time}')`);await settle();await settle()}
 // A damaged version is refused.
 const saves=app.server.saves
 answer={...old,targets:[]}
 await restore()
 assert(app.messages.at(-1).includes('nem sikerült betölteni'))
 // Unsaved edits block the restore, so they cannot be lost.
 answer=old
 app.server.save=502
 app.run('targets[1]=77;draw()');await settle()
 await restore()
 assert(app.messages.at(-1).includes('Előbb várd meg'))
 app.server.save=null
 app.run('sync()');await settle()
 assert.equal(app.server.db.payload.targets[1],77)
 assert(app.server.saves>saves)
 // A restore is a normal save on top of the current revision.
 const revision=app.server.db.revision
 await restore()
 assert(app.messages.at(-1).includes(old.entries.length+' tranzakció'))
 assert.equal(app.server.db.revision,revision+1)
 assert.equal(app.server.db.payload.targets[0],4321)
 app.server.answers.history=()=>new Response('',{status:404})
 app.run('listVersions()');await settle()
 assert(app.node('#versions').innerHTML.includes('nincsenek bekapcsolva'))
 // A session that ends during the download stays closed.
 let finish
 app.server.answers.version=()=>new Promise(resolve=>{finish=()=>resolve(Response.json({payload:old}))})
 const before=JSON.stringify(app.server.db),asked=app.messages.length
 app.run(`restoreVersion(7,'${time}')`);await settle()
 app.run('expireSession()');finish();await settle();await settle()
 assert.equal(app.messages.length,asked)
 assert.equal(JSON.stringify(app.server.db),before)
 console.log('Version list, guarded restore and missing migration passed')
}
main().catch(error=>{console.error(error);process.exitCode=1})
