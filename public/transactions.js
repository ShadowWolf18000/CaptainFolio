// The transactions page: a slim bar on top, filters in a panel, entries grouped by day and the
// trash as a view of its own. The chosen filters live in "filters", so a redraw keeps them.
let filterOpen=false,trashOpen=false,listLimit=150
const filterFields={search:'',filter:'',category:'',bankFilter:'',since:'',until:'',minimum:'',maximum:''}
const entryKinds=[['','Mind'],['expense','Kiadás'],['income','Bevétel'],['transfer','Átvezetés']]
const uiIcon=(name,extra='')=>`<svg class="ui-icon ${extra}" viewBox="0 0 24 24" aria-hidden="true">${{
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
 filter:'<path d="M4 6h16M7 12h10M10 18h4"/>',
 trash:'<g class="lid"><path d="M4 7h16M9 7V4h6v3"/></g><path d="M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
 more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
 edit:'<path class="pen" d="M4 20l1-4L16 5l3 3L8 19z"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 check:'<path class="tick" pathLength="1" d="M5 12.5l4.5 4.5L19 7"/>',
 pause:'<path class="bar-a" d="M9 6v12" stroke-width="2.6"/><path class="bar-b" d="M15 6v12" stroke-width="2.6"/>',
 play:'<path class="go" d="M8 5.5v13l10.5-6.5z"/>',
 back:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 copy:'<path d="M4 12h15M13 6l6 6-6 6"/>',
 move:'<path class="there" d="M4 8h16M16.5 4.5L20 8l-3.5 3.5"/><path class="back" d="M20 16H4M7.5 12.5L4 16l3.5 3.5"/><path class="gust" d="M4 5h6M3 11h7"/><path class="gust left" d="M20 13h-6M21 19h-7"/>',
 deposit:'<path d="M3.5 12.5V16q0 5 5 5h7q5 0 5-5v-3.5"/><g class="coin-in"><circle cx="12" cy="9" r="5.8"/><path d="M12 6.4v5.2M9.4 9h5.2"/></g>',
 withdraw:'<path d="M3.5 12.5V16q0 5 5 5h7q5 0 5-5v-3.5"/><g class="coin-out"><circle cx="12" cy="9" r="5.8"/><path d="M9.4 9h5.2"/></g>',
 sell:'<g class="tag"><path d="M3.5 12V3.5H12l8.5 8.5-8.5 8.5z"/><path d="M8 8h.01" stroke-width="2.8"/></g>',
 restore:'<path class="undo" d="M4 4.5V10h5.5M4.6 10A8 8 0 114 13.5"/>',
 refresh:'<path class="turn" d="M20 4.5V10h-5.5M4 19.5V14h5.5M19.4 10A8 8 0 005.6 7.2M4.6 14a8 8 0 0013.8 2.8"/>',
 import:'<path d="M6 3h8l4.5 4.5V21H6zM14 3v4.5h4.5"/><path class="rise" d="M12.2 17.5v-6M9.7 14l2.5-2.5 2.5 2.5"/>',
 calendar:'<path d="M4 5.5h16V20H4zM4 10h16M8 3v4M16 3v4"/><path class="plus" d="M12 12.5v5M9.5 15h5"/>',
 target:'<path d="M14.5 6.2a8 8 0 105.3 5.3M12.4 10a4 4 0 103.6 3.6"/><path class="dart" d="M11.4 14.6l1-3.6L19 4.4a1.9 1.9 0 012.7 2.7L15 13.6z"/>',
 plus:'<path class="plus" d="M12 5v14M5 12h14"/>',
 sheets:'<path class="sheet" d="M9 9h11v11H9z"/><path d="M15 5.5V4H4v11h1.5"/>',
 cards:'<path class="card-a" d="M4 4h6.5v6.5H4z"/><path class="card-b" d="M13.5 4H20v6.5h-6.5z"/><path class="card-c" d="M4 13.5h6.5V20H4z"/><path class="card-d" d="M13.5 13.5H20V20h-6.5z"/>',
 eye:'<g class="blink"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></g>',
 hide:'<g class="blink"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></g><path class="tick" pathLength="1" d="M4 4l16 16"/>'
}[name]}</svg>`
// Lets the right corners of a panel close round a button, about three quarters of the way. "top"
// and "low" are the buttons of the upper and the lower corner.
const cornerLine='<path d="M0 .5h30a4.5 4.5 0 010 9A26.5 26.5 0 1056.5 36a4.5 4.5 0 019 0v30"/>'
const cornered=(panel,top,low='')=>`<div class="cornered ${top?'cut-top':''} ${low?'cut-low':''}">${panel}${[top,low].map((button,i)=>button?`<svg class="corner-line ${i?'low':''}" viewBox="0 0 66 66" aria-hidden="true">${cornerLine}</svg>${button}`:'').join('')}</div>`
// A plus for a lower corner. Its name stands beside it and belongs to the button.
const addButton=(title,attributes,about='')=>iconButton('plus',title,attributes,about).replace('</button>',`<span>${title}</span></button>`)
// A button that shows only an icon. The title names it on hover and for screen readers, where
// "about" tells which item it belongs to.
const iconButton=(name,title,attributes,about='')=>`<button type="button" class="act act-${name}" ${attributes} title="${title}" aria-label="${title}${about?': '+safe(about):''}">${uiIcon(name)}</button>`
function periodRange(name){
 const year=+today.slice(0,4),index=+today.slice(5,7)-1
 if(name==='year')return [year+'-01-01',year+'-12-31']
 const first=index-(name==='last'?1:0)
 return [localDate(new Date(year,first,1)),localDate(new Date(year,first+1,0))]
}
const periods=[['this','Ez a hónap'],['last','Múlt hónap'],['year','Idén']]
function filtered(){
 const f={...filterFields,...filters},text=f.search.toLowerCase()
 return sorted().filter(e=>e.label.toLowerCase().includes(text)&&
  (!f.filter||e.kind===f.filter)&&(!f.category||e.category===+f.category)&&
  (!f.bankFilter||e.account===+f.bankFilter||e.kind==='transfer'&&e.target===+f.bankFilter)&&
  (!f.since||e.date>=f.since)&&(!f.until||e.date<=f.until)&&
  e.amount>=+f.minimum&&(!f.maximum||e.amount<=+f.maximum))
}
// The active filters except the search text, each with the keys that it clears.
function activeFilters(){
 const day=date=>date.replaceAll('-','.')+'.',f=filters,list=[]
 if(f.filter)list.push(['filter',entryKinds.find(([key])=>key===f.filter)[1]])
 if(f.category)list.push(['category',categories[+f.category]])
 if(f.bankFilter)list.push(['bankFilter',accounts[+f.bankFilter].name])
 const period=f.since&&f.until&&periods.find(([key])=>periodRange(key).join()===[f.since,f.until].join())
 if(period)list.push(['since,until',period[1]])
 else if(f.since||f.until)list.push(['since,until',(f.since?day(f.since):'')+' – '+(f.until?day(f.until):'')])
 if(f.minimum||f.maximum)list.push(['minimum,maximum',f.minimum&&f.maximum?money(+f.minimum)+' – '+money(+f.maximum):f.minimum?'legalább '+money(+f.minimum):'legfeljebb '+money(+f.maximum)])
 return list
}
function dayTitle(date){
 if(date===today)return 'Ma'
 if(date===daysAgo(1))return 'Tegnap'
 return new Date(date+'T12:00:00').toLocaleDateString('hu-HU',{month:'long',day:'numeric',weekday:'long',...(date.slice(0,4)===today.slice(0,4)?{}:{year:'numeric'})})
}
function dayList(items){
 if(!items.length)return '<p class="empty">Nincs a feltételeknek megfelelő tétel.</p>'
 const days=new Map()
 for(const item of items.slice(0,listLimit))days.set(item.date,[...days.get(item.date)||[],item])
 return [...days].map(([date,list])=>`<div class="day"><h3>${dayTitle(date)}</h3>${rows(list)}</div>`).join('')+
 (items.length>listLimit?`<button type="button" data-ledger="more">Továbbiak mutatása (${items.length-listLimit})</button>`:'')
}
function ledgerTotals(items){
 const total=kind=>sum(items.filter(e=>e.kind===kind).map(e=>e.amount))
 const income=total('income'),expense=total('expense')
 return [['Bevétel',income,'pos'],['Kiadás',0-expense,'neg'],['Különbség',income-expense,'']].map(([label,n,style])=>`<div><small>${label}</small><span class="value money ${style}">${money(n)}</span></div>`).join('')+`<div><small>Tételek</small><span class="value">${items.length} db</span></div>`
}
function transactionsPage(){
 const bin=`<button type="button" id="trashButton" class="bin-button" data-ledger="trash" aria-pressed="${trashOpen}">${uiIcon('trash')}<span>Lomtár</span>${trash.length?`<b class="count">${trash.length}</b>`:''}</button>`
 if(trashOpen)return `<div class="ledger-bar"><button type="button" data-ledger="trash">${uiIcon('back')}Vissza a tranzakciókhoz</button></div>
 <section><h2>Lomtár</h2><p class="note">Az ide dobott tételek nem számítanak bele az egyenlegekbe. Bármelyiket visszaállíthatod.</p>
 ${trash.map((e,i)=>`<div class="line"><span>${safe(e.label)}<small>${e.date.replaceAll('-','.')}.</small></span>${amount(e.kind==='transfer'?e.amount:net(e))}${iconButton('restore','Visszaállítás',`data-restore="${i}"`,e.label)}</div>`).reverse().join('')||'<p class="empty">A lomtár üres.</p>'}</section>`
 return `<div class="ledger-bar tools"><label class="search-box">${uiIcon('search')}<input type="search" id="search" placeholder="Keresés név szerint" aria-label="Keresés"></label>
 <button type="button" id="filterButton" data-ledger="filter" aria-expanded="${filterOpen}" aria-controls="filterPanel">${uiIcon('filter')}<span>Szűrők</span><b class="count" id="filterCount" hidden></b></button>${bin}
 <details class="menu"><summary aria-label="További műveletek" title="További műveletek">${uiIcon('more')}</summary><div>${featureButton('csv','CSV mentése')}${featureButton('import','CSV beolvasása')}</div></details>
 <div id="filterPanel" class="filter-panel" ${filterOpen?'':'hidden'}>
 <div class="filter-group"><h3>Típus</h3><div class="tab sliding" id="kindTabs" style="--at:${Math.max(0,entryKinds.findIndex(([key])=>key===(filters.filter||'')))}"><i aria-hidden="true"></i>${entryKinds.map(([key,label])=>`<button type="button" data-kind="${key}">${label}</button>`).join('')}</div></div>
 <div class="filter-group"><h3>Időszak</h3><div class="chips">${periods.map(([key,label])=>`<button type="button" class="chip" data-period="${key}">${label}</button>`).join('')}</div>
 <div class="pair"><label>Ettől<input id="since" type="date"></label><label>Eddig<input id="until" type="date"></label></div></div>
 <div class="filter-group pair"><label>Számla<select id="bankFilter"><option value="">Minden számla</option>${options(accounts.map(a=>a.name))}</select></label>
 <label>Kategória<select id="category"><option value="">Minden kategória</option>${options(categories)}</select></label></div>
 <div class="filter-group pair"><label>Legalább (Ft)<input id="minimum" type="number" min="0"></label><label>Legfeljebb (Ft)<input id="maximum" type="number" min="0"></label></div>
 <div class="spread"><button type="button" class="link" data-ledger="clear">Szűrők törlése</button><button type="button" class="primary" data-ledger="filter">Kész</button></div></div></div>
 <div id="chips" class="chips"></div>
 <section class="ledger-totals metrics" id="totals"></section>
 <section class="ledger-list"><div id="list"></div></section>`
}
// Shows the current filters in the fields, the chips, the totals and the list.
function showTransactions(){
 for(const el of document.querySelectorAll('#view .tools input,#view .tools select')){
  const value=filters[el.id]||''
  if(el.value!==value)el.value=value
  el.oninput=()=>{filters[el.id]=el.value;listLimit=150;showTransactions()}
 }
 const items=filtered(),active=activeFilters(),count=$('#filterCount')
 count.textContent=active.length;count.hidden=!active.length
 // The buttons stay in place, so that the slider can move between them.
 $('#kindTabs').style?.setProperty('--at',entryKinds.findIndex(([key])=>key===(filters.filter||'')))
 for(const button of document.querySelectorAll('#kindTabs button')){
  const on=button.dataset.kind===(filters.filter||'')
  button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))
 }
 $('#chips').innerHTML=active.map(([keys,label])=>`<button type="button" class="chip" data-unfilter="${keys}" title="Szűrő törlése">${safe(label)}${uiIcon('close')}</button>`).join('')
 $('#totals').innerHTML=ledgerTotals(items)
 $('#list').innerHTML=dayList(items)
}
document.addEventListener('click',event=>{
 // A click elsewhere closes the open menu and the filter panel.
 for(const menu of document.querySelectorAll('details.menu[open]'))if(!event.target.closest('summary')||!menu.contains(event.target))menu.open=false
 const inBar=event.target.closest('.ledger-bar'),d=event.target.closest('button')?.dataset||{}
 const toggle=open=>{filterOpen=open;$('#filterPanel').hidden=!open;$('#filterButton').setAttribute('aria-expanded',String(open))}
 if(page!==2||dialog.open)return
 if(d.ledger==='filter')return toggle(!filterOpen)
 if(d.ledger==='trash'){trashOpen=!trashOpen;filterOpen=false;return draw()}
 if(d.kind!==undefined)filters.filter=d.kind
 else if(d.period)[filters.since,filters.until]=periodRange(d.period)
 else if(d.unfilter)for(const key of d.unfilter.split(','))filters[key]=''
 else if(d.ledger==='clear')filters={search:filters.search}
 else if(d.ledger==='more')listLimit+=300
 else{if(filterOpen&&!inBar&&event.target.isConnected)toggle(false);return}
 showTransactions()
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&filterOpen&&page===2&&!dialog.open){filterOpen=false;$('#filterPanel').hidden=true;$('#filterButton').setAttribute('aria-expanded','false');$('#filterButton').focus()}
})
;(globalThis.loadedParts??=[]).push('0.29.0')
