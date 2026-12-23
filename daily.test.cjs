// The daily allowance and its week. Fictional data only.
const assert=require('node:assert/strict')
const {start}=require('./test-client.cjs')
;(async()=>{
 const app=await start(),run=app.run,json=s=>JSON.parse(run('JSON.stringify('+s+')'))
 const limit=day=>json(`dayLimit('${day}')`)
 run(`entries.length=queue.length=schedules.length=0;accounts.forEach((a,i)=>a.opening=[300000,20000,50000,0][i]||0);today='2027-08-14';month='2027-08'
 plan.rows[7].reserved=80000;plan.rows[7].costs=[100000,70000,9900,30000,10000];categories[1]='Lakhatás'`)
 const spend=(date,amount,category,more={})=>run(`entries.push(${JSON.stringify({kind:'expense',label:'x',account:0,date,amount,category,...more})})`)
 // 320000 free, 30000 still to set aside, 18 days with today.
 assert.deepEqual(limit('2027-08-14'),{free:320000,recurring:0,fixed:0,saving:30000,keep:0,rest:290000,left:18,spent:0,limit:16100})
 // Spending of the day lowers what is left of the allowance, not the allowance.
 spend('2027-08-14',5000,0)
 assert.deepEqual([limit('2027-08-14').limit,limit('2027-08-14').spent],[16100,5000])
 assert(run('dailyPanel()').includes('11\u00a0100'))
 // A fixed line is held back until it is paid, and its payment is not everyday spending.
 run('plan.fixed=[0]')
 assert.deepEqual([limit('2027-08-14').fixed,limit('2027-08-14').rest],[100000,190000])
 spend('2027-08-14',100000,1)
 assert.deepEqual([limit('2027-08-14').fixed,limit('2027-08-14').rest,limit('2027-08-14').spent],[0,190000,5000])
 assert.equal(limit('2027-08-13').fixed,100000)
 // Recurring payments: pending, still to come this month, paused and next month.
 run(`schedules.push({label:'A',amount:7000,start:'2027-07-20',account:0,category:5,interval:1,paused:false},{label:'B',amount:9000,start:'2027-07-20',account:0,category:5,interval:1,paused:true},{label:'C',amount:3000,start:'2027-08-10',account:0,category:5,interval:1,paused:false},{label:'D',amount:1,start:'2027-09-01',account:0,category:5,interval:1,paused:false});refreshQueue()`)
 // A: July 20 is overdue and August 20 is ahead. C: August 10 waits for approval.
 assert.equal(limit('2027-08-14').recurring,7000+7000+3000)
 // Approving moves the amount from "due" to paid. The result stays the same.
 const before=limit('2027-08-14').rest
 run("{const e=queue.find(e=>e.label==='C');entries.push({...e});e.status=1}")
 assert.deepEqual([limit('2027-08-14').rest,limit('2027-08-14').spent],[before,5000])
 // A line with the name of a recurring payment counts once.
 run("schedules[0].label=' lakhatás '");run("entries.splice(entries.findIndex(e=>e.amount===100000),1).length")
 assert.equal(limit('2027-08-14').fixed,0)
 run('preferences.keep=100000');assert.equal(limit('2027-08-14').keep,100000)
 // Nothing left, overspending and the last day of the month.
 run('preferences.keep=900000');assert.equal(limit('2027-08-14').limit,0)
 assert(run('dailyPanel()').includes('nem marad elkölthető'))
 run('delete preferences.keep');assert.equal(limit('2027-08-31').left,1)
 assert.deepEqual(json('weekDays().map(d=>d.day)'),['2027-08-09','2027-08-10','2027-08-11','2027-08-12','2027-08-13','2027-08-14','2027-08-15'])
 // No plan for the month, and no NaN in the page.
 for(const day of ['2026-12-31','2027-01-01','2028-02-29']){run(`today='${day}'`);assert(!/NaN|undefined/.test(run('dailyPanel()')))}
 // The two choices survive a snapshot, absent ones stay absent.
 run('preferences.keep=5000');const saved=json('snapshot()')
 run('restoreBackup(validateBackup('+JSON.stringify(JSON.stringify(saved))+'))')
 assert.deepEqual([json('snapshot()').preferences,json('snapshot()').plan.fixed],[saved.preferences,[0]])
 delete saved.preferences.keep;delete saved.plan.fixed
 run('restoreBackup(validateBackup('+JSON.stringify(JSON.stringify(saved))+'))')
 assert(!('keep' in json('snapshot()').preferences)&&!('fixed' in json('snapshot()').plan))
 console.log('Daily allowance passed')
})().catch(error=>{console.error(error);process.exitCode=1})
