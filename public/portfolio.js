const palette=['#196d66','#bb9247','#526784','#88566d','#64834e']
const shades=['Boróka','Pezsgő','Pala','Szeder','Olíva']
const assetTypes=['Deviza','Részvény','Kötvény','Kriptovaluta','Egyéb']
const assets=[]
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
 <svg class="ring money" viewBox="0 0 160 160" aria-hidden="true"><g fill="none" stroke-width="16" transform="rotate(-90 80 80)"><circle cx="80" cy="80" r="64" stroke="var(--line)"/>${ring}</g>
 <text x="80" y="76" text-anchor="middle" fill="currentColor" font-size="10">Teljes vagyon</text>
 <text x="80" y="94" text-anchor="middle" fill="currentColor" font-size="11">${money(sum(parts)-debtTotal())}</text></svg>
 ${['Bank · szabad','Készpénz','Perselyek','Befektetések és deviza'].map((name,i)=>`<div class="line"><u style="background:${palette[i]}"></u><span>${name}</span>${amount(parts[i])}</div>`).join('')}
 ${parts.some(n=>n<0)?'<small>A kördiagram csak a pozitív kategóriákat ábrázolja.</small>':''}</section>`
 const cards=accounts.map((a,i)=>{
  if(a.type===2)return ''
  const children=accounts.map((p,id)=>({...p,id})).filter(p=>p.parent===i)
  const held=sum(children.map(p=>values[p.id]))
  return `<section class="bank"><div class="plastic" style="--shade:${palette[a.shade]}">
  <div class="spread">${icon(a.type?1:8)}<span>${safe(a.name)}</span><button data-bank="${i}">Szerkesztés</button></div>
  <small>${a.type?'Készpénz':'Számla perselyekkel együtt'}</small><strong class="money">${money(values[i]+held)}</strong>
  <div class="spread"><span class="money">${a.last?'••••　••••　'+safe(a.last):'HUF'}</span><small>CaptainFolio</small></div></div>
  <div class="line"><span>Szabadon elérhető</span>${signed(values[i])}<button data-move="${i}">Átvezetés</button></div>
  ${a.type?'':`<details open><summary>Perselyek (${children.length}) · ${amount(held)}</summary>
  ${children.map(p=>`<div class="line"><span>${safe(p.name)}</span>${amount(values[p.id])}<button data-move="${p.id}">Kivét</button><button data-fill="${p.id}">Feltöltés</button></div>`).join('')}
  <button class="link" data-pocket="${i}">＋ Új persely</button></details>`}</section>`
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
  if(i<0){a.type=+d.type;a.opening=+d.opening;accounts.push(a)}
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
 if(d.pocket!==undefined)return editor('Új persely',textField('Elnevezés')+'<p>Az új persely üresen indul. Feltöltéskor ugyanennyivel csökken a szabad egyenleg.</p>',data=>{
  accounts.push({type:2,name:data.label,opening:0,parent:+d.pocket})
 })
 const id=+(d.fill??d.move),parent=accounts[id].parent
 openForm('entry')
 const f=form.elements
 f.kind.value='transfer';f.kind.onchange()
 f.account.value=d.fill!==undefined?parent:id
 f.target.value=d.fill!==undefined?id:parent??(id===0?1:0)
 f.label.value=parent===undefined?'Átvezetés':accounts[id].name
}
