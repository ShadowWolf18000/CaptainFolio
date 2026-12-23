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
  if(a.type===2)return ''
  const children=accounts.map((p,id)=>({...p,id})).filter(p=>p.parent===i&&!p.archived)
  const held=sum(children.map(p=>values[p.id]))
  return `<section class="bank"><div class="plastic" style="--shade:${palette[a.shade]}">
  <div class="spread">${icon(a.type?1:8)}<span>${safe(a.name)}</span><button data-bank="${i}">Szerkesztés</button></div>
  <small>${a.type?'Készpénz':'Számla perselyekkel együtt'}</small><strong class="money">${money(values[i]+held)}</strong>
  <div class="spread"><span class="money">${a.last?'••••　••••　'+safe(a.last):'HUF'}</span><small>${a.type?"Készpénz":"Bankszámla"}</small></div></div>
  <div class="line"><span>Szabadon elérhető</span>${signed(values[i])}<button data-move="${i}">Pénzmozgatás ↗</button></div>
  ${a.type?'':`<details open><summary><span>Perselyek <small>(${children.length})</small></span>${amount(held)}</summary>
  ${children.map(p=>`<div class="pocket-row"><div class="spread"><span>${safe(p.name)}</span>${amount(values[p.id])}</div><div class="pocket-actions"><button data-fill="${p.id}" title="Pénz a bankszámláról a perselybe">＋ Betét</button><button data-move="${p.id}" title="Pénz a perselyből a bankszámlára">− Kivét</button><button data-pocketedit="${p.id}">Szerkesztés</button><button class="danger" data-pocketdelete="${p.id}" title="Üres persely megszüntetése">Törlés</button></div></div>`).join('')||'<p class="note">Még nincs persely.</p>'}
  <button class="link" data-pocket="${i}">＋ Új persely</button></details>${accounts.some(p=>p.parent===i&&p.archived)?`<details class="archived"><summary>Archivált perselyek</summary>${accounts.map((p,id)=>p.parent===i&&p.archived?`<div class="line"><span>${safe(p.name)}</span><button data-pocketrestore="${id}">Visszaállítás</button></div>`:'').join('')}</details>`:''}`}</section>`
 }).join('')
 return `<div class="tools"><button data-bank="-1">＋ Számla vagy készpénz</button><button data-asset="-1">＋ Deviza vagy befektetés</button></div>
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
