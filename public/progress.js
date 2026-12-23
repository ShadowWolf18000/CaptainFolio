// Compares the yearly plan with the ledger. Transfers move money between the owner's own
// accounts, so they are neither income nor spending here.
function monthActuals(list,year){
 const rows=months.map(()=>({count:0,income:0,spent:0,categories:{}}))
 for(const e of list){
  if(e.kind==='transfer'||!e.date.startsWith(year+'-'))continue
  const row=rows[Number(e.date.slice(5,7))-1]
  row.count++
  if(e.kind==='income')row.income+=e.amount
  else{row.spent+=e.amount;row.categories[e.category]=(row.categories[e.category]||0)+e.amount}
 }
 return rows
}
// Two year-end figures: "kept" follows the plan from now on, "pace" repeats the average monthly
// difference of the closed months. A closed month without any entry was not recorded, so it does
// not count as a month without income and spending. "which" is 0 for plan A and 1 for plan B.
function yearProgress(data,list,year,reference,which=0){
 const current=reference.slice(0,7),actuals=monthActuals(list,year)
 let gap=0,closed=0
 const rows=data.map((planned,i)=>{
  const key=year+'-'+String(i+1).padStart(2,'0'),actual=actuals[i],plan=planned.cases[which]
  const state=key<current?'closed':key===current?'current':'future'
  const difference=actual.income-actual.spent-(plan.income-planned.spent)
  const counted=state==='closed'&&actual.count>0
  if(counted){gap+=difference;closed++}
  return {key,state,counted,actual,income:plan.income,spent:planned.spent,planned:plan.free,difference,free:counted?plan.free+gap:null}
 })
 const goal=rows[11].planned,open=rows.filter(r=>r.state!=='closed').length
 return {rows,closed,gap,goal,kept:goal+gap,pace:closed?goal+gap+Math.round(gap/closed)*open:null}
}
// Which cost line of the plan a spending category belongs to. Until the owner decides, a category
// belongs to the line with the same name. null means that it has none.
function costLine(plan,category){
 const stored=plan.links?.[category]
 if(stored!==undefined)return stored
 const plain=name=>name.trim().toLocaleLowerCase('hu-HU'),line=plan.costs.findIndex(name=>plain(name)===plain(categories[category]))
 return line<0?null:line
}
// Spending of one month by cost line. "rest" lists the categories that belong to no line.
function costLines(plan,index,actual){
 const lines=plan.costs.map((label,i)=>({label,planned:plan.rows[index].costs[i],spent:0})),rest=[]
 for(const [category,spent] of Object.entries(actual.categories)){
  const line=costLine(plan,category)
  if(line===null)rest.push({label:categories[category],spent});else lines[line].spent+=spent
 }
 return {lines:lines.filter(l=>l.planned||l.spent),rest:rest.sort((a,b)=>b.spent-a.spent)}
}
// The month on the dial, as "2027-08". null follows the calendar.
let factMonth=null
const planCase=()=>recall('cf.case')==='1'?1:0
const monthLabel=key=>months[key.slice(5)-1]+(key.slice(0,4)===today.slice(0,4)?'':' '+key.slice(0,4))
function spendingDial(key,spent,limit){
 const left=limit-spent,over=left<0,text=money(Math.abs(left)),share=limit?Math.round(spent/limit*100)+'% elköltve':'Nincs tervezett kiadás'
 return `<div class="stage fact-dial" role="img" aria-label="${monthLabel(key)}: ${document.body.classList.contains?.('mask')?'rejtett összeg':(over?'túllépve ':'maradt ')+text+', '+share}">${dialCanvas('gauge',[{fill:limit?Math.min(1,spent/limit):spent?1:0}],'fact')}
 <div class="face" style="${seatStyle('gauge',0)}">${plainArc(limit?Math.min(1,spent/limit):spent?1:0)}<div class="face-text"><span>${over?'Túllépve':key===month?'Még elkölthető':'Megmaradt'}</span><strong class="money ${over?'neg':''}" style="--digits:${text.length}">${text}</strong><span>${share}</span></div></div></div>`
}
function costBar({label,planned,spent},mark){
 const over=spent>planned
 return `<div class="cost-bar"><div class="spread"><span>${safe(label)}</span><span>${amount(spent,over?'neg':'')} <small class="money">/ ${money(planned)}</small></span></div>
 <div class="bar"><i style="width:${(planned?Math.min(1,spent/planned)*100:100).toFixed(1)}%"></i>${mark===null?'':`<u style="left:${(mark*100).toFixed(1)}%"></u>`}</div></div>`
}
function yearEndPanel(progress,year,which,choosable){
 const {goal,kept,pace,gap,closed,rows}=progress,open=rows.some(r=>r.state!=='closed'),missing=rows.filter(r=>r.state==='closed'&&!r.counted).length
 const box=(label,value,style='')=>`<div><small>${label}</small><span class="value money ${style}">${money(value)}</span></div>`
 return `<section><div class="spread"><h2>${open?'Év végén szabadon marad':year+' végén szabadon'}</h2>${choosable?`<div class="tab" role="group" aria-label="Melyik tervhez mérve?">${['A','B'].map((name,i)=>`<button type="button" data-fact-case="${i}" aria-pressed="${which===i}" class="${which===i?'active':''}">${name} terv</button>`).join('')}</div>`:''}</div>
 <div class="year-end">${box('Terv szerint',goal)}${closed?box(open?'Ha így folytatod':'Így alakult',pace,pace<goal?'neg':'pos'):''}</div>
 <p class="note">${closed?gap?`Az eddig lezárt hónapokban <span class="money">${money(Math.abs(gap))}</span>-tal ${gap<0?'kevesebb':'több'} pénzed maradt a tervezettnél.${open?` Ha innentől tartod a tervet, <span class="money">${money(kept)}</span> marad.`:''}`:'Eddig pontosan a terv szerint haladsz.':open?'A saját tempód szerinti becslés az első lezárt hónap után jelenik meg.':'Ebben az évben nincs könyvelt hónap.'}${missing&&closed?` ${missing} hónapban nincs könyvelt tétel, ezek kimaradnak a számításból.`:''}</p></section>`
}
function factsView(){
 const key=factMonth&&factMonth<month?factMonth:month,year=Number(key.slice(0,4)),index=key.slice(5)-1,at=year-firstPlanYear
 const budget=plans[at],actual=monthActuals(entries,year)[index],days=daysInMonth(year,index),day=Number(today.slice(8))
 const current=key===month,limit=budget?sum(budget.rows[index].costs):targets[0]
 const rest=days-day,when=current?rest?` A hónapból még ${rest} nap van hátra.`:' Ma van a hónap utolsó napja.':''
 const dial=`<section class="fact-month"><h2>${monthLabel(key)}</h2>${spendingDial(key,actual.spent,limit)}
 <p class="note"><span class="money">${money(actual.spent)}</span> kiadás, a ${budget?'terv':'havi keret'} <span class="money">${money(limit)}</span>.${when}</p>${current?'':'<button type="button" data-fact-month="">Vissza a mostani hónaphoz</button>'}</section>`
 const plainList=items=>items.map(item=>`<div class="line"><span>${safe(item.label)}</span>${amount(item.spent)}</div>`).join('')
 if(!budget){
  const items=Object.entries(actual.categories).map(([i,spent])=>({label:categories[i],spent})).sort((a,b)=>b.spent-a.spent)
  return `<div class="facts">${dial}<div class="facts-side"><section><h2>Év végi előrejelzés</h2><p>${year<firstPlanYear?`Az éves terved ${firstPlanYear} januárjában indul. Addig a havi költési kereted szerepel az órán, utána a terved.`:`${year} még nincs megtervezve, ezért a havi költési kereted szerepel az órán.`}</p><div class="tools"><button type="button" data-plan="year">Éves terv megnyitása</button></div></section>
  <section><h2>Mire ment el?</h2>${plainList(items)||'<p>Ebben a hónapban még nincs könyvelt kiadás.</p>'}</section></div></div>`
 }
 const data=forecastAll(plans)[at],choosable=data.some(r=>r.delta),which=choosable?planCase():0
 const progress=yearProgress(data,entries,year,today,which),{lines,rest:loose}=costLines(budget,index,actual)
 const past=progress.rows.filter(r=>r.state!=='future').reverse()
 const difference=r=>{
  const n=r.actual.spent-r.spent
  return !r.actual.count?'<small>nincs könyvelés</small>':r.state==='current'?`<small>folyamatban</small>`:amount(Math.abs(n),n>0?'neg':'pos')+`<small>${n>0?'a terv felett':n?'a terv alatt':'terv szerint'}</small>`
 }
 return `<div class="facts">${dial}<div class="facts-side">${yearEndPanel(progress,year,which,choosable)}
 <section><div class="spread"><h2>Mire ment el?</h2><button class="link" type="button" data-fact-links>Kategóriák párosítása</button></div>
 ${lines.map(line=>costBar(line,current?day/days:null)).join('')||'<p>Erre a hónapra nincs tervezett kiadás.</p>'}
 ${loose.length?`<h3 class="loose">A tervben nincs párja</h3>${plainList(loose)}`:''}</section></div></div>
 <section class="report fact-months"><h2>Hónapról hónapra</h2><p class="note">A tényleges kiadás a tervhez képest. Válassz egy hónapot, és megjelenik az órán.</p>
 ${past.map(r=>`<button type="button" data-fact-month="${r.key}" aria-pressed="${r.key===key}"><b>${months[r.key.slice(5)-1]}</b><span><span class="money">${money(r.actual.spent)}</span><small class="money">terv: ${money(r.spent)}</small></span><span>${difference(r)}</span></button>`).join('')}
 ${year>firstPlanYear?`<button type="button" class="link" data-fact-month="${year-1}-12">${year-1} hónapjai</button>`:''}</section>`
}
// Pairs every category with a cost line of the shown year.
function linkEditor(){
 const budget=plans[(factMonth||month).slice(0,4)-firstPlanYear],used=new Set(entries.filter(e=>e.kind==='expense').map(e=>e.category))
 if(!budget)return
 const items=['Nincs párja',...budget.costs],order=categories.map((_,i)=>i).sort((a,b)=>used.has(b)-used.has(a)||a-b)
 editor('Kategóriák párosítása','<small>A tranzakcióid kategóriáit itt kötheted a terv kiadási soraihoz. Egy sorhoz több kategória is tartozhat.</small>'+order.map(i=>choice('link'+i,safe(categories[i]),items,(costLine(budget,i)??-1)+1)).join(''),data=>{
  budget.links=categories.map((_,i)=>Number(data['link'+i])-1).map(line=>line<0?null:line)
 })
}
document.addEventListener('click',event=>{
 const d=event.target.closest('button')?.dataset
 if(!d||dialog.open)return
 if(d.factLinks!==undefined)return linkEditor()
 if(d.factCase!==undefined)remember('cf.case',d.factCase==='1'?'1':null)
 else if(d.factMonth!==undefined){factMonth=d.factMonth||null;pageScroller().scrollTo(0,0)}
 else return
 draw()
})
if(typeof module!=='undefined')module.exports={monthActuals,yearProgress}
;(globalThis.loadedParts??=[]).push('0.24.0')
