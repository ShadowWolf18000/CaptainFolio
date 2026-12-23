// Paging on phones. A glass lens in the bottom menu marks the page. It glides to a tapped item, follows
// a finger along the menu, and moves with a sideways swipe over the page. The pages move with it.
if(typeof matchMedia==='function'){
const phone=matchMedia('(max-width:800px)'),calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const nav=$('nav'),view=$('#view'),last=4
const moving=phone=>phone.matches&&!calm()&&!!view.animate
const spring='cubic-bezier(.25,1.25,.4,1)',glide='cubic-bezier(.2,.85,.25,1)'
const place=at=>nav.style.setProperty('--at',at)
const mark=at=>[...nav.children].forEach((button,i)=>button.classList.toggle('near',i===at))
// Settings have no item in the menu, so the lens fades out there.
function rest(){
 nav.classList.remove('held')
 nav.classList.toggle('away',page>last)
 if(page<=last)place(page)
 mark(-1)
}
// A still copy of the page that leaves. It has no names and ids, so it cannot disturb the real one.
function still(){
 const box=view.getBoundingClientRect(),copy=view.cloneNode(true),from=view.querySelectorAll('canvas')
 copy.querySelectorAll('canvas').forEach((canvas,i)=>{
  const source=from[i],picture=document.createElement('canvas')
  picture.width=source.width;picture.height=source.height
  if(source.width&&source.height)picture.getContext('2d').drawImage(source,0,0)
  Object.assign(picture.style,{position:'absolute',left:source.offsetLeft+'px',top:source.offsetTop+'px',width:source.offsetWidth+'px',height:source.offsetHeight+'px'})
  canvas.replaceWith(picture)
 })
 for(const el of [copy,...copy.querySelectorAll('[id],[name]')]){el.removeAttribute('id');el.removeAttribute('name')}
 copy.className='leaving-page';copy.inert=true;copy.setAttribute('aria-hidden','true')
 Object.assign(copy.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',transform:'none'})
 return copy
}
let offset=0
// Runs before the click changes the page (motion.js), so the old page can still be copied.
window.turnPage=target=>{
 if(!moving(phone)||target===page||document.body.classList.contains('locked'))return false
 document.querySelector('.leaving-page')?.remove()
 const way=target>page?1:-1,start=offset,width=innerWidth,old=still()
 offset=0
 view.style.transform=''
 document.body.append(old)
 const time=430
 old.animate([{transform:`translateX(${start}px)`},{transform:`translateX(${-way*width}px)`}],{duration:time,easing:glide,fill:'forwards'}).finished.finally(()=>old.remove())
 view.animate([{transform:`translateX(${start+way*width}px)`},{transform:'none'}],{duration:time,easing:glide})
 // The lens stretches on its way, like a drop.
 const far=Math.min(3,Math.abs(target-page))
 nav.animate([{scale:'1 1'},{scale:`${1+far*.13} .88`,offset:.35},{scale:'.96 1.05',offset:.75},{scale:'1 1'}],{duration:560,easing:'ease-out',pseudoElement:'::before'})
 return true
}
const choose=at=>nav.children[at]?.click()

// A finger on the menu picks the lens up.
let hold=null,swallow=false
nav.addEventListener('pointerdown',event=>{
 if(phone.matches&&event.isPrimary)hold={x:event.clientX,id:event.pointerId,active:false}
})
nav.addEventListener('pointermove',event=>{
 if(!hold||event.pointerId!==hold.id)return
 if(!hold.active){
  if(Math.abs(event.clientX-hold.x)<8)return
  hold.active=true
  nav.setPointerCapture(hold.id)
  nav.classList.add('held');nav.classList.remove('away')
 }
 const first=nav.children[0].getBoundingClientRect(),end=nav.children[last].getBoundingClientRect()
 hold.at=Math.max(0,Math.min(last,(event.clientX-first.x-first.width/2)/(end.x-first.x)*last))
 place(hold.at);mark(Math.round(hold.at))
})
const release=done=>event=>{
 if(!hold||event.pointerId!==hold.id)return
 const {active,at}=hold
 hold=null
 if(!active)return
 // The browser may send a click for the same touch. It must not open another page.
 swallow=true;setTimeout(()=>swallow=false,60)
 const target=Math.round(at)
 nav.classList.remove('held')
 if(done&&target!==page){swallow=false;choose(target);swallow=true}
 rest()
}
nav.addEventListener('pointerup',release(true))
nav.addEventListener('pointercancel',release(false))
nav.addEventListener('click',event=>{if(swallow&&event.isTrusted){event.stopPropagation();event.preventDefault()}},true)

// A sideways swipe over the page. Whatever moves sideways itself keeps its own gesture, and so does
// the edge of the screen, where the phone goes back.
const own='input,select,textarea,[data-slot],[data-grip],.grip,.chart-box,.trend'
function free(target){
 if(target.closest(own))return false
 for(let el=target;el&&el!==view;el=el.parentElement)if(el.scrollWidth>el.clientWidth+1&&/auto|scroll/.test(getComputedStyle(el).overflowX))return false
 return true
}
let swipe=null
view.addEventListener('touchstart',event=>{
 const touch=event.touches[0]
 swipe=null
 if(!moving(phone)||event.touches.length>1||page>last||dialog.open||touch.clientX<24||touch.clientX>innerWidth-24||!free(event.target))return
 swipe={x:touch.clientX,y:touch.clientY,time:Date.now(),active:false,dx:0}
},{passive:true})
view.addEventListener('touchmove',event=>{
 if(!swipe)return
 if(event.touches.length>1){settle();return}
 const touch=event.touches[0],dx=touch.clientX-swipe.x,dy=touch.clientY-swipe.y
 if(!swipe.active){
  if(Math.hypot(dx,dy)<10)return
  if(Math.abs(dx)<Math.abs(dy)*1.4||!event.cancelable){swipe=null;return}
  swipe.active=true;swipe.x=touch.clientX
  nav.classList.add('held')
  return event.preventDefault()
 }
 event.preventDefault()
 // At both ends there is no next page, so the page only gives a little.
 const end=dx>0?page===0:page===last
 swipe.dx=dx
 offset=end?dx*.18:dx
 view.style.transform=`translateX(${offset}px)`
 place(page-offset/innerWidth);mark(Math.round(page-offset/innerWidth))
},{passive:false})
function settle(){
 const {active,dx=0,time}=swipe||{}
 swipe=null
 if(!active)return
 const target=page-Math.sign(dx),far=Math.abs(dx)>innerWidth*.3||Math.abs(dx)>45&&Date.now()-time<350
 nav.classList.remove('held')
 if(far&&target>=0&&target<=last)choose(target)
 else{
  view.animate([{transform:`translateX(${offset}px)`},{transform:'none'}],{duration:380,easing:spring})
  offset=0;view.style.transform=''
 }
 rest()
}
view.addEventListener('touchend',settle)
view.addEventListener('touchcancel',()=>{if(swipe)swipe.dx=0;settle()})
window.restLens=rest
rest()
}
;(globalThis.loadedParts??=[]).push('0.20.0')
