const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const nodes={}
const node=q=>nodes[q]??={setAttribute(){},classList:{toggle(){return true}},elements:{},showModal(){},close(){}}
const env=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],addEventListener(type,fn){this[type]=fn},body:node('body')},window:{scrollTo(){}}})
const run=s=>vm.runInContext(s,env)
for(const name of ['ledger','forecast','planner','app'])run(fs.readFileSync('public/'+name+'.js','utf8'))
const click=dataset=>env.document.click({target:{closest:()=>({dataset})}})
const before=run('sum(wallet())')
assert.equal((node('#view').innerHTML.match(/class="meter"/g)||[]).length,3)
for(let page=0;page<=5;page++){click({page});assert(node('#view').innerHTML.length>50)}
click({page:3});click({accept:'0'});click({accept:'0'})
assert.equal(run('sum(wallet())'),before-2490)
click({page:2});click({delete:'0'});click({restore:'0'})
assert.equal(run('sum(wallet())'),before-2490)
click({page:4});click({plan:'11'});assert.equal(run('selectedMonth'),11);click({plan:'current'});run('targets[0]=1;draw()');assert(node('#view').innerHTML.includes('var(--red)'))
console.log('Navigation, gauges, approvals and undo passed')
