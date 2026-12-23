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
// The stored plan is the one of this year. Every later year follows without a gap.
const firstPlanYear=2027,maxPlans=30
const daysInMonth=(year,index)=>new Date(year,index+1,0).getDate()
// What cases A and B start the year with. A plan without its own opening numbers continues the
// year before it: the December balance, and the pay earned in December.
function planStart(plan,previous){
 if(plan.opening!==null)return {balances:[plan.opening,plan.opening],pay:[plan.first,plan.first]}
 const cases=previous[11].cases
 return {balances:cases.map(c=>c.balance),pay:cases.map(c=>c.earned)}
}
// The forecast of every year, in order.
function forecastAll(list){
 let previous=null
 return list.map(plan=>previous=forecast(plan,planStart(plan,previous)))
}
// A new year begins as a copy of the last one. Money set aside stays aside, so each month starts
// from the December amount.
function followingPlan(plan,year){
 const reserved=plan.rows[11].reserved
 return {opening:null,first:null,...(plan.links?{links:[...plan.links]}:{}),...(plan.fixed?{fixed:[...plan.fixed]}:{}),costs:[...plan.costs],rows:plan.rows.map((row,i)=>({
  minutes:row.minutes.map(m=>Math.min(m,daysInMonth(year,i)*1440)),rate:row.rate,extra:row.extra,costs:[...row.costs],reserved
 }))}
}
function forecast(plan,start=planStart(plan)){
 const balances=[...start.balances],pay=[...start.pay]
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
if(typeof module!=='undefined')module.exports={forecast,forecastAll,followingPlan,samplePlan}
// Only a year that follows another one may leave its opening numbers open.
function parsePlan(text,year=firstPlanYear){
 const data=JSON.parse(text)
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999
 const array=(a,n)=>Array.isArray(a)&&a.length===n
 const carried=year>firstPlanYear&&data.opening===null&&data.first===null
 if(data.version!==1||!carried&&(!valid(data.opening)||!valid(data.first))||!array(data.rows,12)||
    !Array.isArray(data.costs)||data.costs.length<1||data.costs.length>60||
    !data.costs.every(s=>typeof s==='string'&&s.length>0&&s.length<=100))throw Error('Invalid plan')
 const rows=data.rows.map(({rate,extra,reserved,costs,minutes},i)=>{
  if(![rate,extra,reserved].every(valid)||!array(costs,data.costs.length)||!costs.every(valid)||
     !array(minutes,2)||!minutes.every(m=>valid(m)&&m<=daysInMonth(year,i)*1440))throw Error('Invalid month')
  return {rate,extra,reserved,costs,minutes}
 })
 // Optional: the cost line of each category. Without usable links the names decide.
 const links=data.links,usable=Array.isArray(links)&&links.length<=60&&links.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<data.costs.length)
 // Optional: the cost lines that are paid once a month.
 const fixed=Array.isArray(data.fixed)?[...new Set(data.fixed)].filter(n=>Number.isInteger(n)&&n>=0&&n<data.costs.length):[]
 return {opening:data.opening,first:data.first,costs:data.costs,rows,...(usable?{links}:{}),...(fixed.length?{fixed}:{})}
}
if(typeof module!=='undefined')module.exports.parsePlan=parsePlan
;(globalThis.loadedParts??=[]).push('0.25.2')
