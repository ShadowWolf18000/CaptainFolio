// The quick entry dial in a small mocked page. Fictional data only.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const nodes={},timers=[]
const make=()=>{const set=new Set();return {style:{},dataset:{},elements:{},classList:{add:c=>set.add(c),remove:c=>set.delete(c),contains:c=>set.has(c),toggle(c,on=!set.has(c)){on?set.add(c):set.delete(c);return on}},setAttribute(){},showModal(){this.open=true},close(){this.open=false},querySelector:q=>node('in '+q)}}
const node=q=>nodes[q]??=make()
const env=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],addEventListener(){},body:make()},scrollTo(){},matchMedia:()=>({matches:true}),setTimeout:fn=>timers.push(fn),clearTimeout(id){if(id)timers[id-1]=null}})
env.window=env
const run=s=>vm.runInContext(s,env)
for(const name of ['ledger','forecast','planner','progress','daily','purchase','summary','portfolio','subscriptions','backup','files','overview','icons','charts','transactions','features','app','quick'])run(fs.readFileSync('public/'+name+'.js','utf8'))
const evaluate=s=>JSON.parse(JSON.stringify(run(s)))
const tap=(q,id,turn)=>{const button={dataset:{q,id,turn},classList:make().classList};node('#fields').onclick({target:{closest:()=>button}})}
const wait=()=>{for(const fn of timers.splice(0))fn?.()}
const count=run('entries.length'),total=run('sum(wallet())')
node('#add').onclick()
assert.equal(node('dialog').open,true)
const html=node('#fields').innerHTML
assert.equal(html.match(/class="quick-seat"/g).length,8)
assert(html.includes('Piac')&&!html.includes('Fizetés ·')&&!html.includes('Utazási megtakarítás'))
// Without an amount nothing is stored.
tap('category','0','0');assert.equal(run('entries.length'),count)
for(const key of ['0','3','4','9','0'])tap('key',key)
tap('back');tap('key','000')
assert.equal(node('#quickAmount').textContent,run('money(349000)'))
tap('back');tap('back')
tap('category','3','135');tap('category','3','135')
assert.equal(run('entries.length'),count+1)
assert.deepEqual(evaluate('entries.at(-1)'),{kind:'expense',date:run('today'),url:'',label:'Szabadidő',amount:3490,category:3,account:0})
assert.equal(run('sum(wallet())'),total-3490)
tap('undo');assert.equal(run('entries.length'),count);wait()
// Repeating copies the entry with a new date, here for yesterday.
tap('day');tap('repeat','0');tap('repeat','0')
assert.equal(run('entries.length'),count+1)
const copy=evaluate('entries.at(-1)')
assert.deepEqual([copy.label,copy.amount,copy.account,copy.uid],['Piac',7200,1,undefined])
assert(copy.date<run('today'))
wait()
for(let i=0;i<12;i++)tap('key','9')
assert.equal(node('#quickAmount').textContent,run('money(999999999)'))
run('validateBackup(JSON.stringify(snapshot()))')
node('dialog form').elements=new Proxy({},{get:(t,k)=>t[k]??={parentElement:{firstChild:{}}}})
tap('form');assert.equal(node('dialog').classList.contains('quick'),false);assert(node('#fields').innerHTML.includes('Dokumentum'))
// More than eight categories, renamed and unsafe names.
run("categories.push('Kutya','<b>x');entries.push({label:'Táp',amount:1,kind:'expense',category:8,account:0,date:today});openQuick()")
const many=node('#fields').innerHTML
assert.equal(many.match(/class="quick-seat"/g).length,8)
assert(many.includes('aria-label="Kutya"')&&many.includes('&lt;b&gt;x')&&!many.includes('<b>x'))
console.log('Quick entry, undo, repeating and extra categories passed')
