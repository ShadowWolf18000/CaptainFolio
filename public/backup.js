// In memory, records point to accounts and schedules by position. Stored snapshots use the
// permanent "uid" of the record instead, so a position never leaves the page.
const oldFormat='CaptainFolio-4',newFormat='CaptainFolio-5'
function snapshot(){
 return pack({format:newFormat,categories,preferences,debts,accounts,assets,entries,queue,schedules,targets,trash,plan:{...plans[0],version:1},
  // Left out while there is only one year, so an untouched snapshot stays the same.
  ...(plans.length>1?{laterPlans:plans.slice(1).map(p=>({...p,version:1}))}:{})})
}
// Gives every new record its permanent uid.
function nameRecords(lists){
 const all=lists.flat(),used=new Set(all.map(item=>item.uid))
 for(const item of all)if(!item.uid){
  do item.uid=Math.random().toString(36).slice(2,12);while(!item.uid||used.has(item.uid))
  used.add(item.uid)
 }
}
// Replaces the references of one record. The unused target of an older non-transfer entry
// and the unused rule of an approved payment are dropped if they lead nowhere.
function relink(item,account,rule){
 const copy={...item,account:account(item.account)}
 if(item.target!==undefined){
  copy.target=account(item.target)
  if(item.kind!=='transfer'&&!(copy.target!==undefined&&copy.target!==-1))delete copy.target
 }
 if(item.rule!==undefined){
  copy.rule=rule(item.rule)
  if(item.status===undefined&&(copy.rule===undefined||copy.rule===-1))delete copy.rule
 }
 return copy
}
function relinkAll(b,account,rule){
 const move=list=>list.map(item=>relink(item,account,rule)),choice=i=>i===null?null:account(i)
 const preferences={...b.preferences}
 for(const key of ['goalAccounts','watchPins'])if(Array.isArray(preferences[key]))preferences[key]=preferences[key].map(choice)
 return {...b,preferences,accounts:b.accounts.map(a=>a.parent===undefined?{...a}:{...a,parent:account(a.parent)}),
  entries:move(b.entries),trash:move(b.trash),queue:move(b.queue),schedules:move(b.schedules)}
}
function pack(b){
 nameRecords([b.accounts,b.entries,b.trash,b.schedules])
 return relinkAll(b,i=>b.accounts[i]?.uid,i=>b.schedules[i]?.uid)
}
// An unknown uid becomes -1, which the checks below refuse.
function unpack(b){
 const positions=list=>{const map=new Map(list.map((item,i)=>[item?.uid,i]));return uid=>typeof uid==='string'?map.get(uid)??-1:-1}
 return relinkAll(b,positions(b.accounts),positions(b.schedules))
}
const firstDate='2000-01-01',lastDate='2099-12-31'
// A real calendar day in any four-digit year. Stored records are held to this rule only,
// so a snapshot with an implausible year still loads and its owner can correct it.
function calendarDate(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false
 const [year,month,day]=s.split('-').map(Number)
 const leap=year%4===0&&(year%100!==0||year%400===0)
 return month>=1&&month<=12&&day>=1&&day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1]
}
// The stricter rule for every newly entered or imported date.
const validDate=s=>calendarDate(s)&&s>=firstDate&&s<=lastDate
const dateHint='Ellenőrizd a dátumot. Az évszám 2000 és 2099 közötti, négy számjegyű legyen.'
// The same check guards saving and loading. Errors carry the failing place in "at".
function validateBackup(text){
 const progress={at:'A fájl szerkezete'}
 try{return checkBackup(JSON.parse(text),progress)}
 catch(error){error.at=progress.at;throw error}
}
function checkBackup(b,progress){
 const each=(title,list,check)=>list.forEach((item,i)=>{
  progress.at=title+' · '+(i+1)+'. tétel'+(typeof (item?.label??item?.name)==='string'?' · '+(item.label??item.name).slice(0,60):'')
  check(item,i)
 })
 function requireValid(condition){if(!condition)throw Error('Invalid backup')}
 const integer=(n,max=999999999)=>Number.isInteger(n)&&n>=0&&n<=max
 const name=s=>typeof s==='string'&&s.trim().length>0&&s.length<=60
 b.categories??=[...defaultCategories]
 requireValid(Array.isArray(b.categories)&&b.categories.length>=8&&b.categories.length<=60&&b.categories.every(name))
 requireValid([oldFormat,newFormat].includes(b.format))
 for(const key of ['accounts','assets','entries','queue','schedules','targets','trash'])requireValid(Array.isArray(b[key])&&b[key].length<=20000)
 if(b.format===newFormat){
  const uids=new Set()
  for(const [title,key] of [['Számlák','accounts'],['Tranzakciók','entries'],['Lomtár','trash'],['Rendszeres fizetések','schedules']])each(title,b[key],item=>{
   requireValid(typeof item?.uid==='string'&&/^[a-z0-9]{1,40}$/.test(item.uid)&&!uids.has(item.uid))
   uids.add(item.uid)
  })
  b=unpack(b)
 }else{
  // The same old snapshot must get the same uids on every device.
  for(const [prefix,key] of [['a','accounts'],['e','entries'],['t','trash'],['s','schedules']])each('Adatok',b[key],(item,i)=>{item.uid=prefix+i})
  b.format=newFormat
 }
 progress.at='A fájl szerkezete'
 requireValid(b.targets.length===3&&b.targets.every(v=>integer(v)&&v>0))
 requireValid(b.accounts.length>=2&&b.accounts.length<=500&&b.schedules.length<=200)
 each('Számlák',b.accounts,(a,i)=>{
  requireValid(name(a.name)&&integer(a.opening)&&integer(a.type,2)&&(a.goal===undefined||integer(a.goal)&&a.goal>0))
  // An icon this version does not know is dropped. It must not keep the owner out.
  if(a.type!==2||!isPocketIcon(a.icon))delete a.icon
  if(i<2)requireValid(a.type===[0,1][i])
  requireValid(a.archived===undefined||a.type===2&&typeof a.archived==='boolean')
  if(a.type===2)requireValid(integer(a.parent,i-1)&&b.accounts[a.parent].type===0)
  else requireValid(a.parent===undefined&&integer(a.shade,4)&&typeof a.last==='string'&&/^(\d{4})?$/.test(a.last))
 })
 each('Eszközök',b.assets,a=>requireValid(name(a.name)&&integer(a.type,4)&&calendarDate(a.date)&&Number.isFinite(a.units)&&a.units>=0&&Number.isFinite(a.price)&&a.price>0&&a.units*a.price<=1e13&&(!a.code||codes.includes(a.code))))
 const common=e=>requireValid(name(e.label)&&integer(e.account,b.accounts.length-1)&&integer(e.category,b.categories.length-1)&&integer(e.amount)&&e.amount>0)
 const posting=e=>{
  common(e)
  requireValid(calendarDate(e.date)&&['expense','income','transfer'].includes(e.kind))
  if(e.kind==='transfer')requireValid(integer(e.target,b.accounts.length-1)&&e.target!==e.account)
 }
 const entry=e=>{posting(e);requireValid(!e.url||documentLink(e.url))}
 each('Tranzakciók',b.entries,entry)
 each('Lomtár',b.trash,entry)
 each('Rendszeres fizetések',b.schedules,s=>{
  common(s)
  requireValid((!s.end||calendarDate(s.end))&&validDate(s.start)&&[1,12].includes(s.interval)&&typeof s.paused==='boolean')
 })
 const seen=new Set()
 each('Jóváhagyásra váró tételek',b.queue,e=>{
  posting(e)
  const key=e.rule+'-'+e.date
  requireValid(e.kind==='expense'&&integer(e.status,2)&&integer(e.rule,b.schedules.length-1)&&!seen.has(key))
  seen.add(key)
 })
 progress.at='Tartozások'
 b.debts??=[]
 requireValid(Array.isArray(b.debts))
 each('Tartozások',b.debts,d=>requireValid(name(d.name)&&integer(d.amount)))
 progress.at='Testreszabás és célok'
 const pref=b.preferences||{}
 requireValid(!pref.avatar||typeof pref.avatar==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(pref.avatar)&&pref.avatar.length<150000)
 const legacyGoals=[2,3].map(i=>b.accounts[i]?.type===2&&!b.accounts[i].archived?i:null)
 const goals=pref.goalAccounts??legacyGoals
 requireValid(Array.isArray(goals)&&goals.length===2&&goals.every(i=>i===null||integer(i,b.accounts.length-1)&&b.accounts[i].type===2&&!b.accounts[i].archived))
 const pins=pref.watchPins??null
 if(pins!==null){
  requireValid(Array.isArray(pins)&&pins.length===3&&pins.every(i=>i===null||integer(i,b.accounts.length-1)&&b.accounts[i].type===2&&b.accounts[i].parent===0&&!b.accounts[i].archived))
  const selected=pins.filter(i=>i!==null)
  requireValid(new Set(selected).size===selected.length)
 }
 b.preferences={watchPins:pins,goalAccounts:goals,name:name(pref.name)?pref.name:'',avatar:pref.avatar||'',hideGauges:!!pref.hideGauges,hideQueue:!!pref.hideQueue,
  wealthGoal:integer(pref.wealthGoal)&&pref.wealthGoal>0?pref.wealthGoal:null,...(integer(pref.keep)&&pref.keep>0?{keep:pref.keep}:{}),...cleanCards(pref)}
 progress.at='Éves terv'
 b.plan=parsePlan(JSON.stringify(b.plan))
 if(b.laterPlans!==undefined){
  requireValid(Array.isArray(b.laterPlans)&&b.laterPlans.length<maxPlans)
  b.laterPlans=b.laterPlans.map((p,i)=>{
   progress.at='Éves terv · '+(firstPlanYear+1+i)
   return parsePlan(JSON.stringify(p),firstPlanYear+1+i)
  })
 }
 return b
}
function restoreBackup(b){
 for(const [key,list] of Object.entries({categories,debts,accounts,assets,entries,queue,schedules,targets,trash})){
  list.length=0
  for(const item of b[key])list.push(item)
 }
 delete preferences.keep
 Object.assign(preferences,b.preferences)
 setPlans([b.plan,...b.laterPlans||[]]);selectedMonth=0;page=0;draw()
}
function reminder(){
 try{
  const lost=Number(localStorage.getItem('cf.unsaved'))
  if(lost)return '<p class="notice">Az előző munkameneted '+new Date(lost).toLocaleString('hu-HU',{dateStyle:'long',timeStyle:'short'})+'-kor úgy zárult le, hogy a legutóbbi módosításaid talán nem mentődtek el. Ellenőrizd az utolsó tételeket. <button data-backup="dismiss">Rendben</button></p>'
  const time=Number(localStorage.getItem('cf.lastExport'))
  if(!time){localStorage.setItem('cf.lastExport',String(Date.now()));return ''}
  if(Date.now()-time>=604800000)return '<p class="notice">Ideje biztonsági mentést készíteni. <button data-backup="save">Teljes mentés</button></p>'
 }catch{}
 return ''
}
function backupPanel(){
 return `<section class="backup"><h2>Biztonsági mentés</h2><p>A teljes mentés az éves tervet, a számlákat, a perselyeket, az eszközöket, a tranzakciókat, a lomtárat, a célokat és az előfizetéseket is tartalmazza.</p>
 <div class="tools"><button class="primary" data-backup="save">Teljes mentés</button><button data-backup="load">Visszaállítás</button></div>
 <small>A JSON olvasható, titkosítatlan fájl. Őrizd biztonságos helyen. A heti emlékeztető csak a böngészőben, az oldal megnyitásakor működik, ha engedélyezett a helyi tárolás.</small></section>`
}
function backupAction(action){
 if(action==='dismiss'){
  try{localStorage.removeItem('cf.unsaved')}catch{}
  draw();return
 }
 if(action==='save'){
  if(document.body.classList.contains('mask'))return alert('Mentés előtt kapcsold ki az összegek elrejtését.')
  if(!confirm('A fájl titkosítás nélkül tartalmazza az összes adatot. Letöltöd?'))return
  const link=document.createElement('a')
  link.download='CaptainFolio-'+today+'-teljes.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  try{localStorage.setItem('cf.lastExport',String(Date.now()))}catch{}
  draw();return
 }
 const input=document.createElement('input')
 input.type='file';input.accept='.json'
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  try{
   if(file.size>15000000)throw Error('Too large')
   const b=validateBackup(await file.text())
   if(confirm('Az összes jelenlegi adatot lecseréled a mentésben lévőkre?'))restoreBackup(b)
  }catch(error){alert('Nem sikerült betölteni a teljes mentést.'+(error.at?' Hibás rész: '+error.at+'.':'')+' Az éves terv fájlját a Tervezőben nyisd meg.')}
 }
 input.click()
}
;(globalThis.loadedParts??=[]).push('0.25.3')
