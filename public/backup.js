function snapshot(){
 return {format:'CaptainFolio-4',categories,preferences,debts,accounts,assets,entries,queue,schedules,targets,trash,plan:{...plan,version:1}}
}
function validateBackup(text){
 const b=JSON.parse(text)
 function requireValid(condition){if(!condition)throw Error('Invalid backup')}
 const integer=(n,max=999999999)=>Number.isInteger(n)&&n>=0&&n<=max
 const name=s=>typeof s==='string'&&s.trim().length>0&&s.length<=60
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&localDate(new Date(s+'T12:00:00'))===s
 b.categories??=[...defaultCategories]
 requireValid(Array.isArray(b.categories)&&b.categories.length>=8&&b.categories.length<=60&&b.categories.every(name))
 requireValid(b.format==='CaptainFolio-4')
 for(const key of ['accounts','assets','entries','queue','schedules','targets','trash'])requireValid(Array.isArray(b[key])&&b[key].length<=20000)
 requireValid(b.targets.length===3&&b.targets.every(v=>integer(v)&&v>0))
 requireValid(b.accounts.length>=2&&b.accounts.length<=500&&b.schedules.length<=200)
 b.accounts.forEach((a,i)=>{
  requireValid(name(a.name)&&integer(a.opening)&&integer(a.type,2))
  if(i<2)requireValid(a.type===[0,1][i])
  requireValid(a.archived===undefined||a.type===2&&typeof a.archived==='boolean')
  if(a.type===2)requireValid(integer(a.parent,i-1)&&b.accounts[a.parent].type===0)
  else requireValid(a.parent===undefined&&integer(a.shade,4)&&typeof a.last==='string'&&/^(\d{4})?$/.test(a.last))
 })
 for(const a of b.assets)requireValid(name(a.name)&&integer(a.type,4)&&date(a.date)&&Number.isFinite(a.units)&&a.units>=0&&Number.isFinite(a.price)&&a.price>0&&a.units*a.price<=1e13)
 for(const e of [...b.entries,...b.trash,...b.queue,...b.schedules]){
  requireValid(name(e.label)&&integer(e.account,b.accounts.length-1)&&integer(e.category,b.categories.length-1)&&integer(e.amount)&&e.amount>0)
 }
 for(const s of b.schedules)requireValid((!s.end||date(s.end))&&date(s.start)&&s.start>='2000-01-01'&&s.start<='2099-12-31'&&[1,12].includes(s.interval)&&typeof s.paused==='boolean')
 for(const e of [...b.entries,...b.trash,...b.queue]){
  requireValid(date(e.date)&&['expense','income','transfer'].includes(e.kind))
  if(e.kind==='transfer')requireValid(integer(e.target,b.accounts.length-1)&&e.target!==e.account)
 }
 const seen=new Set()
 for(const e of b.queue){
  const key=e.rule+'-'+e.date
  requireValid(e.kind==='expense'&&integer(e.status,2)&&integer(e.rule,b.schedules.length-1)&&!seen.has(key))
  seen.add(key)
 }
 b.debts??=[]
 requireValid(Array.isArray(b.debts)&&b.debts.every(d=>name(d.name)&&integer(d.amount)))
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
 b.preferences={watchPins:pins,goalAccounts:goals,name:name(pref.name)?pref.name:'',avatar:pref.avatar||'',hideGauges:!!pref.hideGauges,hideQueue:!!pref.hideQueue}
 for(const a of b.assets)requireValid(!a.code||codes.includes(a.code))
 for(const e of [...b.entries,...b.trash])requireValid(!e.url||documentLink(e.url))
 b.plan=parsePlan(JSON.stringify(b.plan))
 return b
}
function restoreBackup(b){
 for(const [key,list] of Object.entries({categories,debts,accounts,assets,entries,queue,schedules,targets,trash})){
  list.length=0
  for(const item of b[key])list.push(item)
 }
 Object.assign(preferences,b.preferences)
 plan=b.plan;selectedMonth=0;page=0;draw()
}
function reminder(){
 try{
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
  }catch{alert('Nem sikerült betölteni a teljes mentést. Az éves terv fájlját a Tervezőben nyisd meg.')}
 }
 input.click()
}
