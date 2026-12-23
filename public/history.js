// Earlier versions kept by the database. Restoring one is an ordinary save, so the
// database archives the current state first and it can be brought back the same way.
const versionTime=s=>new Date(s).toLocaleString('hu-HU',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Budapest'})
function historyPanel(){
 if(!online)return ''
 return `<section class="backup"><h2>Korábbi változatok</h2><p>A felhő megőrzi a legutóbbi 30 mentett változatot, és az elmúlt 30 nap mindegyikéről az utolsót. Hibás módosítás vagy betöltés után innen visszaléphetsz.</p>
 <button data-history="list">Változatok megjelenítése</button><div id="versions" role="status"></div>
 <small>A korábbi változatok ugyanabban az adatbázisban vannak, ezért a letöltött teljes mentésre továbbra is szükség van.</small></section>`
}
async function listVersions(){
 const place=$('#versions')
 place.innerHTML='<p>Betöltés…</p>'
 try{
  const {versions}=await api('history')
  place.innerHTML=versions.map(v=>`<div class="line"><span>${safe(versionTime(v.saved_at))}<small>${Math.max(1,Math.round(v.bytes/1024))} KB</small></span>${iconButton('restore','Visszaállítás',`data-history="${Number(v.id)}" data-time="${safe(v.saved_at)}"`,versionTime(v.saved_at))}</div>`).join('')||'<p>Még nincs korábbi változat. Az első a következő módosításod után jelenik meg.</p>'
 }catch(error){
  if(error.message==='401')return failed(error)
  place.innerHTML='<p>'+(error.message==='404'?'A korábbi változatok még nincsenek bekapcsolva az adatbázisban.':'A korábbi változatok most nem érhetők el. Próbáld újra később.')+'</p>'
 }
}
const waitForSave='Előbb várd meg, amíg a mostani módosításaid mentődnek.'
async function restoreVersion(id,time){
 if(unsaved())return alert(waitForSave)
 let version
 try{
  const {payload}=await api('version',{id})
  version=validateBackup(JSON.stringify(payload))
 }catch(error){
  if(error.message==='401')return failed(error)
  return alert('Ezt a változatot nem sikerült betölteni.'+(error.at?' Hibás rész: '+error.at+'.':''))
 }
 // The session may have ended or new edits may have been made during the download.
 if(!ready||closing)return
 if(unsaved())return alert(waitForSave)
 if(confirm('Visszaállítod ezt a változatot? '+versionTime(time)+', '+version.entries.length+' tranzakció, '+version.accounts.filter(a=>!a.archived).length+' számla és persely. A mostani állapot is megmarad a korábbi változatok között.'))restoreBackup(version)
}
document.addEventListener('click',event=>{
 const d=event.target.closest('button')?.dataset
 if(d?.history===undefined||dialog.open)return
 if(d.history==='list')listVersions()
 else restoreVersion(Number(d.history),d.time)
})
;(globalThis.loadedParts??=[]).push('0.18.0')
