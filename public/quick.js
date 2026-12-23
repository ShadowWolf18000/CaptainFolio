// Quick entry on phones: type the amount, tap a category on the dial, done. It uses the same
// dialog as every other form, so saving, locking and refreshing treat it as an open form.
{
const icons={
 'Élelmiszer':pocketIcons.bag[1],'Otthon':pocketIcons.house[1],'Közlekedés':pocketIcons.train[1],'Szabadidő':pocketIcons.coffee[1],
 'Egészség':pocketIcons.health[1],'Digitális szolgáltatás':pocketIcons.laptop[1],'Munka':pocketIcons.suitcase[1],'Egyéb':pocketIcons.coins[1]
}
const drawing=path=>`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
// A renamed category has no drawing. Its first letters stand in for one.
const mark=name=>Object.hasOwn(icons,name)?drawing(icons[name]):`<b aria-hidden="true">${safe([...name].slice(0,2).join(''))}</b>`
const yesterday=()=>{const d=new Date();return localDate(new Date(d.getFullYear(),d.getMonth(),d.getDate()-1))}
// The newest different expenses that the owner typed in. Approved recurring payments repeat by themselves.
function recentExpenses(count=6){
 const seen=new Set(),list=[]
 for(const e of sorted()){
  const key=JSON.stringify([e.label,e.amount,e.category,e.account])
  if(e.kind!=='expense'||e.rule!==undefined||accounts[e.account]?.archived||seen.has(key))continue
  seen.add(key);list.push(e)
  if(list.length===count)break
 }
 return list
}
// The dial has eight seats. With more categories the most used ones get them, in their usual order.
function seats(){
 const all=categories.map((_,i)=>i)
 if(all.length<=8)return [all,[]]
 const uses=all.map(i=>entries.filter(e=>e.kind==='expense'&&e.category===i).length)
 const seated=[...all].sort((a,b)=>uses[b]-uses[a]||a-b).slice(0,8).sort((a,b)=>a-b)
 return [seated,all.filter(i=>!seated.includes(i))]
}
function dialFace(){
 let ticks=''
 for(let i=0;i<60;i++)ticks+=`<path d="M100 10v${i%5?5:9}" transform="rotate(${i*6} 100 100)" stroke="#15120f" stroke-width="${i%5?.8:2}"/>`
 return `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#a83f28"/><circle cx="100" cy="100" r="97.500" fill="none" stroke="#ffffff66"/><circle cx="100" cy="100" r="92.500" fill="#f8f2e7"/>${ticks}<g class="quick-hand"><path d="M100 47l5 13h-10z" fill="#a83f28"/></g></svg>`
}
let account=0
window.openQuick=()=>{
 const payers=accounts.map((a,i)=>i).filter(i=>accounts[i].type!==2&&!accounts[i].archived)
 if(!payers.includes(account))account=payers[0]??0
 const [seated,others]=seats(),recent=recentExpenses(),fields=$('#fields')
 let value='',late=false,turn=0,busy=false,last=null,resetTimer,toastTimer
 fields.innerHTML=`<div class="quick-top"><h2 tabindex="-1" autofocus>Új kiadás</h2><button type="button" data-q="day"></button><button type="button" data-q="account"></button><button type="button" data-q="form" title="Részletes űrlap" aria-label="Részletes űrlap: bevétel, átvezetés, más dátum">${uiIcon('edit')}</button><button type="button" data-q="close" title="Bezárás" aria-label="Bezárás">${drawing('M6 6l12 12M18 6L6 18')}</button></div>
 <div class="quick-dial">${dialFace()}${seated.map((id,i)=>{const a=i*2*Math.PI/seated.length;return `<button type="button" class="quick-seat" data-q="category" data-id="${id}" data-turn="${i*360/seated.length}" title="${safe(categories[id])}" aria-label="${safe(categories[id])}" style="left:${(50+35.5*Math.sin(a)).toFixed(2)}%;top:${(50-35.5*Math.cos(a)).toFixed(2)}%">${mark(categories[id])}</button>`}).join('')}<div class="quick-middle"><strong id="quickAmount" aria-live="polite"></strong><span id="quickHint"></span></div></div>
 <div class="quick-shelf"><div class="quick-strip">${others.map(id=>`<button type="button" data-q="category" data-id="${id}">${safe(categories[id])}</button>`).join('')}${recent.map((e,i)=>`<button type="button" data-q="repeat" data-id="${i}" aria-label="${safe(e.label)} ismétlése">${safe(e.label)} · <span class="money">${money(e.amount)}</span></button>`).join('')||(others.length?'':'<small>Itt jelennek meg a legutóbbi kiadásaid.</small>')}</div>
 <div class="quick-toast" id="quickToast" role="status" hidden><span></span><button type="button" data-q="undo">Visszavonás</button></div></div>
 <div class="quick-keys">${['1','2','3','4','5','6','7','8','9','000','0'].map(k=>`<button type="button" data-q="key" data-id="${k}">${k}</button>`).join('')}<button type="button" data-q="back" aria-label="Törlés">${drawing('M8 5h13v14H8l-6-7zM12 9.500l5 5M17 9.500l-5 5')}</button></div>`
 $('[role=alert]').textContent=''
 const toast=$('#quickToast'),hint=$('#quickHint'),shown=$('#quickAmount')
 const show=()=>{
  shown.textContent=money(+value)
  shown.classList.toggle('zero',!value)
  hint.textContent=value?'Koppints egy kategóriára':'Írd be az összeget'
  fields.querySelector('[data-q=day]').textContent=late?'Tegnap':'Ma'
  fields.querySelector('[data-q=account]').textContent=accounts[account].name
 }
 const settle=()=>{clearTimeout(resetTimer);busy=false;fields.querySelector('.quick-seat.on')?.classList.remove('on');show()}
 const store=item=>{
  last={kind:'expense',date:late?yesterday():localDate(new Date()),url:'',...item}
  entries.push(last)
  draw()
  value='';busy=true
  toast.querySelector('span').textContent=last.label+', '+money(last.amount)+' rögzítve'
  toast.hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,6000)
  resetTimer=setTimeout(settle,750)
 }
 const actions={
  key(id){
   if(busy)settle()
   const next=(value+id).replace(/^0+/,'')
   if(next.length<=9)value=next
   show()
  },
  back(){if(busy)settle();value=value.slice(0,-1);show()},
  day(){late=!late;show()},
  account(){account=payers[(payers.indexOf(account)+1)%payers.length]??0;show()},
  category(id,button){
   // A second tap right after saving must not save again.
   if(busy)return
   if(!value){hint.textContent='Előbb írd be az összeget';return}
   if(button.dataset.turn){
    turn+=((button.dataset.turn-turn)%360+540)%360-180
    fields.querySelector('.quick-hand').style.transform=`rotate(${turn}deg)`
    button.classList.add('on')
   }
   hint.textContent=categories[id]
   store({label:categories[id].slice(0,60),amount:+value,category:+id,account})
  },
  repeat(id){
   if(busy)return
   const e=recent[id]
   shown.textContent=money(e.amount);shown.classList.toggle('zero',false);hint.textContent=e.label
   store({label:e.label,amount:e.amount,category:e.category,account:e.account})
  },
  undo(){
   const at=entries.indexOf(last)
   if(at>=0){entries.splice(at,1);draw()}
   toast.hidden=true;settle()
  },
  form(){dialog.close();openForm('entry')},
  close(){dialog.close()}
 }
 fields.onclick=event=>{
  const button=event.target.closest('button[data-q]')
  if(button&&dialog.classList.contains('quick'))actions[button.dataset.q](button.dataset.id,button)
 }
 form.onsubmit=event=>event.preventDefault()
 dialog.classList.add('quick')
 // The close event comes later than the call, so the next form may already be open by then.
 const close=dialog.close
 dialog.close=function(){dialog.classList.remove('quick');fields.onclick=null;clearTimeout(resetTimer);clearTimeout(toastTimer);delete dialog.close;close.call(dialog)}
 dialog.oncancel=()=>{dialog.oncancel=null;if(dialog.classList.contains('quick')){dialog.close()}}
 show()
 dialog.showModal()
}
}
;(globalThis.loadedParts??=[]).push('0.28.0')
