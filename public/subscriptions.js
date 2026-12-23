const queue=[]
function occurrences(rule,cutoff){
 const [year,month,day]=rule.start.split('-').map(Number)
 const series=[]
 for(let offset=month-1;;offset+=rule.interval){
  const last=new Date(year,offset+1,0).getDate()
  const date=localDate(new Date(year,offset,Math.min(last,day)))
  series.push(date)
  if(date>cutoff)return series
 }
}
function refreshQueue(){
 schedules.forEach((s,id)=>{
  if(s.paused)return
  const dates=occurrences(s,today)
  dates.pop()
  const seen=new Set(queue.filter(e=>e.rule===id).map(e=>e.date))
  for(const date of dates)if((!s.end||date<=s.end)&&!seen.has(date)){
   const {amount,label,account,category}=s
   queue.push({amount,label,account,category,date,rule:id,kind:'expense',status:0})
  }
 })
}
function logo(label){
 const mark=label.toLowerCase()
 if(mark.includes('spotify'))return '<svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#1ed760"/><path d="M7 13Q18 9 29 15M9 18Q18 15 27 20M11 23Q18 21 25 25" stroke="#131d18" fill="none" stroke-width="2.6" stroke-linecap="round"/></svg>'
 if(mark.includes('youtube'))return '<svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><rect x="1" y="6" width="34" height="24" rx="7" fill="#f03"/><path d="M15 12L25 18L15 24Z" fill="white"/></svg>'
 if(mark.includes('google'))return '<svg width="35" height="35" viewBox="0 0 36 36" fill="none" stroke-width="6" aria-hidden="true"><path d="M8 16A10 10 0 0 1 21 8" stroke="#ea4335"/><path d="M21 8Q28 10 28 16C36 20 32 29 26 29H18" stroke="#4285f4"/><path d="M18 29H11L7 28" stroke="#34a853"/><path d="M7 28A7 7 0 1 1 16 17" stroke="#fbbc04"/></svg>'
 return badge(3)
}
const rowButton=(action,id,name,title,label)=>`<button class="act-${name}" data-${action}="${id}" title="${title}" aria-label="${title}: ${safe(label)}">${uiIcon(name)}</button>`
function due(){
 const pending=queue.map((e,i)=>({...e,i})).filter(e=>!e.status).sort((a,b)=>a.date.localeCompare(b.date))
 const title=`<h2>Jóváhagyásra váró tételek (${pending.length})</h2>`
 const panel=`<section>${page===0?title:`<div class="spread">${title}${amount(sum(pending.map(e=>e.amount)))}</div>`}<div class="due-list">
 ${pending.slice(0,page===0?4:pending.length).map(e=>`<div class="line">${logo(e.label)}<span>${safe(e.label)}<small>${e.date} · ${safe(accounts[e.account].name)}</small></span>${amount(e.amount)}
 ${page===3?`<span class="row-actions steady">${rowButton('accept',e.i,'check','Jóváhagyás',e.label)}${rowButton('adjust',e.i,'edit','Módosítás',e.label)}${rowButton('skip',e.i,'close','Kihagyás',e.label)}</span>`:''}</div>`).join('')||'<p>Minden tételt feldolgoztál.</p>'}</div></section>`
 return page===0?leading(panel,3,'Jóváhagyások megnyitása'):panel
}
function calendarLink(label,date){
 const end=new Date(date+'T12:00:00')
 end.setDate(end.getDate()+1)
 const dates=[date,localDate(end)].join('/').replaceAll('-','')
 return `<a href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=${encodeURIComponent(label)}&amp;dates=${dates}" target="_blank" rel="noopener noreferrer">Google Naptár ↗</a>`
}
function subscriptions(){
 const active=schedules.filter(s=>!s.paused&&s.start<=today&&(!s.end||s.end>=today))
 const annual=sum(active.map(s=>s.amount*12/s.interval))
 return `<section class="hero"><div class="spread"><h2>Előfizetések</h2><button class="primary" data-sub="-1">+ Új előfizetés</button></div>
 <div class="metrics"><div><small>Aktív</small><span class="value">${active.length} db</span></div><div><small>Havi átlag</small><span class="value money">${money(Math.round(annual/12))}</span></div><div><small>Éves díj mai árakon</small><span class="value money">${money(annual)}</span></div></div></section>
 <div class="stack report">${due()}<section><h2>Rendszeres fizetések</h2>
 ${schedules.map((s,i)=>{
  const next=occurrences(s,today).at(-1)
  return `<div class="line">${logo(s.label)}<span>${safe(s.label)}<small>${safe(accounts[s.account].name)} · ${s.interval===1?'Havonta':'Évente'}</small>
  <small>${s.paused?'Szünetel':s.end&&next>s.end?'Nincs további terhelés':'Következő · '+next+' · '+calendarLink(s.label,next)}</small></span>${amount(s.amount)}
  <span class="row-actions steady">${rowButton('sub',i,'edit','Szerkesztés',s.label)}${rowButton('pause',i,s.paused?'play':'pause',s.paused?'Folytatás':'Szüneteltetés',s.label)}</span></div>`
 }).join('')}
 <p class="note">Csak a jóváhagyott díj kerül a tranzakciók közé. Szüneteltetéskor a már esedékes tételek megmaradnak. A folytatás napjától új számlázási ciklus indul.</p></section>
 <section><h2>Feldolgozott tételek</h2>${queue.filter(e=>e.status).slice().reverse().map(e=>`<div class="line"><span>${safe(e.label)}<small>${e.date} · ${e.status===1?'Jóváhagyva':'Kihagyva'}</small></span>${amount(e.amount)}</div>`).join('')||'<p>Még nincs feldolgozott tétel.</p>'}</section></div>`
}
function subscriptionAction(d){
 if(d.pause!==undefined){
  const rule=schedules[+d.pause]
  if(rule.paused&&rule.start<today)rule.start=today
  rule.paused=!rule.paused;draw();return
 }
 const single=d.adjust!==undefined,id=+(d.adjust??d.sub)
 const item=(single?queue:schedules)[id]||{label:'',amount:'',start:today,interval:1,account:0,category:5,paused:false}
 const locked=id>=0&&queue.some(e=>e.rule===id&&e.status)
 const cycle=single?'':choice('interval','Gyakoriság',['Havonta','Évente'],item.interval===1?0:1).replace('<select ',locked?'<select disabled ':'<select ')+
 `<label>Első terhelés<input type="date" name="start" min="2000-01-01" max="2099-12-31" required value="${item.start}" ${locked?'disabled':''}></label><label>Utolsó nap (opcionális)<input type="date" name="end" min="${firstDate}" max="2099-12-31" value="${item.end||''}"></label><small>A már esedékes sorokat külön szerkesztheted.</small>`
 editor(single?'Esedékes díj':'Előfizetés',textField('Szolgáltató',item.label)+numberField('amount','Díj',item.amount)+cycle+
 accountChoice('account','Melyik számláról vonják le?',item.account)+choice('category','Kategória',categories,item.category),data=>{
  if(!single&&[data.start,data.end].some(d=>d&&!validDate(d)))return dateHint
  if(!single&&data.end&&data.end<(data.start||item.start))return 'A záródátum korábbi a kezdésnél.'
  if(!single){
   if(!locked){
    const interval=+data.interval?12:1
    if(id>=0&&(item.start!==data.start||item.interval!==interval||item.end!==data.end&&!!(item.end||data.end))){
     if(!confirm('Az új dátumok alapján újra létrehozzuk az előfizetés függő tételeit. Folytatod?'))return 'A dátumok nem változtak.'
     for(let i=queue.length-1;i>=0;i--)if(queue[i].rule===id)queue.splice(i,1)
    }
    item.interval=interval;item.start=data.start
   }
   item.end=data.end
   if(id<0)schedules.push(item)
  }
  Object.assign(item,{label:data.label,amount:+data.amount,account:+data.account,category:+data.category})
 })
}

// "budgets" are the yearly plans from 2027 on. The index of a planned item counts months from
// January 2027. Month-level plans are estimates. Only subscriptions provide a scheduled day.
function upcomingExpenses(reference,budgets,rules){
 const first=reference.slice(0,7)
 const [year,number]=first.split('-').map(Number)
 const last=localDate(new Date(year,number+2,0))
 const result=[]
 const normalize=name=>name.trim().toLocaleLowerCase('hu-HU')
 const scheduled=new Set(rules.map(rule=>normalize(rule.label)))
 budgets.forEach((budget,n)=>{
  const occasional=budget.costs.map((name,i)=>!scheduled.has(normalize(name))&&budget.rows.filter(row=>row.costs[i]>0).length<12)
  budget.rows.forEach((row,index)=>{
   const key=firstPlanYear+n+'-'+String(index+1).padStart(2,'0')
   if(key<first||key>last.slice(0,7))return
   row.costs.forEach((value,i)=>{
    if(occasional[i]&&value>0)result.push({key,index:index+12*n,label:budget.costs[i],value})
   })
  })
 })
 for(const rule of rules){
  if(rule.paused||rule.amount<20000)continue
  const key=occurrences(rule,reference).at(-1)
  if(key<=last&&(!rule.end||key<=rule.end))result.push({key,label:rule.label,value:rule.amount})
 }
 return result.sort((a,b)=>a.key.slice(0,7).localeCompare(b.key.slice(0,7))||b.value-a.value||a.key.localeCompare(b.key))
}
function upcomingPanel(){
 const items=upcomingExpenses(today,plans,schedules)
 const row=({key,index,label,value})=>{
  const planned=index!==undefined
  const when=planned?months[index%12]+' · havi terv':new Date(key+'T12:00:00').toLocaleDateString('hu-HU',{month:'long',day:'numeric'})+' · előfizetés'
  return `<div class="line"><span><button class="month-link" ${planned?'data-upcoming="'+index+'"':'data-page="3"'}>${safe(label)}</button><small>${when}</small></span>${amount(value,'neg')}</div>`
 }
 return `<section class="upcoming"><h2>Közelgő kiadások</h2><p class="note">Ebben és a következő két hónapban</p>
 ${items.slice(0,4).map(row).join('')||'<p>Nincs kiemelt kiadás erre az időszakra.</p>'}
 ${items.length>4?`<details><summary>További ${items.length-4} kiadás</summary>${items.slice(4).map(row).join('')}</details>`:''}
 <details><summary>Mi jelenik meg itt?</summary><p class="note">Az éves terv nem minden hónapban szereplő kiadásai és a legalább 20 000 Ft-os előfizetések következő díjai. A havi tervek már kifizetett tételeket is tartalmazhatnak.</p></details></section>`
}
;(globalThis.loadedParts??=[]).push('0.29.0')
