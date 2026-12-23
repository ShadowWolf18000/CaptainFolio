// The cards of the overview page. Their order and visibility are saved with the owner's preferences.
const overviewCards={today:'Mennyit költhetek ma?',wealth:'Nettó vagyon',accounts:'Számláim',gauges:'Keret és megtakarítások',recent:'Legutóbbi tranzakciók',upcoming:'Közelgő kiadások',queue:'Jóváhagyásra váró tételek'}
let arranging=false
// Accepts any stored value. Unknown cards are dropped and missing ones are added at the end.
function cleanCards(stored){
 const known=Object.keys(overviewCards)
 const pick=list=>Array.isArray(list)?[...new Set(list)].filter(id=>known.includes(id)):[]
 const order=pick(stored.cardOrder)
 // An order from before 0.27.0 does not know this card. It belongs to the top.
 if(order.length&&!order.includes('today'))order.unshift('today')
 return {cardOrder:order.length?[...order,...known.filter(id=>!order.includes(id))]:null,hiddenCards:pick(stored.hiddenCards)}
}
const cardOrder=()=>preferences.cardOrder||Object.keys(overviewCards)
// The gauges and the approval list had their own switches before the cards did.
const legacySwitch={gauges:'hideGauges',queue:'hideQueue'}
const cardHidden=id=>legacySwitch[id]?preferences[legacySwitch[id]]:preferences.hiddenCards.includes(id)
function hideCard(id,hidden){
 if(legacySwitch[id])preferences[legacySwitch[id]]=hidden
 else preferences.hiddenCards=[...preferences.hiddenCards.filter(card=>card!==id),...(hidden?[id]:[])]
}
// Puts a card in the place of another one. The cards between them move over.
function moveCard(id,to){
 const order=cardOrder().filter(card=>card!==id)
 order.splice(to,0,id)
 preferences.cardOrder=order
}
function overviewPage(cards){
 const order=cardOrder().filter(id=>arranging||!cardHidden(id))
 const controls=(id,i)=>arranging?`<div class="card-bar"><button type="button" class="card-grip" data-grip="${id}" title="Húzd a kártyát az új helyére">⠿ ${overviewCards[id]}</button>
 ${iconButton('back','Előrébb',`data-shift="${id}" data-to="${i-1}"${i?'':' disabled'}`,overviewCards[id])}${iconButton('copy','Hátrébb',`data-shift="${id}" data-to="${i+1}"${i<order.length-1?'':' disabled'}`,overviewCards[id])}
 ${cardHidden(id)?iconButton('eye','Megjelenítés',`data-hide="${id}"`,overviewCards[id]):iconButton('hide','Elrejtés',`data-hide="${id}"`,overviewCards[id])}</div>`:''
 return (arranging?'<p class="notice">Fogd meg egy kártya fejlécét, és húzd az új helyére, vagy használd a nyilakat. <button type="button" data-reset-cards>Alaphelyzet</button></p>':'')+
 `<div class="overview ${arranging?'arranging':''}">${order.map((id,i)=>`<div class="card card-${id} ${cardHidden(id)?'card-off':''}" data-card="${id}">${controls(id,i)}<div class="card-body" ${arranging?'inert':''}>${cards[id]}</div></div>`).join('')||'<p>Minden kártya rejtve van. A Kártyák rendezése gombbal visszahozhatod őket.</p>'}</div>`
}
function labelArranging(){
 const button=$('#arrange'),title=arranging?'Rendezés kész':'Kártyák rendezése'
 button.innerHTML=uiIcon(arranging?'check':'cards')
 button.title=title
 button.setAttribute('aria-label',title)
}
function toggleArranging(){
 arranging=!arranging
 labelArranging()
 draw()
}
// Redraws the page and lets the cards glide from their old places to the new ones.
function glideCards(change){
 const places=()=>new Map([...document.querySelectorAll('#view [data-card]')].map(card=>[card.dataset.card,card.getBoundingClientRect()]))
 const before=places()
 change();draw()
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const after=places()
 for(const card of document.querySelectorAll('#view [data-card]')){
  const from=before.get(card.dataset.card),to=after.get(card.dataset.card)
  if(from&&(from.x!==to.x||from.y!==to.y))card.animate([{transform:`translate(${from.x-to.x}px,${from.y-to.y}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.25,1)'})
 }
}
function bindOverview(){
 if(!arranging)return
 const cards=[...document.querySelectorAll('#view [data-card]')]
 $('#view [data-reset-cards]').onclick=()=>glideCards(()=>Object.assign(preferences,{cardOrder:null,hiddenCards:[],hideGauges:false,hideQueue:false}))
 for(const button of document.querySelectorAll('#view [data-shift]'))button.onclick=()=>{
  const id=button.dataset.shift,step=button.dataset.to>cards.findIndex(card=>card.dataset.card===id)?1:-1
  glideCards(()=>moveCard(id,+button.dataset.to))
  // Keep the keyboard on the same control after the redraw.
  const [back,forward]=document.querySelectorAll(`#view [data-shift="${id}"]`),same=step>0?forward:back
  ;(same.disabled?step>0?back:forward:same).focus()
 }
 for(const button of document.querySelectorAll('#view [data-hide]'))button.onclick=()=>glideCards(()=>hideCard(button.dataset.hide,!cardHidden(button.dataset.hide)))
 for(const grip of document.querySelectorAll('#view [data-grip]')){
  const card=grip.closest('[data-card]')
  let start=null,target=null
  const finish=event=>{
   if(!start)return
   start=null;card.style.translate='';card.classList.remove('lifted')
   target?.classList.remove('drop-card')
   if(event.type==='pointerup'&&target)glideCards(()=>moveCard(card.dataset.card,cards.indexOf(target)))
  }
  grip.onpointerdown=event=>{
   if(!event.isPrimary||event.button!==0)return
   grip.setPointerCapture(event.pointerId)
   start={x:event.pageX,y:event.pageY+(pageScroller().scrollTop||0)};target=null
   card.classList.add('lifted')
  }
  grip.onpointermove=event=>{
   if(!start)return
   card.style.translate=`${event.pageX-start.x}px ${event.pageY+(pageScroller().scrollTop||0)-start.y}px`
   // Reach the cards outside the window while dragging near its edges.
   if(event.clientY<70)pageScroller().scrollBy(0,-14)
   else if(event.clientY>window.innerHeight-90)pageScroller().scrollBy(0,14)
   target?.classList.remove('drop-card')
   target=cards.find(other=>{
    const box=other.getBoundingClientRect()
    return other!==card&&event.clientX>box.left&&event.clientX<box.right&&event.clientY>box.top&&event.clientY<box.bottom
   })||null
   target?.classList.add('drop-card')
  }
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=finish
 }
}
// Theme choice on the settings page.
const chosenTheme=()=>{const stored=recall('cf.theme');return stored===null?'auto':stored?'dark':'light'}
// Only the buttons change with the theme. A redraw would lose what is half typed on the page.
function markTheme(){
 for(const button of document.querySelectorAll('[data-theme]')){
  const on=button.dataset.theme===chosenTheme()
  button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))
 }
 if(typeof slideTabs==='function')slideTabs()
}
function looksPanel(){
 const options=[['auto','Eszköz szerint'],['light','Világos'],['dark','Sötét']]
 return `<section class="backup"><h2>Megjelenés</h2><div class="tab look" role="group" aria-label="Téma">${options.map(([value,text])=>`<button type="button" data-theme="${value}" aria-pressed="${value===chosenTheme()}" class="${value===chosenTheme()?'active':''}">${text}</button>`).join('')}</div>
 <small>A téma csak ezen az eszközön érvényes.</small></section>`
}
document.addEventListener('click',event=>{
 const theme=event.target.closest('button')?.dataset.theme
 if(theme&&!dialog.open)chooseTheme({auto:null,light:'',dark:'1'}[theme])
})
;(globalThis.loadedParts??=[]).push('0.27.0')
