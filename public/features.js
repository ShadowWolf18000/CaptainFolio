const preferences={name:'',avatar:'',hideGauges:false,hideQueue:false,goalAccounts:[2,3]}
const debts=[]
const debtTotal=()=>sum(debts.map(d=>d.amount))
const documentLink=s=>typeof s==='string'&&/^https:\/\/[^\s]+$/i.test(s)?s:''
const download=(filename,data,type)=>{
 const a=document.createElement('a')
 a.download=filename;a.href=URL.createObjectURL(new Blob([data],{type}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function featureButton(id,label){return '<button data-feature="'+id+'">'+label+'</button>'}
function enhance(){
 const view=$('#view')
 if(page===0){
  if(preferences.hideGauges)view.querySelector('.gauge-panel')?.remove()
  if(preferences.hideQueue){const grid=view.querySelector('.grid:last-child');grid.lastElementChild.remove();grid.style.gridTemplateColumns='1fr'}
 }
 if(page===1){
  view.querySelector('.tools').insertAdjacentHTML('beforeend',featureButton('rates','Árfolyamok frissítése')+featureButton('debt','＋ Tartozás')+featureButton('balances','Egyenlegek CSV-ből'))
  view.insertAdjacentHTML('beforeend','<section class="report"><h2>Tartozások</h2>'+debts.map((d,i)=>'<div class="line"><span>'+safe(d.name)+'</span>'+amount(-d.amount,'neg')+featureButton('debt'+i,'Módosítás')+'</div>').join('')+'<p class="note">A fennálló tartozás csökkenti a nettó vagyont. A törlesztést külön könyveld és frissítsd a tartozást.</p></section>')
 }
 if(page===2){
  view.querySelector('.tools').insertAdjacentHTML('beforeend','<select id="bankFilter" aria-label="Számla"><option value="">Minden számla</option>'+options(accounts.map(a=>a.name))+'</select><label>Ettől<input id="since" type="date"></label><label>Eddig<input id="until" type="date"></label><input id="minimum" type="number" placeholder="Minimum Ft" aria-label="Minimum Ft"><input id="maximum" type="number" placeholder="Maximum Ft" aria-label="Maximum Ft">'+featureButton('csv','CSV mentése')+featureButton('import','CSV beolvasása'))
 }
 if(page===3)view.querySelector('.hero').insertAdjacentHTML('beforeend','<div class="tools">'+featureButton('calendar','Határidő naptárba')+'</div>')
 if(page===4&&annual){
  view.querySelector('#detail').insertAdjacentHTML('beforeend',featureButton('shifts','Műszakokból számolok'))
  view.querySelector('.tools').insertAdjacentHTML('beforeend',featureButton('excel','Excel')+featureButton('pdf','Nyomtatás / PDF')+featureButton('cost','＋ Kiadási sor'))
  const report=annualTable()
  view.insertAdjacentHTML('beforeend','<section class="report"><h2>Terv és tény · 2027</h2><p class="note">Havi pénzmozgás a nyitóegyenleg és a számlák közötti pénzmozgások nélkül. A gondolatjel könyvelés nélküli hónapot jelöl.</p><div class="scroll"><table>'+report.slice(1).map((r,i)=>'<tr><th>'+months[i]+'</th>'+[r[9],r[10],r[11]].map((n,j)=>'<td>'+(i===0?'<small>'+report[0][9+j]+'</small><br>':'')+(n===''?'—':signed(n))+'</td>').join('')+'</tr>').join('')+'</table></div></section>')
 }
 if(page===5){
  view.insertAdjacentHTML('afterbegin','<section class="backup"><h2>Profil és áttekintés</h2><div class="tools">'+featureButton('profile','Testreszabás')+featureButton('categories','Kategóriák')+featureButton('photo','Profilkép feltöltése')+featureButton('clear','Kép törlése')+'</div>'+(location.protocol==='https:'?'<label>Új jelszó<input id="passwordChange" autocomplete="new-password" type="password" minlength="12" required></label>'+featureButton('password','Jelszó módosítása'):'')+'</section>')
 }
 $('#identity').innerHTML=(preferences.avatar?'<img alt="" src="'+safe(preferences.avatar)+'">':'')+safe(preferences.name)
}
function filtered(){
 const val=id=>$('#'+id).value
 return sorted().filter(e=>e.label.toLowerCase().includes(val('search').toLowerCase())&&
  (!val('filter')||e.kind===val('filter'))&&(!val('category')||e.category===+val('category'))&&
  (!val('bankFilter')||e.account===+val('bankFilter')||e.kind==='transfer'&&e.target===+val('bankFilter'))&&
  (!val('since')||e.date>=val('since'))&&(!val('until')||e.date<=val('until'))&&
  e.amount>=+val('minimum')&&(!val('maximum')||e.amount<=+val('maximum')))
}
function photo(){
 const input=document.createElement('input')
 input.type='file';input.accept='image/jpeg,image/png,image/webp'
 input.onchange=async()=>{
  try{
   const file=input.files[0]
   if(!file||file.size>5000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error()
   const bitmap=await createImageBitmap(file),size=Math.min(bitmap.width,bitmap.height)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=144
   canvas.getContext('2d').drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,144,144)
   bitmap.close();preferences.avatar=canvas.toDataURL('image/jpeg',.84);draw()
  }catch{alert('Legfeljebb 5 MB-os JPEG, PNG vagy WebP képet válassz.')}
 }
 input.click()
}
const codes=['','EUR','USD','GBP','CHF','PLN','CZK','JPY','BTC','ETH']
let quoting=false
async function dailyQuotes(manual=false){
 if(quoting)return
 const selected=assets.filter(a=>a.code&&codes.includes(a.code)&&(manual||a.checked!==today))
 if(!selected.length){if(manual)alert('Állíts be automatikus árfolyamot egy eszköznél.');return}
 quoting=true
 let failures=0
 await Promise.all([...new Set(selected.map(a=>a.code))].map(async code=>{
  try{
   const cryptoAsset=['BTC','ETH'].includes(code)
   const json=async url=>{
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
    if(!r.ok)throw Error()
    return r.json()
   }
   const [rate]=await json('https://api.frankfurter.dev/v2/rates?base='+(cryptoAsset?'USD':code)+'&quotes=HUF')
   const factor=cryptoAsset?Number((await json('https://api.coinbase.com/v2/prices/'+code+'-USD/spot')).data.amount):1
   const price=rate.rate*factor
   if(!Number.isFinite(price)||price<=0||!/^\d{4}-\d{2}-\d{2}$/.test(rate.date))throw Error()
   selected.filter(a=>a.code===code).forEach(a=>{
    if(a.units*price>1e13){failures++;return}
    a.price=price;a.date=rate.date;a.checked=today
   })
  }catch{failures++}
 }))
 quoting=false
 if(typeof online!=='undefined'&&online&&!ready)return
 if(dialog.open)dialog.addEventListener('close',draw,{once:true});else draw()
 if(manual)alert(failures?'Egyes árfolyamok nem elérhetők. Ezeknél megmaradt az előző érték.':'Az árfolyamok frissültek.')
}
function annualTable(){
 const data=forecast(plan)
 return [['Hónap','Fizetett perc A','Fizetett perc B','Bevétel A','Bevétel B','Kiadás','Elkülönítés','Szabad A','Szabad B','Nettó A','Nettó B','Tény nettó','Tény bevétel','Tény kiadás',...plan.costs],...data.map((r,i)=>{
  const items=entries.filter(e=>e.kind!=='transfer'&&e.date.startsWith('2027-'+String(i+1).padStart(2,'0')))
  const [a,b]=r.cases
  return [months[i],a.minutes,b.minutes,a.income,b.income,r.spent,plan.rows[i].reserved,a.free,b.free,a.income-r.spent,b.income-r.spent,items.length?sum(items.map(net)):'',...['income','expense'].map(kind=>sum(items.filter(e=>e.kind===kind).map(e=>e.amount))),...plan.rows[i].costs]
 })]
}
document.addEventListener('click',e=>{
 const id=e.target.closest('button')?.dataset.feature
 if(!id||dialog.open)return
 if(['csv','pdf','excel'].includes(id)&&document.body.classList.contains('mask'))return alert('Exportáláshoz kapcsold ki az összegek elrejtését.')
 if(id.startsWith('sale'))sale(+id.slice(4))
 if(id==='shifts')shifts()
 if(id==='calendar')calendarEditor()
 if(id==='rates')dailyQuotes(true)
 if(id==='password')changePassword()
 if(id==='pdf')window.print()
 if(id==='excel')download('CaptainFolio-2027.xlsx',workbook(annualTable()),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
 if(id==='csv')exportCsv()
 if(id==='import')importCsv()
 if(id==='categories')categoryEditor()
 if(id==='balances')balanceCsv()
 if(id==='photo')photo()
 if(id==='clear'){preferences.avatar='';draw()}
 if(id==='cost')editor('Kiadási sor',textField('Megnevezés'),d=>{
  if(plan.costs.length>=60)return 'Legfeljebb 60 sor lehet.'
  plan.costs.push(d.label);plan.rows.forEach(r=>r.costs.push(0))
 })
 if(id.startsWith('debt')){
  const index=id==='debt'?debts.length:+id.slice(4)
  editor('Tartozás',textField('Megnevezés',debts[index]?.name)+numberField('amount','Hátralévő összeg',debts[index]?.amount||0,0),d=>{debts[index]={name:d.label,amount:+d.amount}})
 }
 if(id==='profile')editor('Testreszabás',textField('Megjelenített név',preferences.name)+choice('gauges','Körmutatók',['Megjelenítés','Elrejtés'],+preferences.hideGauges)+choice('queue','Jóváhagyási lista',['Megjelenítés','Elrejtés'],+preferences.hideQueue),d=>{
  Object.assign(preferences,{name:d.label,hideGauges:!!+d.gauges,hideQueue:!!+d.queue})
 })
})
function sale(i){
 const a=assets[i]
 editor('Részleges vagy teljes eladás','<label>Mennyiség<input type="number" step="any" min="0" max="'+a.units+'" name="sold" required value="'+a.units+'"></label>'+numberField('proceeds','Jóváírt nettó összeg',Math.round(a.units*a.price))+accountChoice('account','Melyik számlára érkezik?',0)+'<small>Az eladás csökkenti a mennyiséget és a megadott forintösszeget bevételként könyveli. A tranzakció utólagos törlésekor a mennyiséget kézzel állítsd vissza.</small>',d=>{
  if(+d.sold<=0||+d.sold>a.units)return 'Ellenőrizd a mennyiséget.'
  a.units-=+d.sold
  entries.push({kind:'income',date:today,label:('Eladás · '+a.name).slice(0,60),amount:+d.proceeds,category:7,account:+d.account})
 })
}
function shifts(){
 const r=plan.rows[selectedMonth]
 const field=(key,label,value,max)=>'<label>'+label+'<input type="number" min="0" max="'+max+'" required name="'+key+'" value="'+value+'"></label>'
 const fields=['A','B'].map((code,i)=>'<h2>'+code+' terv</h2><div class="spread">'+field('full'+i,'Teljes nap',0,31)+field('short'+i,'Rövid nap',0,31)+'</div>'+field('other'+i,'Egyéb fizetett perc',0,44640)).join('')
 editor(months[selectedMonth]+' · műszakkalkulátor',field('duration','Teljes műszak (perc)',480,1440)+field('pause','Fizetetlen szünet teljes napon (perc)',0,1440)+field('short','Rövid nap (fizetett perc)',240,1440)+fields+'<small>Mindkét terv fizetett munkaidejét lecseréli a megadott hónapban. A szabadnapokat hagyd ki a darabszámból.</small>',d=>{
  const days=new Date(2027,selectedMonth+1,0).getDate()
  const minutes=[0,1].map(i=>d['full'+i]*(d.duration-d.pause)+d['short'+i]*d.short+Number(d['other'+i]))
  if(+d.pause>+d.duration||minutes.some((m,i)=>m>days*1440||+d['full'+i]+ +d['short'+i]>days))return 'Ellenőrizd a szünetet és a napok számát.'
  r.minutes=minutes
 })
}
function calendarEditor(){
 editor('Fizetési határidő',textField('Esemény neve')+'<label>Dátum<input type="date" name="date" required value="'+today+'"></label>'+choice('type','Naptár',['Google Naptár','ICS-fájl'],0),d=>{
  if(d.type==='0'){
   const container=document.createElement('div')
   container.innerHTML=calendarLink(d.label,d.date)
   container.firstElementChild.click()
  }else{
   const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
   const title=d.label.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replace(/[\r\n]/g,' ')
   download('CaptainFolio.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CaptainFolio//HU','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@captainfolio','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+d.date.replaceAll('-',''),'SUMMARY:'+title,'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
  }
 })
}
function categoryEditor(){
 const fields=categories.map((s,i)=>'<label>Kategória '+(i+1)+'<input name="category'+i+'" maxlength="40" value="'+safe(s)+'" required></label>').join('')
 editor('Kategóriák',fields+'<label>Új kategória<input maxlength="40" name="extra"></label><small>Az átnevezés a korábbi tételeken is megjelenik.</small>',d=>{
  const names=categories.map((s,i)=>d['category'+i].trim())
  if(d.extra.trim())names.push(d.extra.trim())
  if(names.some(v=>!v)||new Set(names).size!==names.length||names.length>60)return 'Legfeljebb 60 különböző nevet adj meg.'
  categories.splice(0,categories.length,...names)
 })
}
function balanceCsv(){
 const field=document.createElement('input')
 field.type='file';field.accept='.csv'
 field.onchange=async()=>{
  if(!field.files[0])return
  try{
   if(field.files[0].size>100000)throw Error('Túl nagy fájl.')
   const [header,...data]=csvRows(await field.files[0].text())
   if(header.length!==2)throw Error('Két oszlop szükséges. Számlanév és aktuális egyenleg, fejlécsorral.')
   const current=wallet(),seen=new Set()
   const changes=data.map(([name,value],i)=>{
    const matches=accounts.filter(a=>!a.archived&&a.name===name)
    const index=accounts.indexOf(matches[0])
    const target=Number(value?.replace(/\s|Ft/gi,'').replace(',','.'))
    const opening=accounts[index]?.opening+target-current[index]
    if(!value||matches.length!==1||seen.has(name)||!Number.isSafeInteger(opening)||opening<0||opening>999999999)throw Error('Hibás vagy ismételt név, összeg vagy negatív nyitóegyenleg a(z) '+(i+2)+'. sor után.')
    seen.add(name)
    return {index,opening,target}
   })
   editor('Egyenlegek egyeztetése','<p>A feltüntetett egyenlegek a perselyek nélküli összegek. A mentés a nyitóegyenlegeket korrigálja, így a korábbi egyenlegek is módosulnak.</p>'+changes.map(c=>'<div class="line"><span>'+safe(accounts[c.index].name)+'</span>'+amount(current[c.index])+' → '+amount(c.target)+'</div>').join(''),()=>{
    changes.forEach(c=>accounts[c.index].opening=c.opening)
   })
  }catch(error){alert(error.message)}
 }
 field.click()
}
