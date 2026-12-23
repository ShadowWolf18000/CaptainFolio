const palette=['#a83f28','#c79a62','#7d5238','#6f8a6a','#8b7d72']
const shades=['Tégla','Homok','Dió','Zsálya','Kő']
const assetTypes=['Deviza','Részvény','Kötvény','Kriptovaluta','Egyéb']
const assets=[]
function accountName(i){
 const a=accounts[i]
 return a.type===2?accounts[a.parent].name+' · '+a.name+(a.archived?' (archivált)':''):a.name
}
function accountChoice(key,label,current=0,pocketsOnly=false){
 return `<label>${label}<select name="${key}" ${pocketsOnly?'':'required'}>${pocketsOnly?'<option value="">Nincs kiválasztva</option>':''}${accounts.map((a,i)=>(!a.archived||i===current)&&(!pocketsOnly||a.type===2&&!a.archived)?`<option value="${i}" ${i===current?'selected':''}>${safe(accountName(i))}</option>`:'').join('')}</select></label>`
}
// Records in memory point to accounts by position (see pack in backup.js). Never remove a
// referenced pocket. Removing an unreferenced empty one moves the later positions.
function pocketRemoval(id){
 const a=accounts[id]
 if(!a||a.type!==2||a.archived)return 'invalid'
 if(wallet()[id]!==0)return 'balance'
 if(schedules.some(s=>s.account===id)||queue.some(e=>e.account===id&&!e.status))return 'scheduled'
 const referenced=[...entries,...trash,...queue].some(e=>e.account===id||e.kind==='transfer'&&e.target===id)
 return referenced?'archive':'delete'
}
function removePocket(id){
 const action=pocketRemoval(id)
 if(!['archive','delete'].includes(action))return false
 if(preferences.watchPins)preferences.watchPins=preferences.watchPins.map(i=>i===id?null:action==="delete"&&i>id?i-1:i)
 preferences.goalAccounts=preferences.goalAccounts.map(i=>i===id?null:i===null||action==='archive'?i:i>id?i-1:i)
 if(action==='archive'){accounts[id].archived=true;return true}
 const shift=i=>i>id?i-1:i
 accounts.splice(id,1)
 for(const a of accounts)if(a.type===2)a.parent=shift(a.parent)
 for(const item of [...entries,...trash,...queue,...schedules]){
  item.account=shift(item.account)
  // Older non-transfer entries may carry an unused target field.
  if(item.target!==undefined&&item.target!==null)item.target=item.target===id?(item.kind==='transfer'?item.target:0):shift(item.target)
 }
 return true
}
function pocketEditor(id){
 const pocket=accounts[id]
 if(!pocket||pocket.type!==2||pocket.archived)return
 editor('Persely szerkesztése',textField('Persely neve',pocket.name)+iconField(pocket.icon)+numberField('opening','Nyitóegyenleg',pocket.opening,0)+goalField(accountGoal(id))+'<small>A nyitóegyenleg módosítása a teljes előzményre hat. Új pénzmozgáshoz használd a Betét vagy Kivét gombot.</small>',data=>{
  Object.assign(pocket,{name:data.label,opening:+data.opening})
  setAccountGoal(id,+data.goal);setPocketIcon(id,data.icon)
 })
}
function confirmPocketRemoval(id){
 const action=pocketRemoval(id),a=accounts[id]
 if(action==='balance')return alert('Előbb mozgasd át a persely teljes egyenlegét a bankszámlára. Csak üres persely szüntethető meg.')
 if(action==='scheduled')return alert('Ehhez a perselyhez rendszeres fizetés vagy függő tétel tartozik. Előbb válassz másik számlát ezeknél.')
 if(!['archive','delete'].includes(action))return
 const message=action==='archive'?'A korábbi tranzakciók miatt archiváljuk. Eltűnik az aktív számlák közül, de az előzményei megmaradnak, és visszaállíthatod.':'Az üres, még nem használt persely végleg törlődik.'
 if(confirm(a.name+' megszüntetése? '+message)){removePocket(id);draw()}
}
function allocation(values){
 const parts=[0,0,0,0]
 values.forEach((v,i)=>parts[accounts[i].type]+=v)
 parts[3]=assetValue()
 return parts
}
const assetValue=()=>sum(assets.map(a=>Math.round(a.units*a.price)))
function accountPanel(values){
 const parts=allocation(values),positive=sum(parts.map(n=>Math.max(0,n)))
 let offset=0
 const ring=parts.map((n,i)=>{
  const fraction=Math.max(0,n)/(positive||1)*100
  const segment=`<circle cx="80" cy="80" r="64" pathLength="100" stroke="${palette[i]}" stroke-dasharray="${fraction} 100" stroke-dashoffset="${-offset}"/>`
  offset+=fraction
  return segment
 }).join('')
 const distribution=`<section><h2>Vagyonmegoszlás</h2>
 <div class="distribution-ring"><svg class="ring money" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="77" fill="none" stroke="var(--line)"/><circle cx="80" cy="80" r="51" fill="var(--surface)" stroke="var(--line)"/><g fill="none" stroke-width="12" transform="rotate(-90 80 80)"><circle cx="80" cy="80" r="64" stroke="var(--line)"/>${ring}</g>
 <text x="80" y="76" text-anchor="middle" fill="var(--muted)" font-size="10">Nettó vagyon</text>
 <text x="80" y="94" text-anchor="middle" fill="currentColor" font-size="11">${money(sum(parts)-debtTotal())}</text></svg></div>
 ${['Bank · szabad','Készpénz','Perselyek','Befektetések és deviza'].map((name,i)=>`<div class="line"><u style="background:${palette[i]}"></u><span>${name}</span>${amount(parts[i])}</div>`).join('')}
 ${parts.some(n=>n<0)?'<small>A kördiagram csak a pozitív kategóriákat ábrázolja.</small>':''}</section>`
 const cards=accounts.map((a,i)=>{
  if(a.type===2||i===1)return ''
  const children=accounts.map((p,id)=>({...p,id})).filter(p=>p.parent===i&&!p.archived)
  const held=sum(children.map(p=>values[p.id]))
  const edit=iconButton('edit','Szerkesztés',`data-bank="${i}"`,a.name),panel=`<section class="bank">${i===0?accountHead(a.name,a.last?'Forintszámla · <span class="money">•••• '+safe(a.last)+'</span>':'Forintszámla'):cornered(`<div class="plastic" style="--shade:${palette[a.shade]}">
  <div class="spread">${icon(a.type?1:8)}<span>${safe(a.name)}</span></div>
  <small>${a.type?'Készpénz':'Számla perselyekkel együtt'}</small><strong class="money">${money(values[i]+held)}</strong>
  <div class="spread"><span class="money">${a.last?'••••　••••　'+safe(a.last):'Forint'}</span><small>${a.type?"Készpénz":"Bankszámla"}</small></div></div>`,edit)}
  <div class="line"><span>Szabadon elérhető</span>${signed(values[i])}${iconButton('move','Pénzmozgatás',`data-move="${i}"`,a.name)}</div>
  ${a.type?'':`<details open><summary><span>Perselyek <small>(${children.length})</small></span>${amount(held)}</summary>
  ${children.map(p=>`<div class="pocket-row"><div class="spread">${pocketBadge(p)}<span>${safe(p.name)}</span>${amount(values[p.id])}</div><div class="pocket-actions">${iconButton('deposit','Betét a perselybe',`data-fill="${p.id}"`,p.name)}${iconButton('withdraw','Kivét a perselyből',`data-move="${p.id}"`,p.name)}${iconButton('edit','Szerkesztés',`data-pocketedit="${p.id}"`,p.name)}${iconButton('trash','Persely megszüntetése',`data-pocketdelete="${p.id}"`,p.name)}</div></div>`).join('')||'<p class="note">Még nincs persely.</p>'}</details>${accounts.some(p=>p.parent===i&&p.archived)?`<details class="archived"><summary>Archivált perselyek</summary>${accounts.map((p,id)=>p.parent===i&&p.archived?`<div class="line"><span>${safe(p.name)}</span>${iconButton('restore','Visszaállítás',`data-pocketrestore="${id}"`,p.name)}</div>`:'').join('')}</details>`:''}`}</section>`
  return a.type&&i?panel:cornered(panel,i===0?edit:'',addButton('Új persely',`data-pocket="${i}"`,a.name))
 }).join('')
 return `${watchPanel(values)}<div class="tools watch-tools"><button data-move="0">${uiIcon('move')}Pénzmozgatás</button><button data-bank="-1">+ Számla vagy készpénz</button><button data-asset="-1">+ Deviza vagy befektetés</button></div>
 <div class="grid portfolio"><div class="stack">${cards}${cashPanel(values[1])}</div><div class="stack">${distribution}
 ${cornered(`<section><h2>Devizák és befektetések</h2><p class="note">Árfolyam forintban · Frankfurter, kriptónál Coinbase és Frankfurter. A dátum a devizaárfolyam napja.</p>
 ${assets.map((a,i)=>`<div class="line"><span>${safe(a.name)}<small>${assetTypes[a.type]} · ${a.date} · ${a.code?safe(a.code)+(a.checked===today?'':' (frissítésre vár)'):'kézi'}</small><small class="money">${a.units.toLocaleString('hu-HU',{maximumFractionDigits:10})} × ${money(a.price)}</small></span>${amount(Math.round(a.units*a.price))}<span class="act-group">${iconButton('edit','Módosítás',`data-asset="${i}"`,a.name)}${iconButton('sell','Eladás',`data-feature="sale${i}"`,a.name)}</span></div>`).join('')}</section>`,'',addButton('Eszköz hozzáadása','data-asset="-1"'))}</div></div>`
}
const textField=(label,value='')=>`<label>${label}<input required maxlength="60" name="label" value="${safe(value)}"></label>`
function choice(name,label,items,current){
 return `<label>${label}<select name="${name}">${items.map((s,i)=>`<option value="${i}" ${i===current?'selected':''}>${safe(s)}</option>`).join('')}</select></label>`
}
function editor(title,body,save){
 $('#fields').innerHTML='<h2>'+title+'</h2>'+body
 const error=$('[role=alert]')
 error.textContent=''
 form.onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form))
  if(data.label!==undefined&&!(data.label=data.label.trim())){error.textContent='Adj meg egy nevet.';return}
  const message=save(data)
  if(message){error.textContent=message;return}
  dialog.close();draw()
 }
 showDialog()
}
function bankEditor(i){
 const a=accounts[i]||{name:'',type:0,shade:0,last:''}
 editor(i<0?'Új számla':'Számla szerkesztése',textField('Elnevezés',a.name)+
 (i<0?choice('type','Típus',['Bankszámla','Készpénz'],0):'')+numberField('opening','Nyitóösszeg perselyek nélkül',a.opening||0,0)+goalField(i<0?0:accountGoal(i))+'<small>A nyitóösszeg módosítása a teljes előzményre hat.</small>'+
 choice('shade','Kártya színe',shades,a.shade)+
 `<label>Számlaszám utolsó négy jegye (opcionális)<input name="last" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${safe(a.last)}"></label>`,d=>{
  if(i<0){if(accounts.length>=500)return 'Legfeljebb 500 számlát lehet felvenni.';a.type=+d.type;a.opening=+d.opening;accounts.push(a)}
  Object.assign(a,{name:d.label,opening:+d.opening,shade:+d.shade,last:a.type?'':d.last})
  setAccountGoal(accounts.indexOf(a),+d.goal)
 })
}
function assetEditor(i){
 const a=assets[i]||{type:0,name:'',units:1,price:1}
 const input=(key,label)=>`<label>${label}<input type="number" step="any" required min="0" max="1000000000000" name="${key}" value="${a[key]}"></label>`
 editor('Eszköz értékelése',choice('type','Típus',assetTypes,a.type)+textField('Megnevezés vagy kód',a.name)+input('units','Mennyiség')+input('price','Kézi vagy induló egységár forintban')+choice('quote','Árfolyam',codes.map(c=>c||'Kézi'),Math.max(0,codes.indexOf(a.code)))+'<small>Eladáshoz használd az Eladás gombot. Az átértékelés önmagában nem módosítja a bankszámlát.</small>',d=>{
  if(+d.price<=0||d.units*d.price>1e13)return 'Ellenőrizd a mennyiséget és az egységárat.'
  const item={code:codes[+d.quote],type:+d.type,name:d.label,units:+d.units,price:+d.price,date:today}
  if(i<0)assets.push(item);else assets[i]=item
  if(item.code)dailyQuotes()
 })
}
function portfolioAction(d){
 if(d.goal!==undefined)return goalEditor(d.goal)
 if(d.bank!==undefined)return bankEditor(+d.bank)
 if(d.asset!==undefined)return assetEditor(+d.asset)
 if(d.pocketedit!==undefined)return pocketEditor(+d.pocketedit)
 if(d.pocketdelete!==undefined)return confirmPocketRemoval(+d.pocketdelete)
 if(d.pocketrestore!==undefined){const a=accounts[+d.pocketrestore];if(a?.type===2){a.archived=false;draw()}return}
 if(d.pocket!==undefined)return editor('Új persely',textField('Elnevezés')+iconField()+'<p>Az új persely üresen indul. Feltöltéskor ugyanennyivel csökken a szabad egyenleg.</p>',data=>{
  if(accounts.length>=500)return 'Legfeljebb 500 számlát lehet felvenni.'
  accounts.push({type:2,name:data.label,opening:0,parent:+d.pocket})
  setPocketIcon(accounts.length-1,data.icon)
 })
 const id=+(d.fill??d.move),parent=accounts[id].parent
 openForm('entry')
 const f=form.elements
 f.kind.value='transfer';f.kind.onchange()
 f.account.value=d.fill!==undefined?parent:id
 f.target.value=d.fill!==undefined?id:parent??accounts.findIndex((a,i)=>i!==id&&!a.archived)
 f.label.value=parent===undefined?'':(d.fill!==undefined?'Betét · ':'Kivét · ')+accounts[id].name.slice(0,51)
 $('#fields h2').textContent=parent===undefined?'Pénzmozgatás':d.fill!==undefined?'Betét a perselybe':'Kivét a perselyből'
}

// Goals. The two pockets of the overview gauges keep their goal in "targets", every other
// account keeps it on its own record. Zero means that there is no goal.
function accountGoal(id){
 const linked=preferences.goalAccounts.indexOf(id)
 return linked<0?accounts[id].goal||0:targets[linked+1]
}
function setAccountGoal(id,goal){
 preferences.goalAccounts.forEach((linked,i)=>{
  if(linked!==id)return
  if(goal)targets[i+1]=goal
  else preferences.goalAccounts[i]=null
 })
 if(goal)accounts[id].goal=goal
 else delete accounts[id].goal
}
const progress=(value,goal)=>goal?Math.max(0,Math.min(1,value/goal)):0
const goalField=goal=>numberField('goal','Cél, 0 ha nincs',goal,0)
const goalText=(value,goal)=>goal?Math.round(value/goal*100)+'%<span class="goal-sum"> · cél\u00a0'+money(goal).replace(' Ft','\u00a0Ft')+'</span>':'+ Cél megadása'
function goalEditor(id){
 if(id==='wealth')return editor('Nettó vagyon célja',goalField(preferences.wealthGoal||0)+'<small>A középső számlap mutatója azt jelzi, hol tartasz ehhez képest.</small>',data=>{preferences.wealthGoal=+data.goal||null})
 editor(safe(accounts[id].name)+' célja',goalField(accountGoal(+id))+(+id===0?'<small>A perselyekkel együtt számított egyenleghez mérjük.</small>':''),data=>setAccountGoal(+id,+data.goal))
}
// Dial geometry, shared by the shader and the text above it. A dial is x, y (upwards) and radius;
// later dials lie on top. Only the cases overlap, so every scale stays whole.
// A box is width, height and the height of its middle.
const dialScenes={
 wealth:{box:[2.9,2.04,-.11],dials:[[0,.1,.8],[-1.005,-.495,.44],[1.005,-.495,.44],[-.443,-.78,.23],[0,-.885,.23],[.443,-.78,.23]]},
 gauge:{box:[.78,.78,0],dials:[[0,0,.36]]}
}
// Position of one dial as CSS variables, in percent of its stage.
function seatStyle(scene,index){
 const {box:[w,h,middle],dials}=dialScenes[scene],[x,y,r]=dials[index]
 return [['x',(x-r+w/2)/w],['y',(h/2-(y+r-middle))/h],['d',2*r/w]].map(([key,value])=>'--'+key+':'+(value*100).toFixed(3)+'%').join(';')
}
function dialCanvas(scene,items,key=''){
 return `<canvas class="dials3d" aria-hidden="true" data-scene="${scene}" data-key="${key}" data-fills="${items.map(item=>item.fill.toFixed(4))}"></canvas>`
}
// The plain arc for browsers without WebGL.
function plainArc(fill){
 const point=share=>(50+36*Math.sin(share*Math.PI*2)).toFixed(2)+' '+(50-36*Math.cos(share*Math.PI*2)).toFixed(2)
 return `<svg class="plain-arc" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke-width="2"><circle cx="50" cy="50" r="36" stroke="#1c151222"/>${fill?`<path d="M${point(0)}${[1,2].map(n=>' A36 36 0 0 1 '+point(n*fill/2)).join('')}" stroke="#a83f28"/>`:''}</g></svg>`
}
function availablePockets(){
 return accounts.flatMap((a,i)=>a.type===2&&a.parent===0&&!a.archived?[i]:[])
}
function watchSlots(values){
 const ids=availablePockets().sort((a,b)=>values[b]-values[a]||a-b)
 const pins=preferences.watchPins||[]
 const free=ids.filter(id=>!pins.includes(id))
 const result=[0,1,2].map(i=>ids.includes(pins[i])?pins[i]:null)
 for(const i of [0,1,2])if(result[i]===null&&free.length)result[i]=free.shift()
 return result
}
const digits=text=>`style="--digits:${text.length}"`
function mainDial(index,item,scene='wealth'){
 return `<div class="face ${index?'':'wealth-face'}" style="${seatStyle(scene,index)}">${plainArc(item.fill)}
 <div class="face-text"><h2>${safe(item.name)}</h2><strong class="money" ${digits(money(item.value))}>${money(item.value)}</strong>
 <button type="button" class="link goal-link" data-goal="${item.key}" title="${safe(item.name)} · cél módosítása"><span class="money">${goalText(item.value,item.goal)}</span></button></div></div>`
}
function pocketDial(slot,item){
 const title=item.id===null?'Új persely':accounts[item.id].name
 const text=item.id===null?'+':money(item.value)
 const hint=item.id===null?'Új persely létrehozása':title+' · '+(item.goal?'':'nincs cél · ')+'kattints a módosításhoz, vagy húzd át egy másik helyre'
 return `<button type="button" class="face pocket-face slot-${slot}" style="${seatStyle('wealth',slot+3)}" data-slot="${slot}" title="${safe(hint)}">${plainArc(item.fill)}
 <span class="face-text">${accounts[item.id]?.icon?pocketIcon(accounts[item.id].icon):''}<span class="face-name">${safe(title)}</span><strong class="money" ${digits(text)}>${text}</strong></span></button>`
}
// Phones get the net worth dial alone, the two main accounts as rows and the pockets as tiles, each
// with a small dial of its own. The text stands beside the small dials, where it has room.
function smallDial(item,mark){
 return `<div class="stage small-dial" aria-hidden="true">${dialCanvas('gauge',[item],'small-'+(item.key??'slot'+item.slot))}<div class="face" style="${seatStyle('gauge',0)}">${plainArc(item.fill)}<span class="face-text">${mark}</span></div></div>`
}
function smallWatch(main,pockets){
 const [wealth,...rest]=main
 return `<div class="watch-small"><div class="stage small-wealth">${dialCanvas('gauge',[wealth],'small-wealth')}${mainDial(0,wealth,'gauge')}</div>
 ${rest.map(item=>`<section class="dial-row">${smallDial(item,icon(item.key===0?8:1))}<div><h2>${safe(item.name)}</h2><button type="button" class="link goal-link" data-goal="${item.key}" title="${safe(item.name)} · cél módosítása"><span class="money">${goalText(item.value,item.goal)}</span></button></div><strong class="money" ${digits(money(item.value))}>${money(item.value)}</strong></section>`).join('')}
 <div class="dial-tiles">${pockets.map((item,slot)=>{
  const pocket=accounts[item.id]
  return `<button type="button" class="dial-tile slot-${slot}" data-slot="${slot}">${smallDial({...item,slot},pocket?pocketIcon(pocket.icon):'+')}<span>${safe(pocket?.name||'Új persely')}</span>${pocket?`<strong class="money" ${digits(money(item.value))}>${money(item.value)}</strong><small>${item.goal?Math.round(item.value/item.goal*100)+'%':'nincs cél'}</small>`:'<small>Létrehozás</small>'}</button>`
 }).join('')}</div></div>`
}
function watchPanel(values){
 const held=sum(availablePockets().map(i=>values[i]))
 const main=[
  {key:'wealth',name:'Nettó vagyon',value:sum(values)+assetValue()-debtTotal(),goal:preferences.wealthGoal||0},
  {key:0,name:accounts[0].name,value:values[0]+held,goal:accountGoal(0)},
  {key:1,name:accounts[1].name,value:values[1],goal:accountGoal(1)}
 ]
 const pockets=watchSlots(values).map((id,slot)=>({id,value:id===null?0:values[id],goal:id===null?0:accountGoal(id)}))
 const items=[...main,...pockets]
 for(const item of items)item.fill=progress(item.value,item.goal)
 return `<div class="watch-panel"><div class="stage wealth-stage">${dialCanvas('wealth',items)}${main.map((item,i)=>mainDial(i,item)).join('')}${pockets.map((item,i)=>pocketDial(i,item)).join('')}</div>${smallWatch(main,pockets)}</div>
 <details class="watch-help"><summary>Mutatók és perselyek beállítása</summary>
 <p>A mutató azt jelzi, hol tartasz a megadott célhoz képest: 12-nél indul, és egy teljes kör a cél elérése. Cél nélkül nincs mutató. A célt a számlapon lévő feliratra, perselynél magára a kis számlapra kattintva állíthatod be.</p>
 <p>Alapból a főszámla három legnagyobb perselye látszik. Kattints egy kis számlapra a választáshoz, vagy húzd egy másikra a cseréhez. A sorrend módosítása csak a megjelenítést érinti.</p>
 <button data-auto-watch>Automatikus sorrend visszaállítása</button></details>`
}
const accountHead=(name,kind)=>`<div class="account-head"><h2>${safe(name)}</h2><small>${kind}</small></div>`
function cashPanel(value){
 const flow=kind=>sum(entries.filter(e=>e.account===1&&e.kind===kind&&e.date.startsWith(month)).map(e=>e.amount))
 return cornered(`<section class="bank">${accountHead(accounts[1].name,'Készpénz forintban')}
 <div class="line"><span>Egyenleg</span>${signed(value)}${iconButton('move','Pénzmozgatás','data-move="1"',accounts[1].name)}</div>
 <div class="line"><span>Bevétel ebben a hónapban</span>${amount(flow('income'),'pos')}</div><div class="line"><span>Kiadás ebben a hónapban</span>${amount(-flow('expense'),'neg')}</div></section>`,iconButton('edit','Szerkesztés','data-bank="1"',accounts[1].name))
}
function assignWatch(slot,id){
 const slots=watchSlots(wallet()),other=slots.indexOf(id)
 if(other!==-1)slots[other]=slots[slot]
 slots[slot]=id
 preferences.watchPins=slots
}
function editWatch(slot){
 const ids=availablePockets(),current=watchSlots(wallet())[slot]
 if(current===null)return portfolioAction({pocket:'0'})
 editor('Persely kiválasztása',choice('pin','Megjelenített persely',ids.map(id=>accounts[id].name),ids.indexOf(current))+iconField(accounts[current].icon)+goalField(accountGoal(current))+'<small>Ha a kiválasztott persely már látszik, a két mutató helyet cserél.</small>',data=>{
  const id=ids[+data.pin]
  if(id!==current)assignWatch(slot,id)
  setAccountGoal(id,+data.goal);setPocketIcon(id,data.icon)
 })
 const {pin,goal}=form.elements
 pin.onchange=()=>{const id=ids[+pin.value];goal.value=accountGoal(id);form.elements.icon.value=accounts[id].icon||''}
}
function swapWatch(from,to){
 const slots=watchSlots(wallet())
 if(from===to||slots[from]===null)return
 ;[slots[from],slots[to]]=[slots[to],slots[from]]
 preferences.watchPins=slots
 draw()
}
function bindWatches(){
 for(const name of ['.wealth-stage','.watch-small'])bindWatchPanel(name)
}
function bindWatchPanel(name){
 const panel=$(name)
 if(!panel?.querySelectorAll)return
 const buttons=[...panel.querySelectorAll('[data-slot]')]
 const reset=$('#view [data-auto-watch]')
 reset.onclick=()=>{preferences.watchPins=null;draw()}
 for(const button of buttons){
  const from=+button.dataset.slot
  let drag=null
  button.onclick=()=>editWatch(from)
  button.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||watchSlots(wallet())[from]===null)return
   button.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,active:false,time:e.timeStamp}
  }
  button.onpointermove=e=>{
   if(!drag)return
   const x=e.clientX-drag.x,y=e.clientY-drag.y
   if(!drag.active&&Math.hypot(x,y)<6)return
   // A finger picks a pocket up by resting on it first. A quick one turns the page or scrolls.
   if(!drag.active&&e.pointerType==='touch'&&e.timeStamp-drag.time<300){drag=null;return}
   drag.active=true
   button.classList.add('moving')
   button.style.translate=x+'px '+y+'px'
   for(const target of buttons){
    if(target===button)continue
    const box=target.getBoundingClientRect()
    target.classList.toggle('drop-here',Math.hypot(e.clientX-box.x-box.width/2,e.clientY-box.y-box.height/2)<box.width*.6)
   }
  }
  button.onpointercancel=button.onlostpointercapture=button.onpointerup=e=>{
   if(!drag)return
   const active=drag.active
   drag=null
   const to=buttons.findIndex(b=>b.classList.contains('drop-here'))
   buttons.forEach(b=>b.classList.remove('moving','drop-here'))
   button.style.translate=''
   if(!active||e.type!=='pointerup')return
   button.onclick=null
   setTimeout(()=>button.onclick=()=>editWatch(from),0)
   if(to<0)return
   const rects=buttons.map(b=>b.getBoundingClientRect())
   swapWatch(from,to)
   if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const i of [from,to]){
     const start=rects[i===to?from:to],end=rects[i]
     $(name+' .slot-'+i)?.animate?.([{transform:`translate(${start.x-end.x+(start.width-end.width)/2}px,${start.y-end.y+(start.height-end.height)/2}px)`},{transform:'none'}],{duration:380,easing:'cubic-bezier(.22,.7,.25,1)'})
    }
   }
  }
 }
}
;(globalThis.loadedParts??=[]).push('0.29.0')
