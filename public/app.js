const $ = selector => document.querySelector(selector)
const paths = [
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M20 7H5a2 2 0 010-4h13v4 M3 5v14a2 2 0 002 2h15V7 M21 12h-6v4h6z',
'M4 7h16l-4-4 M20 17H4l4 4',
'M4 12a8 8 0 0114-5l2 3m0-5v5h-5 M20 12a8 8 0 01-14 5l-2-3m0 5v-5h5',
'M3 19a10 10 0 1118 0z M12 14l5-6 M5 10l2 1 M12 5v2',
'M4 19L19 4m-10 0h10v10','M19 5L4 20m10 0H4V10',
'M12 2l9 4v6q-1 6-9 10Q4 18 3 12V6z M8 12l3 3 5-6',
'M3 9l9-6 9 6z M5 12v6m7-6v6m7-6v6M3 21h18'
]
const icon = i => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
// Menu icons in movable parts. The motion is in style.css.
const navIcon=i=>'<svg class="nav-icon nav-icon-'+i+'" viewBox="0 0 24 24" aria-hidden="true">'+[
 '<rect class="q1" x="3" y="3" width="7" height="7" rx="1.2"/><rect class="q2" x="14" y="3" width="7" height="7" rx="1.2"/><rect class="q3" x="3" y="14" width="7" height="7" rx="1.2"/><rect class="q4" x="14" y="14" width="7" height="7" rx="1.2"/>',
 '<path class="note" d="M7 9V5h9v4"/><path class="flap" d="M3.5 7.5V6a2.5 2.5 0 012.5-2.5h11v4"/><path class="purse" d="M3 7.5h15.5A1.5 1.5 0 0120 9v10.5a1.5 1.5 0 01-1.5 1.5H5a2 2 0 01-2-2z"/><path class="clasp" d="M21 12.5h-5v3.5h5z"/>',
 '<path class="gust" d="M4 3.5h5M2.5 10.5h5"/><path class="gust left" d="M20 20.5h-5M21.5 13.5h-5"/><path class="there" d="M4 7h16l-4-4"/><path class="back" d="M20 17H4l4 4"/>',
 '<g class="spin"><path d="M4 12a8 8 0 0114-5l2 3m0-5v5h-5"/><path d="M20 12a8 8 0 01-14 5l-2-3m0 5v-5h5"/></g>',
 '<path class="streaks" d="M-1.5 8.5h4M-3 12.5h4M-2 16.5h3"/><g class="car"><path d="M3 19a10 10 0 1118 0z"/><path d="M5.5 11.5l1.5 1M12 6.5v1.5M18.5 11.5l-1.5 1"/><path class="needle" d="M12 15.5l4.5-5"/></g>'
][i]+'</svg>'
const pages=['Áttekintés','Vagyon és számlák','Tranzakciók','Rendszeres fizetések','Tervező','Beállítások']
const accounts=[{name:'Főszámla',opening:553000,type:0,shade:0,last:'4826'},{name:'Készpénz',opening:84000,type:1,shade:2,last:''},{name:'Utazási persely',opening:200000,type:2,parent:0},{name:'Vésztartalék',opening:225000,type:2,parent:0}]
const defaultCategories=['Élelmiszer','Otthon','Közlekedés','Szabadidő','Egészség','Digitális szolgáltatás','Munka','Egyéb']
const categories=[...defaultCategories]
const localDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const now=new Date()
let today=localDate(now),month=today.slice(0,7)
const daysAgo=n=>localDate(new Date(now.getFullYear(),now.getMonth(),now.getDate()-n))
const thisMonth=n=>daysAgo(Math.min(now.getDate()-1,n))
const money=n=>new Intl.NumberFormat('hu-HU').format(n)+' Ft'
const sum=list=>list.reduce((a,b)=>a+b,0)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const amount=(n,style='')=>'<em class="money '+style+'">'+money(n)+'</em>'
const badge=i=>'<div class="icon">'+icon(i)+'</div>'
// A panel with an arrow in its corner that leads to another page.
const leading=(panel,id,title)=>cornered(panel,iconButton('copy',title,'data-page="'+id+'"'))
let page=0,edit=-1,filters={}
const targets=[290000,400000,300000]
const labels=['Havi költési keret','Utazási cél','Vésztartalék']
const entries=[
 ['Fizetés',395000,6,0,45],['Lakhatás',-149000,1,0,42],['Heti bevásárlás',-22600,0,0,35],['Kerékpárszerviz',-18300,2,1,31],
 ['Fizetés',405000,6,0,15],['Lakhatás',-112000,1,0,13],['Uszodabérlet',-18700,4,0,10],['Bevásárlás',-21400,0,0,7],['Vonatjegy',-11200,2,0,4],['Kávézó',-2600,3,1,2],['Fordítás',34000,6,0,1],['Piac',-7200,0,1,0]
].map(([label,n,category,account,days],index)=>({kind:n>0?'income':'expense',amount:Math.abs(n),label,category,account,date:index<4?daysAgo(days):thisMonth(days)}))
entries.push({label:'Utazási megtakarítás',amount:30000,account:0,target:2,kind:'transfer',date:today,category:7})
const schedules=['Spotify','YouTube Premium','Google Cloud'].map((label,id)=>({
 label,amount:[2490,3290,1250][id],start:daysAgo(3-id),account:0,category:id?5:3,interval:1,paused:false
}))
const trash=[]
const wallet=()=>balances(accounts,entries)
const net=e=>e.kind==='income'?e.amount:e.kind==='expense'?-e.amount:0
const monthly=kind=>sum(entries.filter(e=>e.date.startsWith(month)&&e.kind===kind).map(e=>e.amount))
const sorted=()=>entries.map((item,id)=>({...item,id})).reverse().sort((a,b)=>b.date.localeCompare(a.date))
const form=$('dialog form'),dialog=$('dialog')
function gauge(name,value,target,index,mark=''){
 const ratio=value/target
 const fill=Math.max(0,Math.min(1,ratio))
 const linked=index===0||preferences.goalAccounts[index-1]!==null
 const percent=linked?Math.round(ratio*100)+'%':'–'
 const label=index===0?'felhasználva':linked?'összegyűlt':'nincs persely'
 return `<div class="dial"><div class="meter stage" role="img" aria-label="${safe(name)}: ${percent}">${dialCanvas('gauge',[{fill}],index)}
 <div class="face" style="${seatStyle('gauge',0)}">${plainArc(fill)}<div class="face-text"><strong ${index===0&&ratio>1?'class="neg"':''} style="--digits:${percent.length}">${percent}</strong><span>${label}</span></div></div></div>
 <div class="dial-copy"><h3>${mark?pocketIcon(mark):''}${safe(name)}</h3><span class="money dial-amount">${money(value)}</span><small class="money">${index===0?'Keret: ':'Cél: '}${money(target)}</small>${linked?'':'<small>Válassz perselyt a célhoz.</small>'}</div></div>`
}
function dashboardGauges(spent,values){
 const goals=preferences.goalAccounts.map((id,i)=>({name:accounts[id]?.name||labels[i+1],value:id===null?0:values[id]||0,mark:accounts[id]?.icon}))
 const items=[{name:labels[0],value:spent},...goals]
 return cornered(`<section class="gauge-panel"><h2>Keret és megtakarítások</h2><div class="dials">${items.map(({name,value,mark},i)=>gauge(name,value,targets[i],i,mark)).join('')}</div></section>`,iconButton('target','Célok beállítása','data-action="limits"'))
}
function accountsView(){
 const active=accounts.map((a,i)=>({...a,i})).filter(a=>!a.archived)
 const values=wallet()
 return leading('<section class="account-summary"><h2>Számláim</h2><div class="account-list">'+active.map(a=>'<div class="line"><button type="button" class="link icon-link" data-page="1" title="Megnyitás a Vagyon és számlák oldalon" aria-label="'+safe(a.name)+' megnyitása">'+(a.type===2?pocketBadge(a):badge(a.type===0?8:1))+'</button><span>'+safe(a.name)+'<small>'+(a.type===2?safe(accounts[a.parent].name)+' · Persely':a.type===1?'Készpénz':'Szabad egyenleg')+'</small></span>'+amount(values[a.i])+'</div>').join('')+'</div></section>',1,'Összes számla ('+active.length+')')
}
function rows(items){
 return items.map(e=>'<div class="line">'+badge(e.kind==='transfer'?2:e.kind==='income'?6:5)+'<span>'+safe(e.label)+(documentLink(e.url)?' <a target="_blank" rel="noopener noreferrer" href="'+safe(e.url)+'">Dokumentum ↗</a>':'')+'<small>'+(page===2?'':e.date.replaceAll('-','.')+'. · ')+safe(accounts[e.account].name)+(e.kind==='transfer'?' → '+safe(accounts[e.target].name):' · '+safe(categories[e.category]))+'</small></span>'+amount(e.kind==='transfer'?e.amount:net(e),e.kind==='income'?'pos':e.kind==='expense'?'neg':'')+(page===2?'<span class="row-actions"><button class="act-edit" data-edit="'+e.id+'" title="Szerkesztés" aria-label="'+safe(e.label)+' szerkesztése">'+uiIcon('edit')+'</button><button class="act-trash" data-delete="'+e.id+'" title="Lomtárba" aria-label="'+safe(e.label)+' lomtárba">'+uiIcon('trash')+'</button></span>':'')+'</div>').join('')||'<p>Nincs találat.</p>'
}
// What scrolls the open page: its own pane on phones (pager.js), elsewhere the window.
const pageScroller=()=>$('#view').closest?.('.pane')||window
function draw(){
 if(page!==2){filters={};filterOpen=trashOpen=summing=false;listLimit=150}
 today=localDate(new Date());month=today.slice(0,7)
 $('#date').textContent=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'})
 refreshQueue()
 const values=wallet(),total=sum(values)+assetValue()-debtTotal(),spent=monthly('expense'),income=monthly('income')
 // Editing or restoring history can reopen an archived pocket with a nonzero balance.
 accounts.forEach((a,i)=>{if(a.archived&&values[i]!==0)a.archived=false})
 const metrics=[['Szabad egyenleg',sum(values.filter((v,i)=>accounts[i].type!==2))],['Havi bevétel',income],['Havi kiadás',spent]]
 const dials=dashboardGauges(spent,values)
 const hero='<section class="hero"><div><small>Nettó vagyon</small><strong class="money">'+money(total)+'</strong></div>'+graph()+(assets.length?'<small>A grafikon az eszközöket végig a jelenlegi értékükön mutatja.</small>':'')+'<div class="metrics">'+metrics.map(([label,n])=>'<div><small>'+label+'</small><span class="value money">'+money(n)+'</span></div>').join('')+'</div></section>'
 // The buttons stay in place between redraws, so that their animations can finish.
 const nav=$('nav')
 if(nav.children?.length!==5)nav.innerHTML=pages.slice(0,5).map((name,i)=>'<button title="'+name+'" aria-label="'+name+'" data-page="'+i+'">'+navIcon(i)+'<span class="nav-label">'+name+'</span></button>').join('')
 if(typeof turnMenu==='function')turnMenu(nav,page)
 for(const [i,button] of [...nav.children||[]].entries()){button.classList.toggle('active',i===page);button.setAttribute('aria-current',i===page?'page':'false')}
 if(typeof restLens==='function')restLens()
 $('#title').textContent=pages[page]
 $('#arrange').hidden=page!==0
 let html=''
 if(page===0)html=overviewPage({
  today:dailyPanel(),wealth:hero,accounts:accountsView(),gauges:dials,upcoming:upcomingPanel(),queue:due(),
  recent:leading('<section><h2>Legutóbbi tranzakciók</h2>'+rows(sorted().slice(0,5))+'</section>',2,'Összes tranzakció')
 })
 if(page===1)html=accountPanel(values)
 if(page===2)html=trashOpen?transactionsPage():summaryTabs()+(summing?summaryView():transactionsPage())
 if(page===3)html=subscriptions()
 if(page===4)html=planTabs()+(annual?annualView():buying?purchaseView():factsView())
 if(page===5)html=backupPanel()+(typeof historyPanel==='function'&&typeof online!=='undefined'?historyPanel():'')+(typeof widgetPanel==='function'&&typeof online!=='undefined'?widgetPanel():'')+'<section><h2>Billentyűparancsok</h2><p>N – Új tranzakció</p><p>P – Összegek elrejtése</p><p>S – Sötét mód</p><p>Esc – Ablak bezárása</p><p>? – Súgó</p><p>A felhőben a mentés állapotát a fejlécben látod. Helyi módban letöltéssel menthetsz.</p></section>'
 $('#view').innerHTML=reminder()+html
 if(typeof enhance==='function'&&typeof location!=='undefined')enhance()
 if(typeof sync==='function')sync()
 if(typeof slideTabs==='function')slideTabs()
 redrawDials()
 if(page===2&&!trashOpen&&!summing)showTransactions()
}
function options(names){return names.map((name,i)=>'<option value="'+i+'">'+safe(name)+'</option>').join('')}
const numberField=(key,label,value,min=1)=>'<label>'+label+' (Ft)<input name="'+key+'" type="number" min="'+min+'" max="999999999" value="'+value+'" required></label>'
// The first field gets the focus, not the scrolling area around the fields.
function showDialog(){
 dialog.showModal()
 $('#fields').querySelector?.('input,select')?.focus?.()
}
function openForm(mode,id=-1){
 edit=id
 const item=entries[id]||{kind:'expense',date:today,amount:'',label:'',category:0,account:0,target:accounts.findIndex((a,i)=>i!==0&&!a.archived)}
 const select=(key,label,names)=>'<label>'+label+'<select name="'+key+'">'+options(names)+'</select></label>'
 const name='<label>Megnevezés<input name="label" maxlength="60" required></label>'
 const content=mode==='limits'?numberField('target0',labels[0],targets[0])+[1,2].map(i=>`<div class="goal-field"><h3>${labels[i]}</h3>${accountChoice('goal'+i,'Melyik perselyhez kötöd?',preferences.goalAccounts[i-1],true)}${numberField('target'+i,'Célösszeg',targets[i])}</div>`).join(''):mode==='account'?name+numberField('amount','Nyitóegyenleg',0,0):'<label>Típus<select name="kind"><option value="expense">Kiadás</option><option value="income">Bevétel</option><option value="transfer">Saját számlák között</option></select></label>'+name+numberField('amount','Összeg',item.amount)+'<label>Dátum<input name="date" type="date" min="'+firstDate+'" max="'+today+'" required></label>'+accountChoice('account','Számla',item.account)+accountChoice('target','Hová érkezik a pénz?',item.target)+'<p class="note" id="transferHint" hidden>Ez csak a nyilvántartásban rögzíti a pénzmozgást, nem indít banki utalást.</p>'+select('category','Kategória',categories)+'<label>Dokumentum (HTTPS)<input type="url" name="url" maxlength="1500" value="'+safe(item.url||'')+'"></label>'
 $('#fields').innerHTML='<h2>'+(mode==='limits'?'Keret és célok beállítása':mode==='account'?'Új számla':id<0?'Új tranzakció':'Szerkesztés')+'</h2>'+content
 $('[role=alert]').textContent=''
 if(mode==='entry'){
  const f=form.elements
  for(const key of ['label','kind','account','date','target','category'])f[key].value=item[key]??0
  f.kind.onchange=()=>{
   const transfer=f.kind.value==='transfer'
   f.target.parentElement.hidden=!transfer;f.target.disabled=!transfer;f.category.parentElement.hidden=transfer
   $('#transferHint').hidden=!transfer
   f.account.parentElement.firstChild.textContent=transfer?'Honnan kerül át a pénz?':f.kind.value==='income'?'Melyik számlára érkezett?':'Melyik számláról fizetted?'
   f.label.required=!transfer
   f.label.placeholder=transfer?'Opcionális, pl. megtakarítás':''
  }
  f.kind.onchange()
 }
 form.onsubmit=event=>{
  event.preventDefault()
  const data=Object.fromEntries(new FormData(form)),error=$('[role=alert]')
  if(mode!=='limits'&&data.kind!=='transfer'&&!data.label.trim()){error.textContent='Adj meg egy nevet.';return}
  if(mode==='limits'){
   targets.forEach((v,i)=>targets[i]=Number(data['target'+i]))
   preferences.goalAccounts=[data.goal1,data.goal2].map(v=>v===''?null:Number(v))
   // Keep the goal on the account too, so it survives if another pocket takes this gauge.
   preferences.goalAccounts.forEach((id,i)=>{if(id!==null)accounts[id].goal=targets[i+1]})
  }
  
  if(mode==='entry'){
   for(const key of ['account','amount','category'])data[key]=Number(data[key])
   if(data.kind==='transfer'){data.target=Number(data.target);data.category=7}else delete data.target
   data.label=data.label.trim()
   if(data.kind==='transfer'&&!data.label)data.label='Pénzmozgatás'
   if(edit>=0&&entries[edit].uid)data.uid=entries[edit].uid
   if(!Number.isSafeInteger(data.amount)||data.amount<=0||data.amount>999999999){error.textContent='Adj meg pozitív, egész forintösszeget.';return}
   if(!validDate(data.date)){error.textContent=dateHint;return}
   if(data.date>today){error.textContent='A tranzakció dátuma nem lehet a mai napnál későbbi.';return}
   if(!accounts[data.account]||data.kind==='transfer'&&!accounts[data.target]){error.textContent='Válassz két elérhető számlát.';return}
   if(data.kind==='transfer'&&data.account===data.target){error.textContent='A kiinduló és a fogadó számla nem lehet ugyanaz.';return}
   if(data.url&&!documentLink(data.url)){error.textContent='HTTPS-hivatkozást adj meg.';return}
   const previous=wallet(),next=entries.slice()
   if(edit<0)next.push(data);else next[edit]=data
   if(data.kind==='transfer'&&balances(accounts,next)[data.account]<Math.min(0,previous[data.account])){
    error.textContent='Nincs elég pénz a kiválasztott számlán.';return
   }
   if(edit<0)entries.push(data);else entries[edit]=data
  }
  dialog.close();if(page===5)page=0;draw()
 }
 showDialog()
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button')
 if(!button||dialog.open)return
 const d=button.dataset
 if(['goal','bank','pocket','pocketedit','pocketdelete','pocketrestore','move','fill','asset'].some(k=>k in d))return portfolioAction(d)
 if(['pause','adjust','sub'].some(k=>k in d))return subscriptionAction(d)
 if(d.backup!==undefined)return backupAction(d.backup)
 if(d.plan!==undefined)return planAction(d.plan)
 if(d.upcoming!==undefined){
  page=4;annual=true;selectedMonth=d.upcoming%12;openPlan(Math.floor(d.upcoming/12));draw()
  $('#detail')?.scrollIntoView?.({block:'center'})
  return
 }
 if(d.page!==undefined){
  if(window.pageComing?.(Number(d.page)))return
  const again=page===Number(d.page)
  page=Number(d.page)
  // On phones a page keeps its place. A tap on the menu item of the open page goes back to the top.
  if(again)pageScroller().scrollTo({top:0,behavior:'smooth'});else window.scrollTo(0,0)
 }
 else if(d.action)return openForm(d.action)
 else if(d.edit!==undefined)return openForm('entry',Number(d.edit))
 else if(d.delete!==undefined)trash.push(...entries.splice(Number(d.delete),1))
 else if(d.restore!==undefined)entries.push(...trash.splice(Number(d.restore),1))
 else if(d.accept!==undefined||d.skip!==undefined){
  const item=queue[Number(d.accept??d.skip)]
  if(item.status)return
  if(d.accept!==undefined)entries.push({...item})
  item.status=d.accept!==undefined?1:2
 }else return
 draw()
})
function redrawDials(){
 if(typeof renderDials==='function')renderDials()
 if(typeof layGround==='function')layGround()
}
const remember=(key,value)=>{try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{}}
const recall=key=>{try{return localStorage.getItem(key)}catch{return null}}
// Switches a class of the page body to the wanted state and updates its button.
function setMode(id,cls,on){
 if(document.body.classList.contains(cls)!==on)document.body.classList.toggle(cls)
 $('#'+id).setAttribute('aria-checked',String(on))
 redrawDials()
}
// The theme follows the device until the owner picks one: '1' is dark, '' is light, no key is automatic.
const deviceTheme=window.matchMedia?.('(prefers-color-scheme: dark)')
function applyTheme(){
 const choice=recall('cf.theme')
 const dark=choice===null?!!deviceTheme?.matches:!!choice
 setMode('theme','dark',dark)
 // The bars of the phone around the installed app take the colour of the page.
 $('meta[name=theme-color]')?.setAttribute('content',dark?'#110e0d':'#faf8f5')
}
function chooseTheme(choice){
 remember('cf.theme',choice)
 const change=()=>{applyTheme();markTheme()}
 // motion.js lets the sun set or rise around the change.
 if(typeof changeSky==='function')changeSky(choice===null?!!deviceTheme?.matches:!!choice,change);else change()
}
deviceTheme?.addEventListener?.('change',event=>{if(recall('cf.theme')===null&&typeof changeSky==='function')changeSky(event.matches,applyTheme);else applyTheme()})
$('#theme').onclick=()=>chooseTheme(document.body.classList.contains('dark')?'':'1')
$('#mask').onclick=()=>{
 const on=!document.body.classList.contains('mask')
 remember('cf.mask',on?'1':'')
 setMode('mask','mask',on)
}
if(document.body.classList?.contains){applyTheme();setMode('mask','mask',!!recall('cf.mask'))}
$('#arrange').onclick=toggleArranging
labelArranging()
$('#date').textContent=new Date().toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'})
// Phones get the quick entry dial (quick.js). The full form is one tap away from there.
$('#add').onclick=()=>typeof openQuick==='function'&&matchMedia('(max-width:800px)').matches?openQuick():openForm('entry')
$('#cancel').onclick=()=>dialog.close()
$('#help').onclick=()=>{page=5;draw()}
document.onkeydown=e=>{
 if(document.body.classList?.contains?.('locked')||dialog.open||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select,textarea'))return
 const id={n:'add',p:'mask',s:'theme','?':'help'}[e.key.toLowerCase()]
 if(id)$('#'+id).click()
}
draw()
;(globalThis.loadedParts??=[]).push('0.29.0')
