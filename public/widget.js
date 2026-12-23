// Settings and data of the phone widget. After a save the page sends the few figures that the widget
// shows, but only if the owner has switched the widget on. The widget itself runs in the Scriptable
// app from the code in widget-script.txt.
let widgetOn=null,widgetSent='',widgetCode=''
function widgetSummary(){
 const next=schedules.filter(s=>!s.paused).map(s=>({label:s.label,amount:s.amount,date:occurrences(s,today).at(-1),end:s.end}))
  .filter(s=>!s.end||s.date<=s.end).sort((a,b)=>a.date.localeCompare(b.date))[0]
 return {date:today,limit:targets[0],spent:monthly('expense'),
  today:sum(entries.filter(e=>e.kind==='expense'&&e.date===today).map(e=>e.amount)),
  free:sum(wallet().filter((v,i)=>accounts[i].type!==2)),
  next:next?{label:next.label,amount:next.amount,date:next.date}:null}
}
// A failure is no problem: the next save sends the current figures again.
async function updateWidget(){
 if(widgetOn===false||!ready)return
 const summary=widgetSummary(),text=JSON.stringify(summary)
 if(text===widgetSent)return
 try{
  const {on}=await api('widget',{summary})
  if(widgetOn!==on){widgetOn=on;showWidgetPanel()}
  if(on)widgetSent=text
 }catch{}
}
const widgetKey=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
async function switchWidget(on){
 const status=$('#widgetStatus')
 status.textContent='Egy pillanat…'
 try{
  if(on){
   const script=await fetch('widget-script.txt',{cache:'no-store'})
   if(!script.ok)throw Error('script')
   const code=await script.text(),key=widgetKey()
   const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))].map(n=>n.toString(16).padStart(2,'0')).join('')
   const summary=widgetSummary()
   await api('widget-on',{hash,summary})
   widgetSent=JSON.stringify(summary)
   widgetCode=code.replace('{{ORIGIN}}',location.origin).replace('{{KEY}}',key)
  }else{await api('widget-off');widgetCode='';widgetSent=''}
  widgetOn=on;showWidgetPanel()
 }catch(error){
  if(error.message==='401')return failed(error)
  status.textContent=error.message==='404'?'A widget még nincs bekapcsolva az adatbázisban.':'Most nem sikerült. Próbáld újra később.'
 }
}
async function copyWidgetCode(){
 const status=$('#widgetStatus')
 try{await navigator.clipboard.writeText(widgetCode);status.textContent='Kimásolva. Illeszd be a Scriptable appba.'}
 catch{status.textContent='A másolás nem sikerült. Nyisd meg ezt az oldalt az iPhone-odon, és próbáld ott.'}
}
const widgetBody=()=>widgetCode?`<ol><li>Töltsd le az ingyenes <a href="https://apps.apple.com/app/id1405459188" target="_blank" rel="noopener noreferrer">Scriptable</a> appot.</li><li>Másold ki a kódot az alábbi gombbal.</li><li>A Scriptable-ben a + jellel nyiss új szkriptet, illeszd be a kódot, és nevezd el CaptainFoliónak.</li><li>A kezdőképernyőn tartsd nyomva az üres részt, adj hozzá egy Scriptable widgetet, majd nyomva tartva a szerkesztésénél válaszd ki a CaptainFolio szkriptet.</li></ol>
 <div class="tools"><button class="primary" data-widget="copy">Kód másolása</button><button data-widget="off">Widget kikapcsolása</button></div><small>A kód a widget kulcsát is tartalmazza, ezért ne küldd el senkinek. Csak most látható: később új kódot kérhetsz, és akkor a régi megszűnik.</small>`:
 widgetOn?`<p>A widget be van kapcsolva.</p><div class="tools"><button data-widget="on">Új kód kérése</button><button data-widget="off">Widget kikapcsolása</button></div><small>Új kód kérésekor és kikapcsoláskor a régi widget azonnal elveszíti a hozzáférését.</small>`:
 `<div class="tools"><button class="primary" data-widget="on">Widget bekapcsolása</button></div>`
function showWidgetPanel(){
 const place=page===5?$('#widgetPanel'):null
 if(place)place.innerHTML=widgetBody()
}
function widgetPanel(){
 if(!online)return ''
 return `<section class="backup"><h2>Widget az iPhone-ra</h2><p>A havi kereted állása az app számlapján, a kezdőképernyőn vagy a zárolási képernyőn. A widget csak ezt az öt adatot kapja meg: havi keret, havi kiadás, mai kiadás, szabad egyenleg és a következő rendszeres fizetés.</p><div id="widgetPanel">${widgetBody()}</div><p id="widgetStatus" role="status"></p></section>`
}
document.addEventListener('click',event=>{
 const action=event.target.closest('button')?.dataset.widget
 if(!action||dialog.open)return
 if(action==='copy')copyWidgetCode()
 else if(action==='on')switchWidget(true)
 else if(confirm('Kikapcsolod a widgetet? A telefonodon lévő kód többé nem kap adatot.'))switchWidget(false)
})
;(globalThis.loadedParts??=[]).push('0.23.0')
