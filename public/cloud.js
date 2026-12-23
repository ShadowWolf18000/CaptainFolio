const online=location.protocol!=='file:'
// A stored snapshot that failed validation. Nothing is saved while this is set.
let recovery=null
const signedIn=()=>ready||recovery!==null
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
 if((saving||saved!==JSON.stringify(snapshot()))&&!confirm('Van még nem mentett módosítás. Folytatod a kijelentkezést?'))return
 ready=false
 try{await api('logout')}finally{lock()}
}
function failed(error){
 if(error.message==='401'){lock();return}
 if(error.message==='409')blocked=true
 statusText(blocked?'Másik eszközön változott az adat. Mentsd fájlba a helyi változatot, majd töltsd újra az oldalt.':'A mentés sikertelen. Próbáld újra vagy készíts teljes mentést.')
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
 saving=true;statusText('Mentés…')
 try{
  const result=await api('save',{revision,payload:JSON.parse(content)})
  revision=result.revision;saved=content;statusText('Mentve')
 }catch(e){failed(e);return}finally{saving=false}
 if(ready&&content!==JSON.stringify(snapshot()))sync()
}
// "replaced" marks a payload that is not stored on the server yet.
function startSession(row,replaced=false){
 revision=row.revision
 if(row.payload){
  let b
  try{b=validateBackup(JSON.stringify(row.payload))}catch(error){openRecovery(row,error);return}
  saved=replaced?'':JSON.stringify(row.payload)
  restoreBackup(b)
 }else{
  entries.length=schedules.length=queue.length=0
  accounts.splice(2);preferences.goalAccounts=[null,null]
  accounts.forEach(a=>{a.opening=0;if(a.type!==2)a.last=''})
  plan={opening:0,first:0,costs:[...samplePlan.costs],rows:months.map(()=>({minutes:[0,0],rate:0,extra:0,reserved:0,costs:samplePlan.costs.map(()=>0)}))}
  page=5;draw();saved=JSON.stringify(snapshot())
 }
 ready=true;lastActive=lastPing=Date.now()
 document.body.classList.remove('locked')
 $('#gate').hidden=true
 statusText(row.payload?'Betöltve':'Első belépés · töltsd be a személyes mentésedet.')
 if(row.payload)sync()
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
  startSession({revision:row.revision,payload:JSON.parse(text)},true)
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
 if(token){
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
   else startSession(await api('login',{email:email.value,password:pass.value}))
  }catch(error){explain(error)}finally{pass.value='';$('#enter').disabled=false}
 }
 $('#signout').onclick=logout
 $('#retry').onclick=sync
 if(!token)try{startSession(await api('load'))}catch(error){if(error.message!=='401')explain(error)}
}
function expireSession(){
 ready=false;closeRecovery();document.body.classList.add('locked')
 if(dialog.open)dialog.close()
 api('logout').finally(lock)
}
if(online){
 for(const event of ['pointerdown','keydown','scroll','input'])document.addEventListener(event,()=>{
  if(!signedIn())return
  if(Date.now()-lastActive>=3600000){expireSession();return}
  lastActive=Date.now()
  if(lastActive-lastPing>240000){lastPing=lastActive;api('touch').catch(failed)}
 },true)
 setInterval(()=>{if(signedIn()&&Date.now()-lastActive>=3600000)expireSession()},10000)
 window.addEventListener('beforeunload',event=>{
  if(ready&&(saving||saved!==JSON.stringify(snapshot()))){event.preventDefault();event.returnValue=true}
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||online&&!signedIn())return
 if(online&&Date.now()-lastActive>=3600000){expireSession();return}
 if(recovery===null&&today!==localDate(new Date())&&!dialog.open){draw();dailyQuotes()}
})
initCloud()
