// "Megengedhetem magamnak?": the month in which a purchase fits, and what it moves. Nothing is
// booked or stored. The figures start from today's accounts and follow the plan from there.
const purchaseMonths=120
let purchase=null,buying=false
// One row per month from the current one. "free" is what is left at the end of the month after the
// planned costs and savings. "saved" is what goes into savings until then, on top of the pockets.
// After the last planned year its plan repeats.
function moneyAhead(){
 const values=wallet(),[year,number]=today.split('-').map(Number),pockets=sum(values.filter((v,i)=>accounts[i].type===2))
 const years=[...plans],which=planCase(),result=[]
 while(firstPlanYear+years.length<=year+purchaseMonths/12)years.push(followingPlan(years.at(-1),firstPlanYear+years.length))
 const data=forecastAll(years),actual=monthActuals(entries,year)[number-1]
 let free=sum(values.filter((v,i)=>accounts[i].type!==2))-(preferences.keep||0),level=pockets
 for(let i=0;i<purchaseMonths;i++){
  const at=number-1+i,y=year+Math.floor(at/12),m=at%12,row=data[y-firstPlanYear]?.[m],budget=years[y-firstPlanYear]
  let income=row?row.cases[which].income:0,costs=row?row.spent:targets[0]
  if(!i){
   // Only the part of this month that has not happened yet.
   income=Math.max(0,income-actual.income)
   costs=Math.max(costs-actual.spent,dayLimit(today).recurring)
  }
  const next=budget&&row?Math.max(level,budget.rows[m].reserved):level
  free+=income-costs-(next-level);level=next
  result.push({key:y+'-'+String(m+1).padStart(2,'0'),free,saved:level-pockets})
 }
 return result
}
// The purchase fits in the first month after which the plan never runs short again within a year.
function purchasePlan(price,ahead=moneyAhead()){
 const values=wallet(),lowest=i=>Math.min(...ahead.slice(i,i+12).map(r=>r.free))
 const found=ahead.findIndex((r,i)=>lowest(i)>=price),cash=sum(values.filter((v,i)=>accounts[i].type!==2))-(preferences.keep||0)
 // Money that only arrives later this month cannot be spent today.
 const now=found===0&&cash>=price,shortage=Math.max(0,price-Math.min(cash,lowest(0)))
 // Pockets fill up one after the other, the one that lacks the least first, from the planned
 // savings and the free money. The purchase comes before them, but never takes the savings.
 let missing=0
 const goals=accounts.flatMap((a,i)=>a.type===2&&!a.archived&&accountGoal(i)>values[i]?[{label:a.name,lacks:accountGoal(i)-Math.max(0,values[i])}]:[])
  .sort((a,b)=>a.lacks-b.lacks).map(goal=>{
   missing+=goal.lacks
   const need=missing,reach=cost=>ahead.findIndex(r=>r.saved+Math.max(0,r.free-cost)>=need)
   return {label:goal.label,before:reach(0),after:reach(price)}
  })
 return {found,now,shortage,goals,ahead}
}
const inMonth=key=>{
 const i=key.slice(5)-1,name=months[i]
 return key.slice(0,4)===today.slice(0,4)?name+(i<8?'ban':'ben'):key.slice(0,4)+' '+name.toLowerCase()+(i<2?'jában':i<8?'ában':'ében')
}
const plainMonth=key=>(key.slice(0,4)===today.slice(0,4)?'':key.slice(0,4)+' ')+months[key.slice(5)-1].toLowerCase()
function purchaseLine(label,plan){
 const {found,now,goals,ahead}=plan,name=i=>plainMonth(ahead[i].key)
 const stops=[{at:found,label,text:now?'már most':name(found),main:true},...goals.filter(g=>g.after>=0).map(g=>({at:g.after,label:g.label,text:g.before===g.after?name(g.after):`<span class="neg">${name(g.before)} → ${name(g.after)}</span>`}))]
  .sort((a,b)=>a.at-b.at||!!b.main-!!a.main).slice(0,5)
 // The purchase itself always stays on the line.
 if(!stops.some(s=>s.main))stops[4]={at:found,label,text:name(found),main:true}
 const all=now?stops:[{label:'Ma',text:plainMonth(today.slice(0,7))},...stops],place=i=>all.length>1?i/(all.length-1)*100:0
 return `<div class="timeline" style="--done:${place(all.findIndex(s=>s.main))}%">${all.map((s,i)=>`<div class="stop ${s.main?'main':''} ${i%2?'up':''} ${i===0?'first':i===all.length-1?'last':''}" style="left:${place(i).toFixed(2)}%"><i></i><span><b>${safe(s.label)}</b>${s.text}</span></div>`).join('')}</div>`
}
function purchaseAnswer(){
 const {label,price}=purchase,plan=purchasePlan(price),{found,now,shortage,goals,ahead}=plan,saving=ahead.at(-1).saved>0
 const title=now?'Már most belefér':found<0?'A mostani terved mellett nem fér bele':found?inMonth(ahead[found].key)+' belefér':'A hónap végére belefér'
 const later=(g)=>g.after<0?g.before<0?['10 éven belül nem telik meg','']:[plainMonth(ahead[g.before].key)+' helyett 10 éven túl','sokat csúszik','neg']:g.after===g.before?['marad '+plainMonth(ahead[g.after].key),'nem változik','pos']:[plainMonth(ahead[g.before].key)+' helyett '+plainMonth(ahead[g.after].key),g.after-g.before+' hónapot csúszik','neg']
 const row=(name,[text,result,style=''])=>`<div class="line"><span>${safe(name)}<small>${text}</small></span><em class="${style}">${result}</em></div>`
 const beyond=found>=0&&Number(ahead[found].key.slice(0,4))>=firstPlanYear+plans.length
 return `<section class="report"><h2>${title}</h2><p class="note">${now?'A tervezett kiadásaid és a félretett pénzed mellett is marad rá.':`Ha most vennéd meg, <span class="money">${money(shortage)}</span> hiányozna a következő egy év tervéhez.`}${found<0?' Nézd meg az éves tervben, hol tudnál többet szabadon hagyni.':''}${beyond?` ${firstPlanYear+plans.length-1} után az utolsó év terve ismétlődik.`:''}</p>
 ${found<0?'':purchaseLine(label,plan)}</section>
 <section class="report"><h2>Mit tol el?</h2>${goals.map(g=>row(g.label,later(g))).join('')}${saving&&found>=0?row('Terv szerinti félretevés',['minden hónapban teljesül','nem változik','pos']):''}
 ${goals.length?'<p class="note">A perselyek a kisebb hiányzó összegtől a nagyobb felé telnek, a terv szerint félretett és a szabadon maradó pénzből.</p>':'<p class="note">Ha a perselyeidnek célösszeget adsz a Vagyon és számlák oldalon, itt látod, melyik csúszik.</p>'}</section>`
}
function purchaseView(){
 return `<section><form class="purchase-form" id="purchaseForm"><label>Mit vennél?<input name="label" maxlength="60" required value="${safe(purchase?.label||'')}"></label><label>Ára (Ft)<input name="price" type="number" inputmode="numeric" min="1" max="999999999" step="1" required value="${purchase?.price||''}"></label><button class="primary">Megnézem</button></form>${purchase?'':'<p class="note">Írj be egy vásárlást, és kiderül, mikorra fér bele, és melyik célodat tolja el. Ez csak számítás, semmi sem kerül a tranzakcióid közé.</p>'}</section>${purchase?purchaseAnswer():''}`
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='purchaseForm')return
 event.preventDefault()
 const data=Object.fromEntries(new FormData(event.target)),price=Number(data.price),label=data.label.trim()
 if(!label||!Number.isSafeInteger(price)||price<1)return
 purchase={label,price}
 document.activeElement?.blur?.();draw()
})
;(globalThis.loadedParts??=[]).push('0.28.1')
