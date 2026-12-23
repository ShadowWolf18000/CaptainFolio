// "plans" holds one plan for each year from 2027. "plan" is always the open one, plans[planIndex].
let plans=[samplePlan],planIndex=0,plan=plans[0],annual=true,selectedMonth=0
const planYear=()=>firstPlanYear+planIndex
const planForecast=()=>forecastAll(plans)[planIndex]
function openPlan(index){
 planIndex=Math.max(0,Math.min(plans.length-1,index));plan=plans[planIndex]
}
// Opens the year of today if it has a plan, otherwise the nearest one.
function setPlans(list){
 plans=list;openPlan(Number(today.slice(0,4))-firstPlanYear)
}
function yearSwitch(){
 const year=planYear(),last=planIndex===plans.length-1
 return `<div class="year-step" role="group" aria-label="Év"><button type="button" data-plan="previous" aria-label="Előző év" title="Előző év" ${planIndex?'':'disabled'}>‹</button><b>${year}</b>${last?`<button type="button" data-plan="add" aria-label="${year+1} megtervezése" title="${year+1} megtervezése" ${plans.length<maxPlans?'':'disabled'}>+</button>`:'<button type="button" data-plan="next" aria-label="Következő év" title="Következő év">›</button>'}</div>`
}
const planTabs=()=>`<div class="tools plan-bar"><div class="tab"><button class="${annual?'active':''}" data-plan="year">Éves terv</button><button class="${annual||buying?'':'active'}" data-plan="current">Terv és valóság</button><button class="${!annual&&buying?'active':''}" data-plan="buy">Belefér?</button></div>${annual?`<details class="menu"><summary aria-label="További műveletek" title="További műveletek">${uiIcon('more')}</summary><div>${featureButton('pdf','Nyomtatás / PDF')}${featureButton('excel','Excel')}<button data-plan="save">Terv exportálása</button><button data-plan="load">Terv importálása</button>${planIndex&&planIndex===plans.length-1?`<button class="danger" data-plan="remove">${planYear()} tervének törlése</button>`:''}</div></details>`:''}</div>`
const hours=m=>Math.floor(m/60)+' ó '+String(m%60).padStart(2,'0')+' p'
const signed=n=>amount(n,n<0?'neg':'pos')
let planLines=[]
function trend(data){
 const values=data.flatMap(r=>r.cases.map(c=>c.free))
 const low=Math.min(0,...values),high=Math.max(0,...values)
 const y=v=>195-170*(v-low)/(high-low||1)
 const x=i=>90+60*i
 planLines=[0,1].map(j=>data.map((r,i)=>[x(i),y(r.cases[j].free)]))
 const ticks=[high,0,low].filter((v,i,a)=>a.indexOf(v)===i && (!v||Math.abs(y(v)-y(0))>18))
 return `<div class="scroll" data-chart="plan"><svg class="trend" viewBox="0 0 790 235" role="img" aria-label="Szabad egyenleg havonta, ezer forintban">
 ${ticks.map(v=>`<path d="M80 ${y(v)}h690" stroke="currentColor" opacity=".25" stroke-dasharray="4 6"/><text x="70" y="${y(v)+4}" text-anchor="end">${Math.round(v/1000)}</text>`).join('')}
 <rect x="${x(selectedMonth)-21}" y="7" width="42" height="202" fill="currentColor" opacity=".07" rx="12"/>
 ${['currentColor','var(--hero-line)'].map((color,j)=>`<polyline points="${data.map((r,i)=>x(i)+','+y(r.cases[j].free)).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-dasharray="${j?'7 4':'none'}"/>
 ${data.map((r,i)=>`<circle data-dot="${i}" cx="${x(i)}" cy="${y(r.cases[j].free)}" r="${i===selectedMonth?6:3}" fill="${color}"/>`).join('')}`).join('')}
 <path class="chart-part"/>
 ${months.map((m,i)=>`<text x="${x(i)}" y="228" text-anchor="middle">${m.slice(0,3)}</text><rect class="month-hit" data-month="${i}" x="${x(i)-30}" y="0" width="60" height="235" rx="12"/>`).join('')}</svg></div>`
}
// The numbers of the plan. They are refreshed while the owner types, the fields are left alone.
function planParts(){
 const data=planForecast(),end=data[11],start=planStart(plan,forecastAll(plans)[planIndex-1]),active=data[selectedMonth],row=plan.rows[selectedMonth]
 const metric=(label,v)=>`<div><small>${label}</small><span class="value money">${money(v)}</span></div>`
 const pair=(label,items,style='')=>`<tr class="${style}"><th scope="row">${label}</th>${items.map(v=>'<td>'+v+'</td>').join('')}</tr>`
 const compare=(label,fn,style)=>pair(label,[0,1].map(fn),style)
 const head='<thead><tr><th><span class="sr-only">Tétel</span></th><th>A terv</th><th>B terv</th></tr></thead>'
 const totals=(key,j)=>sum(data.map(r=>r.cases[j][key]))
 const yearly=(name,key)=>compare(name,j=>amount(totals(key,j)))
 const before=j=>selectedMonth?data[selectedMonth-1].cases[j].balance:start.balances[j]
 const largest=Math.max(1,...data.map(r=>Math.abs(r.cases[0].free)),...data.map(r=>Math.abs(r.cases[1].free)))
 const short=[0,1].map(j=>active.cases[j].free<0)
 const report=annualTable()
 return {
  planTotals:metric('A terv',end.cases[0].free)+metric('B terv',end.cases[1].free)+metric('Különbség · B − A',end.delta),
  planChart:trend(data),
  planMonths:data.map((r,i)=>`<button type="button" data-plan="${i}" aria-pressed="${selectedMonth===i}" class="month ${selectedMonth===i?'active':''} ${Math.min(r.cases[0].free,r.cases[1].free)<0?'short':''}" title="${months[i]}"><b>${months[i].slice(0,3)}</b><span class="money">${Math.round(r.cases[0].free/1000)} ezer</span><i style="--share:${(Math.abs(r.cases[0].free)/largest*100).toFixed(1)}%"></i></button>`).join(''),
  planOutcome:`<table>${head}<tbody>${compare(selectedMonth?'Az előző hónapból marad':'Nyitóegyenleg',j=>signed(before(j)))}
  ${compare('+ Érkező fizetés',j=>amount(active.cases[j].salary))}${row.extra?compare('+ Egyéb bevétel',()=>amount(row.extra)):''}${compare('− Kiadások',()=>amount(active.spent))}
  ${compare('Hó végén a számlán',j=>signed(active.cases[j].balance),'subtotal')}${compare('− Félretéve',()=>amount(row.reserved))}${compare('Szabadon elkölthető',j=>signed(active.cases[j].free),'total')}</tbody></table>
  ${short.some(Boolean)?`<p class="plan-warning">${short.every(Boolean)?'Ebben a hónapban':'Ebben a hónapban '+(short[0]?'az A':'a B')+' tervnél'} nem marad elég pénz a tervezett félretevéshez.</p>`:''}
  <p class="note">Az ebben a hónapban ledolgozott ${amount(active.cases[0].earned)} (A) és ${amount(active.cases[1].earned)} (B) ${selectedMonth<11?months[selectedMonth+1].toLowerCase()+(selectedMonth<7?'ban':'ben'):planYear()+1+' januárjában'} érkezik meg.</p>`,
  planSpent:amount(active.spent),
  planTable:`<table><thead><tr><th>Hónap</th><th>Szabad · A</th><th>Szabad · B</th><th>B − A</th></tr></thead><tbody>${data.map((r,i)=>pair(months[i],[signed(r.cases[0].free),signed(r.cases[1].free),amount(r.delta)],selectedMonth===i?'chosen':'')).join('')}</tbody></table>`,
  planYear:`<table>${head}<tbody>
  ${compare('Fizetett munkaidő',j=>hours(totals('minutes',j)))}
  ${yearly('Megkeresett bér','earned')}${yearly('Beérkezett fizetés','salary')}${yearly('Teljes bevétel','income')}
  ${compare('Kiadás',()=>amount(sum(data.map(r=>r.spent))))}
  ${compare('Decemberi záróegyenleg',j=>signed(end.cases[j].balance))}
  ${compare('Hónapok, amikor kevés a pénz',j=>data.flatMap((r,i)=>r.cases[j].free<0?[months[i]]:[]).join(', ')||'Nincs')}
  ${compare(planYear()+1+' januárjában érkezik',j=>amount(end.cases[j].earned))}</tbody></table>`,
  planFacts:`<table><thead><tr><th>Hónap</th><th>Terv · A</th><th>Terv · B</th><th>Tény</th></tr></thead><tbody>${report.slice(1).map((r,i)=>pair(months[i],[r[9],r[10],r[11]].map(n=>n===''?'—':signed(n)))).join('')}</tbody></table>`
 }
}
function annualView(){
 const parts=planParts(),row=plan.rows[selectedMonth],days=daysInMonth(planYear(),selectedMonth)
 const field=(name,label,value,unit,max=999999999)=>`<label class="plan-field"><span>${safe(label)}</span><input type="number" inputmode="numeric" min="0" max="${max}" step="1" name="${name}" value="${value}"><small>${unit}</small></label>`
 const work=(i,label)=>`<div class="plan-field"><span>${label}</span><input type="number" inputmode="numeric" min="0" max="${days*24}" name="h${i}" value="${Math.floor(row.minutes[i]/60)}" aria-label="${label}, egész óra"><small>óra</small><input type="number" inputmode="numeric" min="0" max="59" name="m${i}" value="${row.minutes[i]%60}" aria-label="${label}, perc"><small>perc</small></div>`
 const more=(title,hint,id)=>`<details class="plan-more"><summary>${title}</summary><small>${hint}</small><div class="scroll" id="${id}">${parts[id]}</div></details>`
 return `<section class="hero annual"><div class="spread"><h2>Szabad egyenleg év végén</h2><div class="plan-year">${yearSwitch()}<button data-plan="start">Kezdő adatok</button></div></div>
 <div class="metrics" id="planTotals">${parts.planTotals}</div>
 <div id="planChart">${parts.planChart}</div><small><span>━━ A terv</span>　<span>┅┅ B terv</span>　·　ezer Ft, a félretett pénz nélkül</small></section>
 <p class="note plan-hint">Az A és a B terv két munkaidő-változat, minden más közös bennük. Válassz egy hónapot, és írd át a számait: az eredmény azonnal változik.</p>
 <div class="months" id="planMonths" role="group" aria-label="Hónap">${parts.planMonths}</div>
 <div class="grid plan-grid" id="detail"><section id="planForm"><div class="spread"><h2>${months[selectedMonth]}</h2>${iconButton('sheets','Másolás a következő hónapokra','data-plan="copy"'+(selectedMonth<11?'':' disabled'))}</div>
 <h3>Munka és bevétel</h3>${work(0,'Munkaidő az A tervben')}${work(1,'Munkaidő a B tervben')}${field('rate','Nettó órabér',row.rate,'Ft')}${field('extra','Egyéb bevétel',row.extra,'Ft')}
 ${featureButton('shifts','Munkaidő számolása műszakokból')}
 <h3>Kiadások <span id="planSpent">${parts.planSpent}</span></h3>${row.costs.map((v,i)=>field('cost'+i,plan.costs[i],v,'Ft')).join('')}
 ${featureButton('cost','+ Új kiadási sor')}
 <h3>Félretett pénz</h3>${field('reserved','Összesen félretéve hó végén',row.reserved,'Ft')}<p role="alert" id="planError"></p></section>
 <section class="plan-outcome"><h2>Így alakul a hónapod</h2><div class="scroll" id="planOutcome">${parts.planOutcome}</div></section></div>
 ${more('Minden hónap egy táblázatban','Mennyi marad szabadon hó végén.','planTable')}${more('Éves összesítés','A fizetés egy hónappal követi a munkát.','planYear')}${more('Terv és tény','A könyvelt havi pénzmozgás a tervhez képest. A gondolatjel könyvelés nélküli hónapot jelöl.','planFacts')}`
}
// Reads one field of the month form. Returns an error text and changes nothing if it is not usable.
function setPlanField(name,text){
 const row=plan.rows[selectedMonth],value=Number(text)
 if(text===''||!Number.isSafeInteger(value)||value<0||value>999999999)return 'Pozitív egész számot vagy nullát adj meg.'
 const work=/^([hm])([01])$/.exec(name)
 if(work){
  const index=+work[2],old=row.minutes[index]
  if(work[1]==='m'&&value>59)return 'A perc legfeljebb 59 lehet.'
  const minutes=work[1]==='h'?value*60+old%60:Math.floor(old/60)*60+value
  if(minutes>daysInMonth(planYear(),selectedMonth)*1440)return 'A munkaidő meghaladja a hónap hosszát.'
  row.minutes=row.minutes.map((m,i)=>i===index?minutes:m)
 }else if(name.startsWith('cost'))row.costs=row.costs.map((v,i)=>i===+name.slice(4)?value:v)
 else row[name]=value
 return ''
}
function planValue(name){
 const row=plan.rows[selectedMonth]
 if(name[0]==='h')return Math.floor(row.minutes[name[1]]/60)
 if(/^m\d/.test(name))return row.minutes[name[1]]%60
 return name.startsWith('cost')?row.costs[name.slice(4)]:row[name]
}
function bindPlan(){
 for(const input of document.querySelectorAll('#planForm input')){
  input.oninput=()=>{
   const error=setPlanField(input.name,input.value)
   $('#planError').textContent=error
   input.setAttribute('aria-invalid',String(!!error))
   if(!error)for(const [id,html] of Object.entries(planParts()))$('#'+id).innerHTML=html
  }
  // Leaving a field restores the last usable value and saves the plan.
  input.onchange=()=>{
   input.value=planValue(input.name)
   input.setAttribute('aria-invalid','false');$('#planError').textContent=''
   if(typeof sync==='function')sync()
  }
 }
}
document.addEventListener('click',event=>{
 const month=event.target.closest('[data-month]')?.dataset.month
 if(month!==undefined&&!dialog.open)planAction(month)
})
function planAction(action){
 if(action==="save")return exportPlan()
 if(action==="load")return importPlan()
 if(['year','current','buy'].includes(action)){annual=action==='year';buying=action==='buy';factMonth=null;draw();return}
 if(!isNaN(Number(action))){
  selectedMonth=Number(action);draw()
  document.querySelector('#view .months [data-plan="'+action+'"]')?.focus?.({preventScroll:true})
  return
 }
 if(action==='copy'){
  const rest=months.slice(selectedMonth+1),row=plan.rows[selectedMonth]
  if(!rest.length||!confirm(`${/^[ÁAO]/.test(months[selectedMonth])?'Az':'A'} ${months[selectedMonth].toLowerCase()}i órabér, munkaidő, egyéb bevétel és kiadások átkerülnek ${rest.length} későbbi hónapra, és felülírják az ott lévőket. A félretett összegek maradnak. Folytatod?`))return
  for(let i=selectedMonth+1;i<12;i++){
   const limit=daysInMonth(planYear(),i)*1440
   Object.assign(plan.rows[i],{rate:row.rate,extra:row.extra,costs:[...row.costs],minutes:row.minutes.map(m=>Math.min(m,limit))})
  }
  draw();return
 }
 if(action==='previous'||action==='next'){
  openPlan(planIndex+(action==='next'?1:-1));draw()
  $('[data-plan="'+action+'"]')?.focus?.({preventScroll:true})
  return
 }
 if(action==='add'){
  if(plans.length>=maxPlans)return
  plans.push(followingPlan(plans.at(-1),firstPlanYear+plans.length))
  openPlan(plans.length-1);selectedMonth=0;draw();return
 }
 if(action==='remove'){
  if(!planIndex||planIndex!==plans.length-1||!confirm(`Törlöd ${planYear()} tervét? A korábbi évek terve megmarad.`))return
  plans.pop();openPlan(plans.length-1);draw();return
 }
 if(action==='start'){
  const start=planStart(plan,forecastAll(plans)[planIndex-1])
  const source=planIndex?choice('source','Honnan induljon az év?',['Az előző év végéről','Saját összegekkel'],plan.opening===null?0:1)+'<small>Az előző év végéről indulva az A és a B terv is a saját decemberi egyenlegével és fizetésével folytatódik. Az alábbi összegek csak saját kezdésnél számítanak.</small>':''
  editor('Évkezdés',source+numberField('opening','Nyitóegyenleg',Math.max(0,start.balances[0]),0)+numberField('first','Januári fizetés',start.pay[0],0),data=>{
   const own=data.source!=='0'
   plan.opening=own?+data.opening:null;plan.first=own?+data.first:null
  })
 }
}
function exportPlan(){
 if(document.body.classList.contains('mask'))return alert('Mentéshez kapcsold ki az összegek elrejtését. A fájl olvasható formában tartalmazza az éves tervet.')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,...plan})],{type:'application/json'}))
 link.download='CaptainFolio-'+planYear()+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function importPlan(){
 const input=document.createElement('input')
 input.type='file'
 input.accept='.json'
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  try{
   if(file.size>100000)throw Error('File too large')
   const next=parsePlan(await file.text(),planYear())
   if(confirm('Lecseréled a megnyitott év tervét a fájl tartalmára? A nem mentett módosítások elvesznek.')){
    plans[planIndex]=next;openPlan(planIndex);selectedMonth=0;draw()
   }
  }catch{alert('Nem sikerült betölteni '+planYear()+' tervét. Ellenőrizd a fájlt.')}
 }
 input.click()
}
;(globalThis.loadedParts??=[]).push('0.25.3')
