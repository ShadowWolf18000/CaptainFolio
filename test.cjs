const assert = require('node:assert/strict')
const balances = require('./public/ledger.js')
const accounts = [{opening:500},{opening:200}]
const transfer = {kind:'transfer',account:0,target:1,amount:150}
assert.deepEqual(balances(accounts,[transfer]),[350,350])
assert.deepEqual(balances(accounts,[transfer,{kind:'income',account:0,amount:25},{kind:'expense',account:1,amount:12}]),[375,338])
for (const amount of [-1,0,0.5,NaN]) assert.throws(()=>balances(accounts,[{...transfer,amount}]))
assert.throws(()=>balances(accounts,[{...transfer,target:0}]))
