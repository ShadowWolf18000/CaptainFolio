// "Mennyit költhetek ma?": the free money of a day, less what the month still has to pay and set
// aside, shared among the days that are left. Pockets do not count as free money.
const sameName=(a,b)=>a.trim().toLocaleLowerCase('hu-HU')===b.trim().toLocaleLowerCase('hu-HU')
const planOf=day=>plans[day.slice(0,4)-firstPlanYear]
// Everyday spending. Approved recurring payments and the fixed lines of the plan are paid from
// money that was put aside for them, so they do not use up the allowance of their day.
function everyday(e){
 if(e.kind!=='expense'||e.rule!==undefined)return false
 const budget=planOf(e.date),line=budget?costLine(budget,e.category):null
 return line===null||!budget.fixed?.includes(line)
}
function dayLimit(day){
 const [year,number,date]=day.split('-').map(Number),days=daysInMonth(year,number-1),key=day.slice(0,7),last=key+'-'+days,budget=planOf(day)
 // The state of the accounts on that day, before its everyday spending.
 const known=entries.filter(e=>e.date<day||e.date===day&&!everyday(e)),values=balances(accounts,known)
 const free=sum(values.filter((v,i)=>accounts[i].type!==2)),pockets=sum(values.filter((v,i)=>accounts[i].type===2))
 const recurring=sum(queue.filter(e=>!e.status&&e.date<=last||e.status===1&&e.date>day&&e.date<=last).map(e=>e.amount))+
  sum(schedules.filter(s=>!s.paused).flatMap(s=>occurrences(s,last).slice(0,-1).filter(d=>d>today&&d>day&&(!s.end||d<=s.end)).map(()=>s.amount)))
 // A fixed line that is also a recurring payment is counted only once.
 const fixed=budget?sum((budget.fixed||[]).filter(i=>!schedules.some(s=>!s.paused&&sameName(s.label,budget.costs[i]))).map(i=>{
  const paid=sum(known.filter(e=>e.kind==='expense'&&e.date.startsWith(key)&&costLine(budget,e.category)===i).map(e=>e.amount))
  return Math.max(0,budget.rows[number-1].costs[i]-paid)
 })):0
 const saving=budget?Math.max(0,budget.rows[number-1].reserved-pockets):0,keep=preferences.keep||0
 const rest=free-recurring-fixed-saving-keep,left=days-date+1
 const spent=sum(entries.filter(e=>e.date===day&&everyday(e)).map(e=>e.amount))
 return {free,recurring,fixed,saving,keep,rest,left,spent,limit:Math.max(0,Math.floor(rest/left/100)*100)}
}
function weekDays(){
 const [year,number,date]=today.split('-').map(Number),back=(new Date(year,number-1,date).getDay()+6)%7
 return ['H','K','Sze','Cs','P','Szo','V'].map((name,i)=>({name,day:localDate(new Date(year,number-1,date-back+i))}))
}
function dailyPanel(){
 const now=dayLimit(today),left=now.limit-now.spent,over=left<0,hidden=document.body.classList.contains?.('mask')
 const bars=weekDays().map(({name,day})=>{
  if(day>today)return `<i class="later"><u></u>${name}</i>`
  const {limit,spent}=dayLimit(day),share=limit?Math.min(1,spent/limit):spent?1:0
  const text=hidden?name:`${shortDate(day)} ${money(spent)} kiadás, a keret ${money(limit)}`
  return `<i class="${day===today?'now':''} ${spent>limit?'over':''}" role="img" aria-label="${text}" title="${text}"><u style="--h:${(share*100).toFixed(0)}%"></u>${name}</i>`
 }).join('')
 return `<section class="daily"><div><small>${over?now.limit?'A mai keretet túllépted':'Mára nem marad elkölthető pénz':'Ma még elkölthetsz'}</small><strong class="money ${over?'neg':''}">${money(over&&now.limit?-left:Math.max(0,left))}</strong>
 <small>a mai <span class="money">${money(now.limit)}</span> keretből · <button type="button" class="link" data-daily>Miből jön ki?</button></small></div><div class="week">${bars}</div></section>`
}
function dailyEditor(){
 const now=dayLimit(today),budget=planOf(today)
 const line=(label,n,style='')=>`<div class="line"><span>${label}</span>${amount(n,style)}</div>`
 const fixed=budget?`<fieldset class="fixed-lines"><legend>Fix kiadások a tervedből</legend><small>Jelöld be, amit havonta egyszer fizetsz, például a lakbért. Amíg nincs kifizetve, le lesz vonva, és nem terheli az adott nap keretét.</small>${budget.costs.map((name,i)=>`<label><input type="checkbox" name="fixed${i}" ${budget.fixed?.includes(i)?'checked':''}><span>${safe(name)}</span></label>`).join('')}</fieldset>`:`<small>Az éves terved ${firstPlanYear} januárjában indul. Addig csak a Rendszeres fizetések között felvett tételek vonódnak le, a terv kiadásai nem.</small>`
 editor('Mennyit költhetek ma?',line('Szabad pénz a számláidon',now.free)+line('Hátralévő rendszeres fizetések',0-now.recurring)+(budget?line('Hátralévő fix kiadások',0-now.fixed)+line('A terv szerint még félreteendő',0-now.saving):'')+(now.keep?line('Marad a számlán',0-now.keep):'')+line('Elosztható '+now.left+' napra',now.rest,now.rest<0?'neg':'')+
 '<p class="note">A mai nap is beleszámít, a mai költéseid még nincsenek levonva. A később érkező fizetés csak akkor számít, ha már könyvelted.</p>'+
 numberField('keep','Ennyi mindig maradjon a számlán',now.keep,0)+fixed,data=>{
  if(+data.keep)preferences.keep=+data.keep;else delete preferences.keep
  if(!budget)return
  const lines=budget.costs.flatMap((_,i)=>data['fixed'+i]?[i]:[])
  if(lines.length)budget.fixed=lines;else delete budget.fixed
 })
 // The breakdown comes first, so a phone must not cover it with the keyboard.
 document.activeElement?.blur?.()
}
document.addEventListener('click',event=>{
 if(event.target.closest('button')?.dataset.daily!==undefined&&!dialog.open)dailyEditor()
})
;(globalThis.loadedParts??=[]).push('0.25.3')
