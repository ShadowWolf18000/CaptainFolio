const assert = require('node:assert/strict')
const balances = require('./public/ledger.js')
const accounts = [{opening:500},{opening:200}]
const transfer = {kind:'transfer',account:0,target:1,amount:150}
assert.deepEqual(balances(accounts,[transfer]),[350,350])
assert.deepEqual(balances(accounts,[transfer,{kind:'income',account:0,amount:25},{kind:'expense',account:1,amount:12}]),[375,338])
for (const amount of [-1,0,0.5,NaN]) assert.throws(()=>balances(accounts,[{...transfer,amount}]))
assert.throws(()=>balances(accounts,[{...transfer,target:0}]))

{
 const {forecast,samplePlan}=require('./public/forecast')
 const data=forecast(samplePlan)
 const check=require('node:assert/strict')
 check.equal(data[0].cases[0].salary,samplePlan.first)
 check.equal(data[0].delta,0)
 check.equal(data[6].cases[1].salary,data[5].cases[1].earned)
 const changed=structuredClone(samplePlan)
 changed.rows[11].rate*=2
 check.equal(forecast(changed)[11].cases[1].balance,data[11].cases[1].balance)
 changed.rows[2].reserved+=3000
 check.equal(forecast(changed)[2].cases[0].free,data[2].cases[0].free-3000)
 check.equal(forecast(changed)[3].cases[0].balance,data[3].cases[0].balance)
 changed.rows[0].rate+=60
 check.equal(forecast(changed)[1].cases[0].salary,data[1].cases[0].salary+changed.rows[0].minutes[0])
 console.log('Forecast checks passed')
}
{
 const {parsePlan,samplePlan}=require('./public/forecast')
 const pack=p=>JSON.stringify({...p,version:1})
 assert.deepEqual(parsePlan(pack(samplePlan)),samplePlan)
 assert.throws(()=>parsePlan(pack({...samplePlan,first:'100'})))
 assert.throws(()=>parsePlan(pack({...samplePlan,costs:[]})))
 assert.throws(()=>parsePlan(pack({...samplePlan,rows:[]})))
}
