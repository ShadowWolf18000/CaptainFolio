const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const nodes={},node=q=>nodes[q]??={setAttribute(){},classList:{toggle(){return true}},elements:{},close(){}}
const env=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],addEventListener(){},body:node('body')},window:{scrollTo(){}}})
const run=s=>vm.runInContext(s,env),json=s=>JSON.parse(run('JSON.stringify('+s+')'))
for(const name of ['ledger','forecast','planner','progress','daily','purchase','summary','portfolio','subscriptions','backup','files','overview','icons','charts','transactions','features','app'])run(fs.readFileSync('public/'+name+'.js','utf8'))
const load=b=>run('restoreBackup(validateBackup('+JSON.stringify(JSON.stringify(b))+'))')
const rejects=b=>assert.throws(()=>run('validateBackup('+JSON.stringify(JSON.stringify(b))+')'))

// The old format, as 0.9.5 wrote it.
run("accounts.push({name:'Üres persely',opening:0,type:2,parent:0},{name:'Autó persely',opening:5000,type:2,parent:0});preferences.goalAccounts=[2,5];preferences.watchPins=[5,null,3]")
run("queue[0].status=1;entries.push({label:'Jóváhagyott',date:today,kind:'expense',amount:100,account:0,target:0,category:5,rule:1,status:0},{label:'Autó',date:today,kind:'transfer',amount:700,account:0,target:5,category:7});trash.push({label:'Törölt',date:today,kind:'expense',amount:50,account:1,category:0})")
const old=json("{format:'CaptainFolio-4',categories,preferences,debts,accounts,assets,entries,queue,schedules,targets,trash,plan:{...plan,version:1}}")
const balances=json('wallet()')
load(old)
assert.deepEqual(json('wallet()'),balances)
assert.deepEqual(json('({entries,trash,accounts,schedules,queue})'),(({entries,trash,accounts,schedules,queue})=>{
 const name=(list,prefix)=>list.map((item,i)=>({...item,uid:prefix+i}))
 return {entries:name(entries,'e'),trash:name(trash,'t'),accounts:name(accounts,'a'),schedules:name(schedules,'s'),queue}
})(old))
const first=json('snapshot()')
assert.equal(first.format,'CaptainFolio-5')
assert.equal(first.entries.at(-1).target,'a5')
assert.equal(first.accounts[5].parent,'a0')
assert.equal(first.queue[0].rule,'s'+old.queue[0].rule)
assert.deepEqual([first.preferences.goalAccounts,first.preferences.watchPins],[['a2','a5'],['a5',null,'a3']])
load(old);assert.deepEqual(json('snapshot()'),first)
load(first);assert.deepEqual(json('snapshot()'),first)
assert.deepEqual(json('wallet()'),balances)
console.log('Conversion keeps every record and balance')

// Removing a pocket moves positions, but no stored reference changes.
assert.equal(run('removePocket(4)'),true)
const after=json('snapshot()')
assert.deepEqual(after,{...first,accounts:first.accounts.filter(a=>a.uid!=='a4')})
load(after);assert.equal(run("accounts[preferences.goalAccounts[1]].name"),'Autó persely')
// Records may arrive in another order.
load({...after,schedules:[...after.schedules].reverse()})
assert.equal(run("schedules[queue[0].rule].uid"),after.queue[0].rule)
run("entries.push({label:'Új',date:today,kind:'expense',amount:1,account:0,category:0})")
const uid=json('snapshot()').entries.at(-1).uid
assert.match(uid,/^[a-z0-9]+$/);assert.equal(json('snapshot()').entries.at(-1).uid,uid)
console.log('References survive removal, reordering and new records')

const broken=change=>{const b=structuredClone(after);change(b);rejects(b)}
broken(b=>b.entries[0].account='nincs')
broken(b=>b.entries[0].account=0)
broken(b=>b.entries.find(e=>e.kind==='transfer').target='nincs')
broken(b=>b.accounts[2].parent='nincs')
broken(b=>b.preferences.goalAccounts[0]='nincs')
broken(b=>b.queue[0].rule='nincs')
broken(b=>b.entries[1].uid=b.entries[0].uid)
broken(b=>delete b.schedules[0].uid)
broken(b=>b.format='CaptainFolio-6')
console.log('Broken references and duplicate identifiers are refused')

// Signing in with the old format must not write; the owner's next change stores the new one.
const {start,settle}=require('./test-client.cjs')
;(async()=>{
 const app=await start(payload=>{
  for(const key of Object.keys(payload))delete payload[key]
  Object.assign(payload,structuredClone(old),{queue:[],schedules:[]})
  payload.entries=payload.entries.filter(e=>e.rule===undefined)
 })
 await settle();await settle()
 assert.equal(app.server.saves,0)
 assert.equal(app.run('unsaved()'),false)
 assert.equal(app.server.db.payload.format,'CaptainFolio-4')
 app.run('targets[0]=123456;draw()')
 await settle();await settle()
 assert.equal(app.server.saves,1)
 assert.equal(app.server.db.payload.format,'CaptainFolio-5')
 assert.deepEqual(app.server.db.payload.entries.map(e=>e.uid),old.entries.filter(e=>e.rule===undefined).map((e,i)=>'e'+i))
 console.log('The format changes only with the next save')
})().catch(error=>{console.error(error);process.exitCode=1})
