// The monthly summary on the transactions page: where the money went, what changed since the month
// before, and what the recurring payments cost in a year. Transfers do not count.
let summing=false,summaryMonth=null
const shiftMonth=(key,step)=>localDate(new Date(key.slice(0,4),key.slice(5)-1+step,1)).slice(0,7)
// Income and spending by category in one month, up to a day of the month if it is given.
function monthTotals(key,until=31){
 const result={count:0,income:0,spent:0,categories:{}}
 for(const e of entries){
  if(e.kind==='transfer'||e.date.slice(0,7)!==key||Number(e.date.slice(8))>until)continue
  result.count++
  if(e.kind==='income')result.income+=e.amount
  else{result.spent+=e.amount;result.categories[e.category]=(result.categories[e.category]||0)+e.amount}
 }
 return result
}
// A running month is compared with the same days of the month before. "before" is null if that
// month has no entry at all, because then nothing is known about it.
function monthSummary(key){
 const running=key===month,day=Number(today.slice(8)),earlier=shiftMonth(key,-1)
 const last=running&&day<daysInMonth(+key.slice(0,4),key.slice(5)-1)?day:31
 const now=monthTotals(key),before=monthTotals(earlier).count?monthTotals(earlier,last):null
 const ids=[...new Set([...Object.keys(now.categories),...Object.keys(before?.categories||{})])]
 const rows=ids.map(id=>({label:categories[id],spent:now.categories[id]||0,before:before?before.categories[id]||0:null})).sort((a,b)=>b.spent-a.spent||b.before-a.before)
 const changes=before?rows.map(r=>({...r,change:r.spent-r.before})).filter(r=>r.change).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)).slice(0,4):[]
 return {running,partial:last<31,earlier,now,before,rows,changes}
}
const firstMonth=()=>entries.reduce((first,e)=>e.date<first?e.date:first,today).slice(0,7)
// The last full month if it has entries, otherwise the running one.
const summaryKey=()=>summaryMonth||(monthTotals(shiftMonth(month,-1)).count?shiftMonth(month,-1):month)
const summaryTabs=()=>`<div class="tools plan-bar"><div class="tab"><button type="button" class="${summing?'':'active'}" data-summary="off">Tételek</button><button type="button" class="${summing?'active':''}" data-summary="on">Havi összefoglaló</button></div></div>`
const changeText=n=>`<small class="money ${n>0?'neg':n<0?'pos':''}">${n?(n>0?'+':'−')+money(Math.abs(n)):'ugyanannyi'}</small>`
function summaryView(){
 const key=summaryKey(),{running,partial,earlier,now,before,rows,changes}=monthSummary(key)
 const scale=Math.max(1,...rows.map(r=>Math.max(r.spent,r.before||0))),share=n=>(n/scale*100).toFixed(1)+'%',previous=plainMonth(earlier)
 const box=(label,n)=>`<div><small>${label}</small><span class="value money">${money(n)}</span></div>`
 const step=(to,sign,label,off)=>`<button type="button" data-summary="${to}" aria-label="${label}" title="${label}" ${off?'disabled':''}>${sign}</button>`
 const active=schedules.filter(s=>!s.paused&&(!s.end||s.end>=today)).map(s=>({...s,year:s.amount*12/s.interval})).sort((a,b)=>b.year-a.year)
 const basis=before?`A függőleges vonal ${/^[áao]/.test(previous)?'az':'a'} ${previous}i összeget jelzi${partial?', ugyaneddig a napig':''}.`:''
 return `<section class="hero"><div class="spread"><h2>${monthLabel(key)}${running?' · eddig':''}</h2><div class="year-step">${step(shiftMonth(key,-1),'‹','Előző hónap',key<=firstMonth())}${step(shiftMonth(key,1),'›','Következő hónap',key>=month)}</div></div>
 <div class="metrics">${box('Bejött',now.income)}${box('Elment',now.spent)}${box(now.income<now.spent?'Hiányzott':'Megmaradt',Math.abs(now.income-now.spent))}</div></section>
 <div class="facts report"><section><h2>Mire ment el?</h2>${basis?`<p class="note">${basis}</p>`:''}${rows.map(r=>`<div class="cost-bar"><div class="spread"><span>${safe(r.label)}</span><span>${amount(r.spent)}${before?' '+changeText(r.spent-r.before):''}</span></div><div class="bar"><i style="width:${share(r.spent)}"></i>${before?`<u style="left:${share(r.before)}"></u>`:''}</div></div>`).join('')||'<p>Ebben a hónapban nincs könyvelt kiadás.</p>'}</section>
 <div class="facts-side"><section><h2>Mi változott a legtöbbet?</h2>${changes.map(r=>`<div class="line"><span>${safe(r.label)}<small class="money">${money(r.before)} helyett ${money(r.spent)}</small></span>${changeText(r.change)}</div>`).join('')||`<p>${before?'Semmi, minden kategória ugyanannyi.':`${monthLabel(earlier)} hónapra nincs könyvelt tétel, ezért nincs mihez hasonlítani.`}</p>`}</section>
 <section><div class="spread"><h2>Előfizetések egy évben</h2>${amount(sum(active.map(s=>s.year)))}</div>${active.map(s=>`<div class="line"><span>${safe(s.label)}<small class="money">${money(s.amount)} ${s.interval===1?'havonta':'évente'}</small></span>${amount(s.year)}</div>`).join('')||'<p>Nincs aktív rendszeres fizetésed.</p>'}<p class="note">A mostani díjakkal számolva.</p></section></div></div>`
}
document.addEventListener('click',event=>{
 const to=event.target.closest('button')?.dataset.summary
 if(to===undefined||dialog.open)return
 if(to==='on'||to==='off'){summing=to==='on';summaryMonth=null;filterOpen=false}
 else summaryMonth=to
 draw()
})
;(globalThis.loadedParts??=[]).push('0.21.0')
