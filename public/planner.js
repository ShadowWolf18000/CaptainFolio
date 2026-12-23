let plan=samplePlan,annual=true,selectedMonth=0
const planTabs=()=>`<div class="tools"><div class="tab"><button class="${annual?'active':''}" data-plan="year">Éves terv · 2027</button><button class="${annual?'':'active'}" data-plan="current">Aktuális havi keret</button></div>${annual?'<button data-plan="save">Terv exportálása</button><button data-plan="load">Terv importálása</button>':''}</div>`
const hours=m=>Math.floor(m/60)+' ó '+String(m%60).padStart(2,'0')+' p'
const signed=n=>amount(n,n<0?'neg':'pos')
function trend(data){
 const values=data.flatMap(r=>r.cases.map(c=>c.free))
 const low=Math.min(0,...values),high=Math.max(0,...values)
 const y=v=>195-170*(v-low)/(high-low||1)
 const x=i=>90+60*i
 const ticks=[high,0,low].filter((v,i,a)=>a.indexOf(v)===i && (!v||Math.abs(y(v)-y(0))>18))
 return `<div class="scroll"><svg class="trend" viewBox="0 0 790 235" role="img" aria-label="Szabad egyenleg havonta, ezer forintban">
 ${ticks.map(v=>`<path d="M80 ${y(v)}h690" stroke="currentColor" opacity=".25" stroke-dasharray="4 6"/><text x="70" y="${y(v)+4}" text-anchor="end">${Math.round(v/1000)}</text>`).join('')}
 <rect x="${x(selectedMonth)-21}" y="7" width="42" height="202" fill="currentColor" opacity=".07" rx="12"/>
 ${['currentColor','var(--hero-line)'].map((color,j)=>`<polyline points="${data.map((r,i)=>x(i)+','+y(r.cases[j].free)).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-dasharray="${j?'7 4':'none'}"/>
 ${data.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r.cases[j].free)}" r="${i===selectedMonth?6:3}" fill="${color}"/>`).join('')}`).join('')}
 ${months.map((m,i)=>`<text x="${x(i)}" y="228" text-anchor="middle">${m.slice(0,3)}</text>`).join('')}</svg></div>`
}
function annualView(){
 const data=forecast(plan),end=data[11],row=plan.rows[selectedMonth],active=data[selectedMonth]
 const pair=(label,items)=>`<tr><th scope="row">${label}</th>${items.map(v=>'<td>'+v+'</td>').join('')}</tr>`
 const compare=(label,fn)=>pair(label,[0,1].map(fn))
 const head='<thead><tr><th>Mutató</th><th>A terv</th><th>B terv</th></tr></thead>'
 const totals=(key,j)=>sum(data.map(r=>r.cases[j][key]))
 const yearly=(name,key)=>compare(name,j=>amount(totals(key,j)))
 const metric=(label,v)=>`<div><small>${label}</small><span class="value money">${money(v)}</span></div>`
 const field=(label,v)=>`<div class="line"><span>${safe(label)}</span>${amount(v)}</div>`
 return `<section class="hero annual"><div class="spread"><h2>Szabad egyenleg év végén</h2><button data-plan="start">Kezdő adatok</button></div>
 <div class="metrics">${metric('A terv',end.cases[0].free)}${metric('B terv',end.cases[1].free)}${metric('Különbség · B − A',end.delta)}</div>
 ${trend(data)}<small><span>━━ A terv</span>　<span>┅┅ B terv</span>　·　ezer Ft, elkülönítés után</small></section>
 <div class="grid"><section><div class="spread"><h2>Havi bontás</h2><small>Válassz hónapot a részletekhez</small></div>
 <div class="scroll"><table><thead><tr><th>Hónap</th><th>Szabad · A</th><th>Szabad · B</th><th>B − A</th></tr></thead><tbody>
 ${data.map((r,i)=>`<tr class="${selectedMonth===i?'chosen':''}"><th><button data-plan="${i}" aria-pressed="${selectedMonth===i}">${months[i]}</button></th><td>${signed(r.cases[0].free)}</td><td>${signed(r.cases[1].free)}</td><td>${amount(r.delta)}</td></tr>`).join('')}</tbody></table></div>
 <small>A negatív érték azt jelzi, hogy a hónap végén nincs elég pénz a teljes tervezett elkülönítéshez.</small></section>
 <section id="detail"><div class="spread"><h2>${months[selectedMonth]}</h2><button data-plan="edit">Módosítás</button></div>
 ${field('Órabér',row.rate)}${field('Egyéb bevétel',row.extra)}
 <div class="scroll"><table>${head}<tbody>
 ${pair('Munkaidő',row.minutes.map(hours))}
 ${[['Megkeresett bér','earned'],['Érkező fizetés','salary'],['Összes bevétel','income'],['Záróegyenleg','balance'],['Szabad','free']].map(([label,key])=>compare(label,j=>signed(active.cases[j][key]))).join('')}</tbody></table></div>
 ${field('Elkülönítve hó végén',row.reserved)}
 <details open><summary>Havi kiadás · ${amount(active.spent)}</summary>${row.costs.map((v,i)=>v?field(plan.costs[i],v):'').join('')||'Nincs kiadás.'}</details></section></div>
 <section class="report"><h2>Éves összesítés</h2><div class="scroll"><table>${head}<tbody>
 ${compare('Fizetett munkaidő',j=>hours(totals('minutes',j)))}
 ${yearly('Megkeresett bér','earned')}${yearly('Beérkezett fizetés','salary')}${yearly('Teljes bevétel','income')}
 ${compare('Kiadás',()=>amount(sum(data.map(r=>r.spent))))}
 ${compare('Decemberi záróegyenleg',j=>signed(end.cases[j].balance))}
 ${compare('Elkülönítési hiány',j=>data.flatMap((r,i)=>r.cases[j].free<0?[months[i]]:[]).join(', ')||'Nincs')}
 ${compare('2028 januárjában érkezik',j=>amount(end.cases[j].earned))}
 </tbody></table></div><small>A fizetés egy hónappal követi a munkát. Az elkülönített pénz a záróegyenleg része. A terv külön kezelhető a könyvelt tételektől.</small></section>`
}
function planAction(action){
 if(action==="save")return exportPlan()
 if(action==="load")return importPlan()
 if(['year','current'].includes(action)){annual=action==='year';draw();return}
 if(!isNaN(Number(action))){
  selectedMonth=Number(action);draw()
  if(window.innerWidth<=1150)$('#detail').scrollIntoView()
  else document.querySelector('[data-plan="'+action+'"]')?.focus?.({preventScroll:true})
  return
 }
 const row=plan.rows[selectedMonth],start=action==='start'
 const input=(key,label,value,max)=>`<label>${label}<input type="number" min="0" max="${max}" name="${key}" value="${value}" required></label>`
 $('#fields').innerHTML=start?'<h2>Évkezdés</h2>'+numberField('opening','Nyitóegyenleg',plan.opening,0)+numberField('first','Januári fizetés',plan.first,0):
 `<h2>${months[selectedMonth]} · terv</h2>${numberField('rate','Nettó órabér',row.rate,0)}
 ${row.minutes.map((v,i)=>'<div class="spread">'+input('h'+i,(i?'B':'A')+' · egész óra',Math.floor(v/60),744)+input('m'+i,'Perc',v%60,59)+'</div>').join('')}
 ${numberField('extra','Egyéb bevétel',row.extra,0)}${numberField('reserved','Teljes elkülönített összeg hó végén',row.reserved,0)}
 <h2>Kiadások</h2>${row.costs.map((v,i)=>numberField('cost'+i,safe(plan.costs[i]),v,0)).join('')}`
 $('[role=alert]').textContent=''
 form.onsubmit=e=>{
  e.preventDefault()
  const values=new FormData(form),get=k=>Number(values.get(k))
  if(start){plan.opening=get('opening');plan.first=get('first')}
  else {
   const minutes=[0,1].map(i=>get('h'+i)*60+get('m'+i))
   if(Math.max(...minutes)>new Date(2027,selectedMonth+1,0).getDate()*1440){
    $('[role=alert]').textContent='A munkaidő meghaladja a hónap hosszát.';return
   }
   Object.assign(row,{minutes,rate:get('rate'),extra:get('extra'),reserved:get('reserved'),costs:row.costs.map((_,i)=>get('cost'+i))})
  }
  dialog.close();draw()
 }
 dialog.showModal()
}
function exportPlan(){
 if(document.body.classList.contains('mask'))return alert('Mentéshez kapcsold ki az összegek elrejtését. A fájl olvasható formában tartalmazza az éves tervet.')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,...plan})],{type:'application/json'}))
 link.download='CaptainFolio-2027.json'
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
   const next=parsePlan(await file.text())
   if(confirm('Lecseréled az éves tervet a fájl tartalmára? A nem mentett módosítások elvesznek.')){
    plan=next;selectedMonth=0;draw()
   }
  }catch{alert('Nem sikerült betölteni a 2027-es tervet. Ellenőrizd a fájlt.')}
 }
 input.click()
}
