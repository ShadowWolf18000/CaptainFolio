const palette=['#196d66','#bb9247','#526784','#88566d','#64834e']
const shades=['Boróka','Pezsgő','Pala','Szeder','Olíva']
const assetTypes=['Deviza','Részvény','Kötvény','Kriptovaluta','Egyéb']
const assets=[]
function accountName(i){
 const a=accounts[i]
 return a.type===2?accounts[a.parent].name+' · '+a.name+(a.archived?' (archivált)':''):a.name
}
function accountChoice(key,label,current=0,pocketsOnly=false){
 return `<label>${label}<select name="${key}" ${pocketsOnly?'':'required'}>${pocketsOnly?'<option value="">Nincs kiválasztva</option>':''}${accounts.map((a,i)=>(!a.archived||i===current)&&(!pocketsOnly||a.type===2&&!a.archived)?`<option value="${i}" ${i===current?'selected':''}>${safe(accountName(i))}</option>`:'').join('')}</select></label>`
}
// Account indices are reference keys in the existing snapshot format. Never remove
// a referenced pocket. Unreferenced empty pockets can be removed with an index remap.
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
 editor('Persely szerkesztése',textField('Persely neve',pocket.name)+numberField('opening','Nyitóegyenleg',pocket.opening,0)+'<small>A nyitóegyenleg módosítása a teljes előzményre hat. Új pénzmozgáshoz használd a Betét vagy Kivét gombot.</small>',data=>{
  Object.assign(pocket,{name:data.label,opening:+data.opening})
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
  return `<section class="bank">${i===0?`<div class="spread"><h2>${safe(a.name)}</h2><small class="money">${a.last?'•••• '+safe(a.last):'HUF'}</small></div>`:`<div class="plastic" style="--shade:${palette[a.shade]}">
  <div class="spread">${icon(a.type?1:8)}<span>${safe(a.name)}</span><button data-bank="${i}">Szerkesztés</button></div>
  <small>${a.type?'Készpénz':'Számla perselyekkel együtt'}</small><strong class="money">${money(values[i]+held)}</strong>
  <div class="spread"><span class="money">${a.last?'••••　••••　'+safe(a.last):'HUF'}</span><small>${a.type?"Készpénz":"Bankszámla"}</small></div></div>`}
  <div class="line"><span>Szabadon elérhető</span>${signed(values[i])}<button data-move="${i}">Pénzmozgatás ↗</button></div>
  ${a.type?'':`<details open><summary><span>Perselyek <small>(${children.length})</small></span>${amount(held)}</summary>
  ${children.map(p=>`<div class="pocket-row"><div class="spread"><span>${safe(p.name)}</span>${amount(values[p.id])}</div><div class="pocket-actions"><button data-fill="${p.id}" title="Pénz a bankszámláról a perselybe">＋ Betét</button><button data-move="${p.id}" title="Pénz a perselyből a bankszámlára">− Kivét</button><button data-pocketedit="${p.id}">Szerkesztés</button><button class="danger" data-pocketdelete="${p.id}" title="Üres persely megszüntetése">Törlés</button></div></div>`).join('')||'<p class="note">Még nincs persely.</p>'}
  <button class="link" data-pocket="${i}">＋ Új persely</button></details>${accounts.some(p=>p.parent===i&&p.archived)?`<details class="archived"><summary>Archivált perselyek</summary>${accounts.map((p,id)=>p.parent===i&&p.archived?`<div class="line"><span>${safe(p.name)}</span><button data-pocketrestore="${id}">Visszaállítás</button></div>`:'').join('')}</details>`:''}`}</section>`
 }).join('')
 return `${watchPanel(values)}<div class="tools watch-tools"><button data-bank="-1">＋ Számla vagy készpénz</button><button data-asset="-1">＋ Deviza vagy befektetés</button></div>
 <div class="grid portfolio"><div class="stack">${cards}</div><div class="stack">${distribution}
 <section><h2>Devizák és befektetések</h2><p class="note">Árfolyam forintban · Frankfurter, kriptónál Coinbase és Frankfurter. A dátum a devizaárfolyam napja.</p>
 ${assets.map((a,i)=>`<div class="line"><span>${safe(a.name)}<small>${assetTypes[a.type]} · ${a.date} · ${a.code?safe(a.code)+(a.checked===today?'':' (frissítésre vár)'):'kézi'}</small><small class="money">${a.units.toLocaleString('hu-HU',{maximumFractionDigits:10})} × ${money(a.price)}</small></span>${amount(Math.round(a.units*a.price))}<button data-asset="${i}">Módosítás</button><button data-feature="sale${i}">Eladás</button></div>`).join('')}
 <button class="link" data-asset="-1">＋ Eszköz hozzáadása</button></section></div></div>`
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
 dialog.showModal()
}
function bankEditor(i){
 const a=accounts[i]||{name:'',type:0,shade:0,last:''}
 editor(i<0?'Új számla':'Számla szerkesztése',textField('Elnevezés',a.name)+
 (i<0?choice('type','Típus',['Bankszámla','Készpénz'],0):'')+numberField('opening','Nyitóösszeg perselyek nélkül',a.opening||0,0)+'<small>A nyitóösszeg módosítása a teljes előzményre hat.</small>'+
 choice('shade','Kártya színe',shades,a.shade)+
 `<label>Számlaszám utolsó négy jegye (opcionális)<input name="last" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${safe(a.last)}"></label>`,d=>{
  if(i<0){if(accounts.length>=500)return 'Legfeljebb 500 számlát lehet felvenni.';a.type=+d.type;a.opening=+d.opening;accounts.push(a)}
  Object.assign(a,{name:d.label,opening:+d.opening,shade:+d.shade,last:a.type?'':d.last})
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
 if(d.bank!==undefined)return bankEditor(+d.bank)
 if(d.asset!==undefined)return assetEditor(+d.asset)
 if(d.pocketedit!==undefined)return pocketEditor(+d.pocketedit)
 if(d.pocketdelete!==undefined)return confirmPocketRemoval(+d.pocketdelete)
 if(d.pocketrestore!==undefined){const a=accounts[+d.pocketrestore];if(a?.type===2){a.archived=false;draw()}return}
 if(d.pocket!==undefined)return editor('Új persely',textField('Elnevezés')+'<p>Az új persely üresen indul. Feltöltéskor ugyanennyivel csökken a szabad egyenleg.</p>',data=>{
  if(accounts.length>=500)return 'Legfeljebb 500 számlát lehet felvenni.'
  accounts.push({type:2,name:data.label,opening:0,parent:+d.pocket})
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

// A shared continuous scale reaches its midpoint at 100,000 HUF.
function watchScale(value){
 const positive=Math.max(0,value)
 return positive/(positive+100000)
}
function watchTrack(value,mini=false){
 const fraction=watchScale(value)
 const angle=-138+276*fraction
 const point=(deg,r)=>[210+r*Math.sin(deg*Math.PI/180),210-r*Math.cos(deg*Math.PI/180)].map(n=>n.toFixed(2)).join(' ')
 const arc=(end,r)=>'M'+point(-138,r)+' A'+r+' '+r+' 0 '+(end>42?1:0)+' 1 '+point(end,r)
 const ticks=mini?24:72
 let marks=''
 for(let i=0;i<=ticks;i++){
  const deg=-138+276*i/ticks,major=i%6===0
  marks+='<path d="M'+point(deg,174)+'L'+point(deg,major?157:167)+'" stroke-width="'+(mini?5:major?3:1.6)+'" opacity="'+(major?.85:.45)+'"/>'
 }
 return `<svg viewBox="0 0 420 420" class="watch-track money" aria-hidden="true">
 <g fill="none" stroke="currentColor">
 <circle cx="210" cy="210" r="205" opacity=".32" stroke-width="2"/>
 <circle cx="210" cy="210" r="199" opacity=".18"/>
 <circle cx="210" cy="210" r="151" opacity=".15" stroke-width="1.5"/>
 <path d="${arc(138,186)}" stroke-width="${mini?16:9}" opacity=".14" stroke-linecap="round"/>
 <path d="${arc(angle,186)}" stroke="var(--accent)" stroke-width="${mini?16:9}" stroke-linecap="round" opacity="${fraction?1:0}"/>
 ${marks}</g>
 <g transform="rotate(${angle} 210 210)" fill="var(--accent)"><path d="M210 11 L${mini?226:219} 59 L210 53 L${mini?194:201} 59 Z"/><circle cx="210" cy="24" r="${mini?10:5}" fill="var(--paper)" stroke="var(--accent)" stroke-width="3"/></g></svg>`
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
function watchSlot(id,slot,values){
 const title=id===null?'Új persely':accounts[id].name
 const value=id===null?0:values[id]
 return `<button type="button" class="subwatch slot-${slot}" data-slot="${slot}" title="${safe(title)} · Kattints a választáshoz vagy húzd át egy másik helyre">
 ${watchTrack(value,true)}<span>${safe(title)}</span><strong class="money" style="--digits:${money(value).length}">${id===null?'＋':money(value)}</strong></button>`
}
function watchFace(id,values){
 const bank=id===0,a=accounts[id]
 const held=bank?sum(availablePockets().map(i=>values[i])):0
 const value=values[id]+held
 const flows=['income','expense'].map(kind=>sum(entries.filter(e=>e.account===id&&e.kind===kind&&e.date.startsWith(month)).map(e=>e.amount)))
 return `<article class="watch-unit ${bank?'primary-watch':'cash-watch'}">
 <div class="watch-face">${watchTrack(value)}
 <div class="watch-title">${icon(bank?8:1)}<h2 title="${safe(a.name)}">${safe(a.name)}</h2></div>
 <div class="watch-value"><strong class="money" style="--digits:${money(value).length}">${money(value)}</strong>
 <small>${bank?'Perselyekkel együtt':'Készpénzegyenleg'}</small></div>
 ${bank?watchSlots(values).map((p,i)=>watchSlot(p,i,values)).join(''):`<div class="cash-flows">${flows.map((v,i)=>`<div class="flow-watch">${watchTrack(v,true)}<span>${i?'Havi kiadás':'Havi bevétel'}</span><strong class="money" style="--digits:${money(v).length}">${money(v)}</strong></div>`).join('')}</div>`}
 </div>
 <div class="watch-actions"><button data-move="${id}">Pénzmozgatás ↗</button><button data-bank="${id}">Szerkesztés</button></div>
 </article>`
}
function watchPanel(values){
 return `<section class="watch-panel"><div class="watch-pair">${watchFace(0,values)}${watchFace(1,values)}</div>
 <details class="watch-help"><summary>Mutatók és perselyek beállítása</summary>
 <p>A skála bal alul indul, 100 000 Ft-nál ér felülre, nagyobb összegeknél fokozatosan közelít a jobb alsó végponthoz. Negatív egyenlegnél a mutató a kezdőponton marad.</p>
 <p>Alapból a főszámla három legnagyobb perselye látszik. Kattints egy kis számlapra a választáshoz, vagy húzd egy másikra a cseréhez. A sorrend módosítása csak a megjelenítést érinti.</p>
 <button data-auto-watch>Automatikus sorrend visszaállítása</button></details></section>`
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
 editor('Persely kiválasztása',choice('pin','Megjelenített persely',ids.map(id=>accounts[id].name),ids.indexOf(current))+'<small>Ha a kiválasztott persely már látszik, a két mutató helyet cserél.</small>',data=>{assignWatch(slot,ids[+data.pin])})
}
function swapWatch(from,to){
 const slots=watchSlots(wallet())
 if(from===to||slots[from]===null)return
 ;[slots[from],slots[to]]=[slots[to],slots[from]]
 preferences.watchPins=slots
 draw()
}
function bindWatches(){
 const panel=$('.primary-watch')
 if(!panel?.querySelectorAll)return
 const buttons=[...panel.querySelectorAll('[data-slot]')]
 const reset=$('[data-auto-watch]')
 reset.onclick=()=>{preferences.watchPins=null;draw()}
 for(const button of buttons){
  const from=+button.dataset.slot
  let drag=null
  button.onclick=()=>editWatch(from)
  button.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||watchSlots(wallet())[from]===null)return
   button.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,active:false}
  }
  button.onpointermove=e=>{
   if(!drag)return
   const x=e.clientX-drag.x,y=e.clientY-drag.y
   if(!drag.active&&Math.hypot(x,y)<6)return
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
     const other=i===to?from:to
     $('.slot-'+i)?.animate?.([{translate:(rects[other].x-rects[i].x)+'px '+(rects[other].y-rects[i].y)+'px'},{translate:'0 0'}],{duration:280,easing:'ease-out'})
    }
   }
  }
 }
}
