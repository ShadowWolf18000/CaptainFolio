// The monthly summary. Fictional data only.
const assert=require('node:assert/strict')
const {start}=require('./test-client.cjs')
;(async()=>{
 const app=await start(),run=app.run,json=s=>JSON.parse(run('JSON.stringify('+s+')'))
 run("entries.length=queue.length=schedules.length=0;today='2027-03-10';month='2027-03'")
 const add=(date,kind,amount,category=0)=>run(`entries.push(${JSON.stringify({date,kind,amount,category,account:0,target:1,label:'x'})})`)
 // Without entries the running month opens and nothing is compared.
 assert.equal(run('summaryKey()'),'2027-03')
 assert(!/NaN|undefined|null/.test(run('summaryView()')))
 add('2027-01-31','expense',1000,0);add('2027-02-05','expense',4000,0);add('2027-02-20','expense',9000,1);add('2027-02-01','income',50000,6)
 add('2027-03-01','expense',6500,0);add('2027-03-10','expense',300,2);add('2027-02-02','transfer',77777)
 assert.equal(run('summaryKey()'),'2027-02')
 const february=json("monthSummary('2027-02')")
 assert.deepEqual([february.now.income,february.now.spent,february.now.count,february.partial],[50000,13000,3,false])
 assert.deepEqual(february.changes.map(r=>[r.label,r.change]),[['Otthon',9000],['Élelmiszer',3000]])
 // The running month looks only at the first ten days of February.
 const march=json("monthSummary('2027-03')")
 assert.deepEqual([march.partial,march.before.spent],[true,4000])
 assert.deepEqual(march.changes.map(r=>r.change),[2500,300])
 // On the last day of February all of January counts, the 29th to 31st too.
 run("today='2027-02-28';month='2027-02'");assert.equal(json("monthSummary('2027-02')").before.spent,1000)
 assert.equal(json("monthSummary('2027-01')").before,null)
 run("today='2027-03-10';month='2027-03'")
 assert.deepEqual([run("shiftMonth('2027-01',-1)"),run("shiftMonth('2027-12',1)"),run('firstMonth()')],['2026-12','2028-01','2027-01'])
 // Yearly and monthly payments, without paused and ended ones. Names are escaped.
 run("schedules.push({label:'<b>A',amount:1000,interval:1,start:'2027-03-20',account:0,category:0,paused:false},{label:'B',amount:5000,interval:12,start:'2027-01-01',account:0,category:0,paused:false},{label:'C',amount:9,interval:1,start:'2027-01-01',account:0,category:0,paused:true},{label:'D',amount:9,interval:1,start:'2026-01-01',end:'2026-05-01',account:0,category:0,paused:false})")
 const page=run('summaryView()')
 assert(page.includes('17\u00a0000')&&page.includes('&lt;b>A'.replace('>','&gt;'))&&!page.includes('<b>A'))
 for(const key of ['2027-01','2027-02','2027-03'])assert(!/NaN|undefined|null/.test(run(`summaryMonth='${key}';summaryView()`)))
 // The two tabs, and leaving the page closes the summary.
 run('page=2;summing=true;draw()');assert(app.node('#view').innerHTML.includes('Mi változott'))
 run('page=0;draw();page=2;draw()');assert(!app.node('#view').innerHTML.includes('Mi változott'))
 console.log('Monthly summary passed')
})().catch(error=>{console.error(error);process.exitCode=1})
