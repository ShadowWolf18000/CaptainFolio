// Several years of plans, and the plan compared with the ledger. Fictional data only.
const assert=require('node:assert/strict')
const {start}=require('./test-client.cjs')
;(async()=>{
 const app=await start(),run=app.run,json=s=>JSON.parse(run('JSON.stringify('+s+')'))
 const load=b=>run('restoreBackup(validateBackup('+JSON.stringify(JSON.stringify(b))+'))')
 const single=json('snapshot()')
 assert(!('laterPlans' in single))
 run('planAction("add")')
 assert.deepEqual(json('[plans.length,planIndex,planYear(),selectedMonth]'),[2,1,2028,0])
 const [first,second]=json('forecastAll(plans)')
 for(const j of [0,1]){
  assert.equal(second[0].cases[j].salary,first[11].cases[j].earned)
  assert.equal(second[0].cases[j].balance,first[11].cases[j].balance+second[0].cases[j].income-second[0].spent)
 }
 // The leap day counts, and a longer February does not survive in a common year.
 assert.equal(run('setPlanField("h0","0")'),'')
 run('selectedMonth=1');assert.equal(run('setPlanField("h0",String(29*24))'),'')
 run('planAction("add")');assert.equal(run('plans[2].rows[1].minutes[0]'),28*1440)
 const saved=json('snapshot()')
 assert.equal(saved.laterPlans.length,2);assert.equal(saved.plan.opening,single.plan.opening)
 load(saved);assert.deepEqual(json('snapshot()'),saved)
 assert.equal(run('plan===plans[planIndex]'),true)
 for(const change of [b=>b.plan.opening=null,b=>{b.plan.opening=b.plan.first=null},b=>b.laterPlans[0].first=5,b=>b.laterPlans[1].rows[1].minutes[0]=29*1440,b=>b.laterPlans={}]){
  const b=structuredClone(saved);change(b);assert.throws(()=>load(b))
 }
 run('openPlan(2);planAction("remove");planAction("remove");planAction("remove")')
 assert.equal(run('plans.length'),1)
 assert.deepEqual(json('snapshot()'),single)
 console.log('Years follow each other, load back and are removed')

 const entry=(date,kind,amount,category=0)=>({date,kind,amount,category,account:0,label:'x'})
 const data=json('forecastAll(plans)[0]'),plan=i=>data[i].cases[0]
 const list=[entry('2027-01-05','income',plan(0).income),entry('2027-01-09','expense',data[0].spent+6000),entry('2027-03-02','income',plan(2).income),entry('2027-03-02','expense',data[2].spent+2000),
  {...entry('2027-01-11','transfer',50000),target:1},entry('2026-01-01','expense',999),entry('2027-04-01','expense',700)]
 const progress=(items,day)=>json(`yearProgress(${JSON.stringify(data)},${JSON.stringify(items)},2027,'${day}')`)
 const p=progress(list,'2027-04-10')
 // February has no entries, so it is left out. April is still open.
 assert.deepEqual([p.closed,p.gap,p.kept,p.pace],[2,-8000,p.goal-8000,p.goal-8000-4000*9])
 assert.deepEqual(p.rows.slice(0,5).map(r=>r.state),['closed','closed','closed','current','future'])
 assert.equal(p.rows[3].actual.spent,700);assert.equal(p.rows[1].free,null)
 assert.deepEqual([progress([],'2027-01-10').pace,progress([],'2026-12-23').closed],[null,0])
 const done=progress(list,'2028-02-01');assert.equal(done.pace,done.kept)
 console.log('Differences and year-end figures passed')

 // Categories pair up by name until the owner decides.
 assert.deepEqual(json('categories.map((_,i)=>costLine(plan,i))'),json('categories.map(c=>{const i=plan.costs.indexOf(c);return i<0?null:i})'))
 run('plan.links=categories.map(()=>null);plan.links[1]=0')
 const lines=json('costLines(plan,0,{categories:{0:300,1:200}})')
 assert.equal(lines.lines[0].spent,200);assert.deepEqual(lines.rest,[{label:'Élelmiszer',spent:300}])
 const linked=json('snapshot()');load(linked);assert.deepEqual(json('snapshot()'),linked)
 linked.plan.links=[99];load(linked);assert.equal(run('plan.links'),undefined)

 // The page itself, before the plan starts, without entries, in the plan and beyond it.
 const view=day=>run(`today='${day}';month=today.slice(0,7);factMonth=null;factsView()`)
 run('categories[0]="<b>x";entries.length=0')
 assert(view('2026-12-23').includes('2027 januárjában indul'))
 assert(view('2027-01-02').includes('első lezárt hónap után'))
 run(`entries.push(...${JSON.stringify(list)})`)
 const page=view('2027-04-10')
 assert(page.includes('Ha így folytatod')&&page.includes('nincs könyvelés')&&!page.includes('<b>x')&&!/NaN|undefined/.test(page))
 assert(view('2028-01-03').includes('még nincs megtervezve'))
 run('plans.push(followingPlan(plans[0],2028))')
 assert(view('2028-01-03').includes('data-fact-month="2027-12"'))
 console.log('Category pairs and the page passed')
})().catch(error=>{console.error(error);process.exitCode=1})
