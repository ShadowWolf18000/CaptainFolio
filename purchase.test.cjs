// When a purchase fits, and what it moves. Fictional data only.
const assert=require('node:assert/strict')
const {start}=require('./test-client.cjs')
;(async()=>{
 const app=await start(),run=app.run,json=s=>JSON.parse(run('JSON.stringify('+s+')'))
 // 100000 a month comes in, 60000 is spent and 10000 set aside: 30000 stays free.
 run(`entries.length=queue.length=schedules.length=trash.length=0;accounts.splice(4);accounts.forEach((a,i)=>{a.opening=[50000,0,20000,0][i];delete a.goal});preferences.goalAccounts=[2,3]
 today='2027-03-15';month='2027-03';plan.opening=0;plan.first=100000;plan.costs=['Minden'];plan.rows.forEach((r,i)=>{r.minutes=[6000,6000];r.rate=1000;r.extra=0;r.costs=[60000];r.reserved=20000+Math.max(0,i-2)*10000})
 targets[1]=50000;targets[2]=100000`)
 const ahead=json('moneyAhead()')
 assert.equal(ahead.length,120)
 assert.deepEqual(ahead.slice(0,3),[{key:'2027-03',free:90000,saved:0},{key:'2027-04',free:120000,saved:10000},{key:'2027-05',free:150000,saved:20000}])
 // The next year repeats the plan: savings stay at the December level.
 assert.equal(ahead[10].key,'2028-01');assert.equal(ahead[10].free,ahead[9].free+40000)
 // What already happened this month is not counted twice.
 run("entries.push({kind:'income',date:'2027-03-02',label:'x',amount:100000,category:6,account:0},{kind:'expense',date:'2027-03-03',label:'x',amount:20000,category:0,account:0})")
 assert.equal(json('moneyAhead()')[0].free,90000)
 run("entries.length=0")
 const plan=price=>json(`purchasePlan(${price})`)
 assert.deepEqual([plan(40000).found,plan(40000).now],[0,true])
 // Enough by the end of the month, but the pay has not arrived yet.
 assert.deepEqual([plan(80000).found,plan(80000).now,plan(80000).shortage],[0,false,30000])
 assert.deepEqual([plan(200000).found,plan(200000).shortage],[4,150000])
 assert.equal(plan(900000000).found,-1)
 // A pocket needs 30000, then the other one 100000 more.
 const goals=plan(120000).goals
 assert.deepEqual(goals.map(g=>g.before),[0,1])
 // After the purchase: 20000 saved + 30000 free in May, then 130000 at the end of July.
 assert.deepEqual(goals.map(g=>g.after),[2,4])
 // A costly month later in the year keeps the purchase away until it is over.
 run('plan.rows[7].costs=[460000]')
 assert(plan(40000).found>5);assert.equal(plan(40000).now,false)
 run('plan.rows[7].costs=[60000];preferences.keep=50000');assert.equal(plan(40000).now,false);run('delete preferences.keep')

 // The page: every outcome, escaping, and a month before the plan starts.
 const page=(label,price)=>run(`purchase={label:${JSON.stringify(label)},price:${price}};purchaseView()`)
 for(const day of ['2026-12-23','2027-03-15','2029-02-28']){
  run(`today='${day}';month=today.slice(0,7)`)
  for(const price of [1,80000,200000,900000000]){
   const html=page('<img src=x>',price)
   assert(!/NaN|undefined|<img/.test(html),day+price)
   assert.equal((html.match(/class="stop main/g)||[]).length,html.includes('nem fér bele')?0:1)
  }
 }
 run("today='2027-03-15';month='2027-03'")
 assert(page('Laptop',200000).includes('Júliusban belefér')&&page('Laptop',40000).includes('Már most belefér'))
 assert.equal(run("inMonth('2028-02')"),'2028 februárjában')
 const before=json('snapshot()');page('Laptop',5);assert.deepEqual(json('snapshot()'),before)
 console.log('Purchase planning passed')
})().catch(error=>{console.error(error);process.exitCode=1})
