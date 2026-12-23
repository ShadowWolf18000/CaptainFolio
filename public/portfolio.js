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
  ${children.map(p=>`<div class="pocket-row"><div class="spread"><span>${safe(p.name)}</span>${amount(values[p.id])}</div><div class="pocket-actions"><button data-fill="${p.id}" title="Pénz a bankszámláról a perselybe">+ Betét</button><button data-move="${p.id}" title="Pénz a perselyből a bankszámlára">− Kivét</button><button data-pocketedit="${p.id}">Szerkesztés</button><button class="danger" data-pocketdelete="${p.id}" title="Üres persely megszüntetése">Törlés</button></div></div>`).join('')||'<p class="note">Még nincs persely.</p>'}
  <button class="link" data-pocket="${i}">+ Új persely</button></details>${accounts.some(p=>p.parent===i&&p.archived)?`<details class="archived"><summary>Archivált perselyek</summary>${accounts.map((p,id)=>p.parent===i&&p.archived?`<div class="line"><span>${safe(p.name)}</span><button data-pocketrestore="${id}">Visszaállítás</button></div>`:'').join('')}</details>`:''}`}</section>`
 }).join('')
 return `${watchPanel(values)}<div class="tools watch-tools"><button data-bank="-1">+ Számla vagy készpénz</button><button data-asset="-1">+ Deviza vagy befektetés</button></div>
 <div class="grid portfolio"><div class="stack">${cards}</div><div class="stack">${distribution}
 <section><h2>Devizák és befektetések</h2><p class="note">Árfolyam forintban · Frankfurter, kriptónál Coinbase és Frankfurter. A dátum a devizaárfolyam napja.</p>
 ${assets.map((a,i)=>`<div class="line"><span>${safe(a.name)}<small>${assetTypes[a.type]} · ${a.date} · ${a.code?safe(a.code)+(a.checked===today?'':' (frissítésre vár)'):'kézi'}</small><small class="money">${a.units.toLocaleString('hu-HU',{maximumFractionDigits:10})} × ${money(a.price)}</small></span>${amount(Math.round(a.units*a.price))}<button data-asset="${i}">Módosítás</button><button data-feature="sale${i}">Eladás</button></div>`).join('')}
 <button class="link" data-asset="-1">+ Eszköz hozzáadása</button></section></div></div>`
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
// Foreground dials overlap the bottom of the circular case.
const pocketBaseline=206
const dialLayout={
 bank:[[-139,58],[0,74],[139,58]].map(([x,r])=>[x,pocketBaseline-r,r]),
 cash:[[-81,148,72],[81,148,72]]
}
function seatStyle([x,y,r]){
 return 'left:'+(210+x-r)/4.2+'%;top:'+(210+y-r)/4.2+'%;width:'+2*r/4.2+'%'
}
// Revolve a stepped metal profile into an indexed 3D bezel. Coordinates are
// in the same 420-unit dial space as the progress tube. Z points at the viewer.
function bezelMesh(steps=192){
 const profile=[[196,0],[197,1],[198,3],[200,4],[203,4.6],[206,4],[208,2],[209,-1],[210,-4]]
 const vertices=[],faces=[]
 for(let i=0;i<steps;i++){
  const a=2*Math.PI*i/steps,c=Math.cos(a),s=Math.sin(a)
  profile.forEach(([r,z],j)=>{
   const [r0,z0]=profile[Math.max(0,j-1)],[r1,z1]=profile[Math.min(j+1,profile.length-1)]
   const len=Math.hypot(r1-r0,z1-z0)
   vertices.push([r*c,r*s,z,(z0-z1)*c/len,(z0-z1)*s/len,(r1-r0)/len])
   if(!j)return
   const k=i*profile.length+j,l=((i+1)%steps)*profile.length+j
   faces.push([k-1,k,l],[k-1,l,l-1])
  })
 }
 return {vertices,faces}
}
const bezelModel=bezelMesh()
const bezelCache=new Map()
// Software rasterization of the front-facing annulus. Radii increase strictly,
// so this projection has no hidden triangles. Interpolate lit vertices.
function projectBezel(size,dark){
 const rgba=new Uint8ClampedArray(size*size*4)
 const points=bezelModel.vertices.map(([x,y,z,nx,ny,nz])=>{
  const light=Math.max(0,-.48*nx-.67*ny+.56*nz)
  const glint=Math.max(0,-.27*nx-.38*ny+.885*nz)**22
  const luminance=(dark?19:147)+(dark?32:83)*light+(dark?24:34)*glint+z*.8
  // Extend the edge triangles past the coverage band to avoid hard polygon edges.
  const radius=Math.hypot(x,y)
  const scale=radius<196.5?194/196:radius>209.5?212/210:1
  return [(x*scale+210)*size/420,(y*scale+210)*size/420,luminance]
 })
 for(const face of bezelModel.faces){
  const [[ax,ay,al],[bx,by,bl],[cx,cy,cl]]=face.map(i=>points[i])
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
  const right=Math.min(size,Math.ceil(Math.max(ax,bx,cx))),bottom=Math.min(size,Math.ceil(Math.max(ay,by,cy)))
  for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<bottom;y++){
   for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<right;x++){
    const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det
    const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det
    if(u<-.00001||v<-.00001||u+v>1.00001)continue
    const index=(y*size+x)*4,t=al*u+bl*v+cl*(1-u-v)
    // Signed distance to the two circular boundaries in backing pixels.
    const radius=Math.hypot(x+.5-size/2,y+.5-size/2)
    const inset=Math.min(radius-size*196/420,size/2-radius)
    const coverage=Math.max(0,Math.min(1,.5+inset/Math.max(1.25,size/420)))
    rgba[index]=t+(dark?0:8);rgba[index+1]=t+(dark?14:4);rgba[index+2]=t+(dark?10:-7)
    rgba[index+3]=255*coverage*coverage*(3-2*coverage)
   }
  }
 }
 return rgba
}
function renderBezels(){
 const dark=document.body.classList.contains('dark')
 for(const canvas of document.querySelectorAll('canvas.bezel')){
  try{
   const size=canvas.parentElement.classList.contains('watch-face')?1280:420
   const key=size+'-'+dark
   const ctx=canvas.getContext('2d')
   if(!ctx)continue
   if(!bezelCache.has(key))bezelCache.set(key,projectBezel(size,dark))
   canvas.width=canvas.height=size
   const frame=ctx.createImageData(size,size)
   frame.data.set(bezelCache.get(key))
   ctx.putImageData(frame,0,0)
  }catch{ /* The CSS case remains visible without a canvas context. */ }
 }
}
function hourIndices(){
 return Array.from({length:12},(_,i)=>`<rect x="${i%3?208.6:207.5}" y="41" width="${i%3?2.8:5}" height="${i%3?8:13}" rx="1.4" transform="rotate(${i*30} 210 210)" fill="currentColor" opacity="${i%3?.38:.72}"/>`).join('')
}
function dialArc(fraction,radius,full=false){
 const start=full?0:radius===189?-114:-138,span=full?360:-2*start
 const point=deg=>{
  const a=deg*Math.PI/180
  return (210+radius*Math.sin(a)).toFixed(3)+' '+(210-radius*Math.cos(a)).toFixed(3)
 }
 const step=span*fraction/2
 return 'M'+point(start)+[1,2].map(n=>' A'+radius+' '+radius+' 0 0 1 '+point(start+n*step)).join('')
}
function watchTrack(value,mini=false){
 const fraction=watchScale(value),radius=mini?182:189,width=mini?19:12
 const track=dialArc(1,radius)
 return `<svg viewBox="0 0 420 420" class="watch-track" aria-hidden="true">
 ${mini?'':hourIndices()}
 <g fill="none" stroke-linecap="round">
 <path d="${track}" stroke="var(--glint)" transform="translate(0 2)" stroke-width="${width+3}"/>
 <path d="${track}" stroke="var(--groove)" stroke-width="${width+3}"/>
 <path d="${track}" stroke="var(--track-face)" stroke-width="${width}"/>
 ${fraction?`<path class="arc-fallback" d="${dialArc(fraction,radius)}" stroke="var(--accent)" stroke-width="${width}"/>`:''}</g></svg>
 ${tubeLayer(fraction,radius,width,false)}<canvas aria-hidden="true" class="bezel"></canvas>`
}
function tubeLayer(fraction,radius,width,full){
 if(!fraction)return ''
 return `<canvas aria-hidden="true" class="tube" data-shape="${fraction},${radius},${width},${full?1:0}"></canvas>`
}
// Orthographic projection of a solid tube with spherical end caps. For each
// visible point, recover its Z coordinate and shade the 3D surface normal.
function shadeTube(pixels,size,shape,rgb){
 const [fraction,radius,width,full]=shape
 const start=full?0:(radius===189?-114:-138)*Math.PI/180
 const sweep=(full?2*Math.PI:-2*start)*fraction
 const stop=start+sweep,scale=420/size,r=width/2
 const ends=[start,stop].map(a=>[radius*Math.sin(a),-radius*Math.cos(a)])
 for(let y=0;y<size;y++){
  const py=(y+.5)*scale-210
  for(let x=0;x<size;x++){
   const px=(x+.5)*scale-210,d2=px*px+py*py
   if(d2<(radius-r-scale)**2||d2>(radius+r+scale)**2)continue
   const d=Math.sqrt(d2)
   let a=Math.atan2(px,-py)-start
   if(a<0)a+=2*Math.PI
   let nx=px*(1-radius/d),ny=py*(1-radius/d)
   if(a>sweep){
    const end=ends[a-sweep<2*Math.PI-a?1:0]
    nx=px-end[0];ny=py-end[1]
   }
   const distance=Math.sqrt(nx*nx+ny*ny)
   const alpha=Math.min(1,.5+(r-distance)/scale)
   if(alpha<=0)continue
   nx/=r;ny/=r
   const nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny))
   const diffuse=Math.max(0,-.34*nx-.51*ny+.79*nz)
   const shine=.35*Math.max(0,-.18*nx-.27*ny+.945*nz)**18
   const k=(y*size+x)*4
   for(let j=0;j<3;j++)pixels[k+j]=rgb[j]*(.64+.43*diffuse)+shine*(255-rgb[j])
   pixels[k+3]=255*alpha
  }
 }
}
function renderTubes(){
 if(typeof getComputedStyle!=='function')return
 renderBezels()
 for(const canvas of document.querySelectorAll('canvas.tube')){
  try{
   const ctx=canvas.getContext('2d')
   if(!ctx)continue
   const shape=canvas.dataset.shape.split(',').map(Number)
   const size=shape[2]===12?900:360
   const rgb=getComputedStyle(canvas).color.match(/[0-9.]+/g).slice(0,3).map(Number)
   canvas.width=canvas.height=size
   const pixels=ctx.createImageData(size,size)
   shadeTube(pixels.data,size,shape,rgb)
   ctx.putImageData(pixels,0,0)
   canvas.classList.add('lit')
  }catch{canvas.classList.remove('lit')}
 }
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
 return `<button type="button" class="subwatch slot-${slot}" style="${seatStyle(dialLayout.bank[slot])}" data-slot="${slot}" title="${safe(title)} · Kattints a választáshoz vagy húzd át egy másik helyre">
 ${watchTrack(value,true)}<span>${safe(title)}</span><strong class="money" style="--digits:${money(value).length}">${id===null?'+':money(value)}</strong></button>`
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
 ${bank?watchSlots(values).map((p,i)=>watchSlot(p,i,values)).join(''):`<div class="cash-flows">${flows.map((v,i)=>`<div class="flow-watch" style="${seatStyle(dialLayout.cash[i])}">${watchTrack(v,true)}<span>${i?'Havi kiadás':'Havi bevétel'}</span><strong class="money" style="--digits:${money(v).length}">${money(v)}</strong></div>`).join('')}</div>`}
 </div>
 <div class="watch-actions"><button data-move="${id}">Pénzmozgatás ↗</button><button data-bank="${id}">Szerkesztés</button></div>
 </article>`
}
function watchPanel(values){
 return `<section class="watch-panel"><div class="watch-pair">${watchFace(0,values)}${watchFace(1,values)}</div>
 <details class="watch-help"><summary>Mutatók és perselyek beállítása</summary>
 <p>A skála bal alul indul, 100 000 Ft-nál ér felülre, nagyobb összegeknél fokozatosan közelít a jobb alsó végponthoz. Nulla vagy negatív egyenlegnél a sáv üres marad.</p>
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
let lastWatchPage=false
function bindWatches(){
 const panel=$('.primary-watch')
 if(!panel?.querySelectorAll)return
 if(!lastWatchPage)$('.watch-panel').classList.add('arriving')
 lastWatchPage=true
 const buttons=[...panel.querySelectorAll('[data-slot]')]
 for(const face of document.querySelectorAll('.watch-face')){
  face.onpointermove=e=>{
   if(e.pointerType!=='mouse'||e.buttons||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
   const box=face.getBoundingClientRect()
   face.style.setProperty('--pitch',(0.5-(e.clientY-box.top)/box.height)*6+'deg')
   face.style.setProperty('--yaw',((e.clientX-box.left)/box.width-0.5)*6+'deg')
  }
  face.onpointerleave=()=>{face.style.removeProperty('--pitch');face.style.removeProperty('--yaw')}
 }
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
     const start=rects[other],end=rects[i]
     const dx=start.x-end.x+(start.width-end.width)/2,dy=start.y-end.y+(start.height-end.height)/2
     const lift=i===to?38:4
     $('.slot-'+i)?.animate?.([
      {transform:`translate3d(${dx}px,${dy}px,12px) scale(${start.width/end.width})`},
      {transform:`translate3d(${dx/2}px,${dy/2-lift}px,${lift}px) rotateY(${i===to?12:-9}deg)`},
      {transform:'translateZ(12px)'}
     ],{duration:380,easing:'cubic-bezier(.22,.7,.25,1)'})
    }
   }
  }
 }
}
