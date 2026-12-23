const online=location.protocol!=='file:'
// A stored snapshot that failed validation. Nothing is saved while this is set.
let recovery=null
const signedIn=()=>ready||recovery!==null
// On a device where the owner chose to stay logged in, the idle hour does not log out.
let staying=false
const idleTooLong=()=>!staying&&Date.now()-lastActive>=3600000
let ready=false,revision=0,saved='',saving=false,blocked=false,lastActive=Date.now(),lastPing=Date.now()
const statusLine=$('#sync')
const statusText=t=>{statusLine.textContent=t;$('#retry').hidden=!t.startsWith('A mentés sikertelen')}
let chain=Promise.resolve()
function api(action,args={}){
 const run=async()=>{
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...args}),cache:'no-store',signal:AbortSignal.timeout(25000)})
  if(!r.ok)throw Error(String(r.status))
  return r.json()
 }
 const task=chain.then(run,run)
 chain=task.catch(()=>{})
 return task
}
function lock(){
 ready=false
 closeRecovery()
 document.body.classList.add('locked')
 if(dialog.open)dialog.close()
 $('#view').innerHTML=''
 location.replace(location.pathname)
}
async function logout(){
 if(unsaved()&&!confirm('Van még nem mentett módosítás. Folytatod a kijelentkezést?'))return
 ready=false
 try{await api('logout')}finally{lock()}
}
const unsaved=()=>ready&&(saving||saved!==JSON.stringify(snapshot()))
// Leave a note without any financial data, so the next login can warn about lost changes.
function noteUnsaved(){
 if(unsaved())try{localStorage.setItem('cf.unsaved',String(Date.now()))}catch{}
}
// PostgreSQL may return object keys in another order, so compare values, not text.
function sameData(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameData(a[key],b[key]))
}
// "base" is the snapshot last known to be on the server. "unconfirmed" holds sent snapshots
// whose answer never arrived: the server may or may not have stored one of them.
let base=null,unconfirmed=[],retryTimer,failures=0
function confirmed(content,newRevision){
 revision=newRevision;saved=base=content
 unconfirmed=[];failures=0
}
function failed(error){
 if(error.message==='401'){noteUnsaved();lock();return}
 if(error.message==='409'){
  blocked=true
  statusText('Másik eszközön változott az adat. Mentsd fájlba a helyi változatot, majd töltsd újra az oldalt.')
  return
 }
 if(['400','403','413'].includes(error.message)){
  statusText('A mentés sikertelen, a szerver nem fogadta el az adatokat. Készíts teljes mentést.')
  return
 }
 statusText('A mentés sikertelen. Hamarosan automatikusan újrapróbáljuk.')
 clearTimeout(retryTimer)
 retryTimer=setTimeout(sync,Math.min(300000,5000*3**failures++))
}
// The server has another revision. Continue only if its data proves that nothing else changed:
// it holds a snapshot that this page sent, or still the one that this page started from.
async function reconcile(){
 const row=await api('load')
 const arrived=unconfirmed.find(text=>sameData(row.payload,JSON.parse(text)))
 if(arrived!==undefined){confirmed(arrived,row.revision);return}
 if(base===null||!sameData(row.payload,JSON.parse(base)))throw Error('409')
 if(row.revision===revision)throw Error('502')
 revision=row.revision;unconfirmed=[]
}
async function sync(){
 if(!online||!ready||saving||blocked)return
 const content=JSON.stringify(snapshot())
 if(content===saved)return
 // Never store a snapshot that the next login would refuse to load.
 try{validateBackup(content)}catch(error){
  statusText('A mentés szünetel, mert hibás adat van itt: '+error.at+'. Javítsd, vagy készíts teljes mentést.')
  return
 }
 clearTimeout(retryTimer)
 saving=true;statusText('Mentés…')
 try{
  try{
   const result=await api('save',{revision,payload:JSON.parse(content)})
   confirmed(content,result.revision)
  }catch(error){
   if(error.message!=='409'){
    if(!unconfirmed.includes(content))unconfirmed=[...unconfirmed.slice(-19),content]
    throw error
   }
   await reconcile()
  }
 }catch(error){failed(error);return}finally{saving=false}
 if(!ready)return
 if(saved===JSON.stringify(snapshot())){statusText('Mentve');updateWidget()}
 else return sync()
}
// "replaced" marks a payload that is not stored on the server yet.
function startSession(row,replaced=false){
 revision=row.revision;staying=row.stay===true
 if(row.payload){
  let b
  try{b=validateBackup(JSON.stringify(row.payload))}catch(error){openRecovery(row,error);return}
  const loaded=row.payload.format===oldFormat?pack({...b,plan:{...b.plan,version:1}}):null
  restoreBackup(b)
  base=replaced?null:JSON.stringify(row.payload)
  // Save after login only when loading really changed something.
  // An old format alone is no reason: it is converted by the owner's next change.
  const content=JSON.stringify(snapshot()),current=JSON.parse(content)
  saved=!replaced&&(sameData(row.payload,current)||loaded&&sameData(JSON.parse(JSON.stringify(loaded)),current))?content:''
 }else{
  entries.length=schedules.length=queue.length=0
  accounts.splice(2);preferences.goalAccounts=[null,null]
  accounts.forEach(a=>{a.opening=0;if(a.type!==2)a.last=''})
  setPlans([{opening:0,first:0,costs:[...samplePlan.costs],rows:months.map(()=>({minutes:[0,0],rate:0,extra:0,reserved:0,costs:samplePlan.costs.map(()=>0)}))}])
  page=5;draw();saved=JSON.stringify(snapshot())
 }
 ready=true;lastActive=lastPing=Date.now()
 document.body.classList.remove('locked')
 $('#gate').hidden=true
 statusText(row.payload?'Betöltve':'Első belépés · töltsd be a személyes mentésedet.')
 if(row.payload){sync();updateWidget()}
 if(typeof dailyQuotes==='function')dailyQuotes()
}
function closeRecovery(){
 recovery=null
 for(const id of ['Save','Load','Exit'])$('#recovery'+id).disabled=true
}
// Signed in, but the stored snapshot is not usable. Offer the untouched original first,
// and replace it only with a valid backup that the owner picks and confirms.
function openRecovery(row,error){
 ready=false;recovery=row
 lastActive=lastPing=Date.now()
 $('#login').hidden=true;$('#recovery').hidden=false
 $('#gateTitle').textContent='Helyreállítás'
 $('#authText').textContent=''
 $('#recoveryPlace').textContent='Hibás rész: '+(error.at||'ismeretlen')+'.'
 $('#recoverySave').disabled=$('#recoveryExit').disabled=false
 $('#recoveryLoad').disabled=true
 $('#recoverySave').onclick=()=>{
  if(!recovery)return
  if(!confirm('A fájl titkosítás nélkül tartalmazza az összes adatot. Letöltöd?'))return
  download('CaptainFolio-'+localDate(new Date())+'-eredeti.json',JSON.stringify(recovery.payload),'application/json')
  $('#recoveryLoad').disabled=false
 }
 $('#recoveryLoad').onclick=()=>{
  const input=document.createElement('input')
  input.type='file';input.accept='.json'
  input.onchange=()=>input.files[0]&&replaceDamaged(input.files[0])
  input.click()
 }
 $('#recoveryExit').onclick=()=>{closeRecovery();api('logout').finally(lock)}
}
async function replaceDamaged(file){
 const message=$('#authText'),row=recovery
 if(!row)return
 // Logout or expiry can end the recovery while the file is being read.
 const ended=()=>recovery!==row
 try{
  if(file.size>15000000)throw Error('Too large')
  const text=await file.text()
  if(ended())return
  validateBackup(text)
  if(!confirm('A felhőben tárolt hibás adatokat lecseréled a kiválasztott mentésre?'))return
  recovery=null
  $('#login').hidden=false;$('#recovery').hidden=true
  startSession({revision:row.revision,payload:JSON.parse(text),stay:row.stay},true)
 }catch(error){if(!ended())message.textContent='Ez a fájl nem tölthető be.'+(error.at?' Hibás rész: '+error.at+'.':'')}
}
function changePassword(){
 const password=$('#passwordChange')
 if(!password.reportValidity())return
 api('password',{password:password.value}).then(lock).catch(()=>alert('A jelszócsere sikertelen. Jelentkezz be újra, majd válassz másik jelszót.'))
}
async function initCloud(){
 if(!online){
  $('#signout').hidden=true;$('#retry').hidden=true
  document.body.classList.remove('locked');$('#gate').hidden=true
  dailyQuotes()
  statusText('Helyi mód · bezárás előtt készíts teljes mentést.')
  return
 }
 const hash=new URLSearchParams(location.hash.slice(1))
 const token=hash.get('type')==='recovery'?hash.get('access_token'):null
 if(location.hash)history.replaceState(null,'',location.pathname)
 const login=$('#login'),email=$('#email'),pass=$('#pass'),msg=$('#authText')
 // Suggested on phones, where logging in before every entry would be a burden.
 $('#stay').checked=!!window.matchMedia?.('(max-width:800px)').matches
 if(token){
  $('#stay').parentElement.hidden=true
  email.disabled=true;email.parentElement.hidden=true;$('#reset').hidden=true
  pass.minLength=12;pass.autocomplete='new-password';$('#enter').textContent='Új jelszó mentése'
  msg.textContent='Adj meg legalább 12 karaktert.'
 }
 const explain=e=>msg.textContent=({'503':'A Cloudflare környezeti változói vagy az oldal címe még nincs beállítva.','429':'Túl sok próbálkozás. Várj egy kicsit.','401':'Sikertelen bejelentkezés. Ellenőrizd az adatokat és a jogosultságot.'}[e.message]||'A művelet nem sikerült. Ellenőrizd a kapcsolatot és a beállításokat.')
 $('#reset').onclick=async()=>{
  if(!email.reportValidity())return
  try{await api('reset',{email:email.value});msg.textContent='Ha létezik a fiók, a visszaállító linket e-mailben kapod meg.'}catch(e){explain(e)}
 }
 login.onsubmit=async e=>{
  e.preventDefault();$('#enter').disabled=true
  try{
   if(token){await api('recover',{token,password:pass.value});location.reload()}
   else startSession(await api('login',{email:email.value,password:pass.value,stay:!!$('#stay').checked}))
  }catch(error){explain(error)}finally{pass.value='';$('#enter').disabled=false}
 }
 $('#signout').onclick=logout
 $('#retry').onclick=sync
 if(!token)try{startSession(await api('load'))}catch(error){if(error.message!=='401')explain(error)}
}
let closing=false
// Hide everything at once, then give unsaved changes one last chance before logging out.
async function expireSession(){
 if(closing)return
 closing=true
 closeRecovery();document.body.classList.add('locked')
 if(dialog.open)dialog.close()
 $('#view').innerHTML=''
 if(unsaved()){
  await Promise.race([sync().then(()=>chain),new Promise(resolve=>setTimeout(resolve,8000))])
  noteUnsaved()
 }
 ready=false
 api('logout').catch(()=>{}).finally(lock)
}
if(online){
 for(const event of ['pointerdown','keydown','scroll','input'])document.addEventListener(event,()=>{
  if(!signedIn())return
  if(idleTooLong()){expireSession();return}
  lastActive=Date.now()
  if(lastActive-lastPing>240000){lastPing=lastActive;api('touch').catch(error=>{if(error.message==='401')failed(error)})}
 },true)
 setInterval(()=>{if(signedIn()&&idleTooLong())expireSession()},10000)
 window.addEventListener('beforeunload',event=>{
  if(unsaved()){event.preventDefault();event.returnValue=true}
 })
 window.addEventListener('online',()=>{sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
// An installed app can stay open for days. When it comes back, take over what another device saved
// since, so that the next change here is not a conflict. Nothing unsaved is ever replaced.
async function refreshOnReturn(){
 const idle=()=>ready&&!blocked&&!unsaved()&&!dialog.open&&!document.activeElement?.matches?.('input,select,textarea')
 const from=revision
 if(!idle())return
 // Nothing is open or unsaved here, so a new release can take over.
 try{if(await window.newRelease?.()&&idle()){location.reload();return}}catch{}
 if(!idle()||revision!==from)return
 try{
  if((await api('touch')).revision===from||!idle())return
  const row=await api('load')
  if(!idle()||revision!==from||!row.payload)return
  const at=page
  // Restoring redraws the page, and a redraw must not save the half-loaded state.
  ready=false
  startSession(row)
  if(ready&&page!==at){page=at;draw()}
 }catch(error){if(error.message==='401'&&ready)failed(error)}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||online&&!signedIn())return
 if(online&&idleTooLong()){expireSession();return}
 if(recovery===null&&today!==localDate(new Date())&&!dialog.open){draw();dailyQuotes()}
 if(online&&ready)refreshOnReturn()
})
initCloud()
;(globalThis.loadedParts??=[]).push('0.27.0')
