const online=location.protocol!=='file:'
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
 saving=true;statusText('Mentés…')
 try{
  const result=await api('save',{revision,payload:JSON.parse(content)})
  revision=result.revision;saved=content;statusText('Mentve')
 }catch(e){failed(e);return}finally{saving=false}
 if(ready&&content!==JSON.stringify(snapshot()))sync()
}
function startSession(row){
 revision=row.revision
 if(row.payload){
  const b=validateBackup(JSON.stringify(row.payload))
  saved=JSON.stringify(row.payload)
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
 ready=false;document.body.classList.add('locked')
 if(dialog.open)dialog.close()
 api('logout').finally(lock)
}
if(online){
 for(const event of ['pointerdown','keydown','scroll','input'])document.addEventListener(event,()=>{
  if(!ready)return
  if(Date.now()-lastActive>=3600000){expireSession();return}
  lastActive=Date.now()
  if(lastActive-lastPing>240000){lastPing=lastActive;api('touch').catch(failed)}
 },true)
 setInterval(()=>{if(ready&&Date.now()-lastActive>=3600000)expireSession()},10000)
 window.addEventListener('beforeunload',event=>{
  if(ready&&(saving||saved!==JSON.stringify(snapshot()))){event.preventDefault();event.returnValue=true}
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||online&&!ready)return
 if(online&&Date.now()-lastActive>=3600000){expireSession();return}
 if(today!==localDate(new Date())&&!dialog.open){draw();dailyQuotes()}
})
initCloud()
