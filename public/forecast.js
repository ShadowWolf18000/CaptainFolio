const months='Január Február Március Április Május Június Július Augusztus Szeptember Október November December'.split(' ')
const samplePlan={
 opening:90000,first:325000,
 costs:['Lakhatás','Élelmiszer','Bérlet','Kikapcsolódás','Egyéb'],
 rows:months.map((_,i)=>({
  minutes:[(132+i%3*8)*60,(148+i%3*8)*60],
  rate:i<6?2550:2700, extra:i===3?45000:0,
  costs:[135000,72000,9900,i===6?215000:24000,i===2?85000:10000],
  reserved:(i+1)*18000+(i<6?30000*(i+1):0)
 }))
}
function forecast(plan){
 const balances=[plan.opening,plan.opening],pay=[plan.first,plan.first]
 return plan.rows.map(row=>{
  const spent=row.costs.reduce((a,b)=>a+b,0)
  const cases=row.minutes.map((minutes,i)=>{
   const salary=pay[i],income=salary+row.extra
   pay[i]=Math.round(minutes*row.rate/60)
   balances[i]+=income-spent
   return {minutes,salary,income,earned:pay[i],balance:balances[i],free:balances[i]-row.reserved}
  })
  return {spent,cases,delta:cases[1].free-cases[0].free}
 })
}
if(typeof module!=='undefined')module.exports={forecast,samplePlan}
function parsePlan(text){
 const data=JSON.parse(text)
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999
 const array=(a,n)=>Array.isArray(a)&&a.length===n
 if(data.version!==1||!valid(data.opening)||!valid(data.first)||!array(data.rows,12)||
    !Array.isArray(data.costs)||data.costs.length<1||data.costs.length>60||
    !data.costs.every(s=>typeof s==='string'&&s.length>0&&s.length<=100))throw Error('Invalid plan')
 const rows=data.rows.map(({rate,extra,reserved,costs,minutes},i)=>{
  if(![rate,extra,reserved].every(valid)||!array(costs,data.costs.length)||!costs.every(valid)||
     !array(minutes,2)||!minutes.every(m=>valid(m)&&m<=new Date(2027,i+1,0).getDate()*1440))throw Error('Invalid month')
  return {rate,extra,reserved,costs,minutes}
 })
 return {opening:data.opening,first:data.first,costs:data.costs,rows}
}
if(typeof module!=='undefined')module.exports.parsePlan=parsePlan
;(globalThis.loadedParts??=[]).push('0.14.0')
