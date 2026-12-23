// Movement that needs more than a style: the sky between day and night, the flight into the trash,
// one-shot icon animations and the light that follows the pointer. Everything here is decoration.
// Without it, or with reduced motion, each action still works at once.
{
const calm=()=>!!window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Restarts a one-shot animation class.
function play(element,name,time){
 if(!element||calm())return
 element.classList.remove(name)
 element.getBoundingClientRect()
 element.classList.add(name)
 clearTimeout(element['timer-'+name])
 element['timer-'+name]=setTimeout(()=>element.classList.remove(name),time)
}
window.playIcon=play
// The side menu: the marker slides to the new page, the icon that is left closes and the new one opens.
// On phones pager.js does this, and it also draws pages that nobody has opened yet.
window.turnMenu=(nav,to)=>{
 if(document.documentElement.classList.contains('paged'))return
 const items=[...nav.children||[]],from=items.findIndex(item=>item.classList.contains('active'))
 nav.classList.toggle('none',!items[to])
 if(items[to]){
  // Coming from a page outside the menu the marker appears in its place.
  nav.classList.toggle('jump',from<0)
  nav.style?.setProperty('--item',to)
 }
 if(from===to||from<0)return
 items[from].classList.remove('played');items[to]?.classList.remove('left')
 play(items[from],'left',750)
 play(items[to],'played',to===3?1900:1350)
}
// Every row of tabs gets one marker that slides between them. A redraw replaces the buttons, so the
// new marker starts where the old one was.
const tabSpots=new Map()
window.slideTabs=()=>{
 for(const tab of document.querySelectorAll('#view .tab:not(#kindTabs)')){
  const buttons=[...tab.querySelectorAll('button')],at=buttons.findIndex(button=>button.classList.contains('active'))
  if(at<0)continue
  const kind=Object.keys(buttons[0].dataset)[0],before=tabSpots.get(kind)
  if(!tab.classList.contains('sliding')){
   tab.classList.add('sliding')
   tab.insertAdjacentHTML('afterbegin','<i aria-hidden="true"></i>')
   tab.style.setProperty('--count',buttons.length)
   tab.style.setProperty('--at',before??at)
   if(before!==undefined&&before!==at)tab.firstElementChild.getBoundingClientRect()
  }
  tab.style.setProperty('--at',at)
  tabSpots.set(kind,at)
 }
}
// Runs "change" while the sun sets and the moon rises, or the other way round.
let skyRun=0
// The sky covers the page while it changes, so the browser no longer sees the pointer over the menu.
// An open menu is pinned until the pointer moves again.
const rail=document.querySelector('nav')?.closest?.('aside')
const unpin=event=>{if(!document.documentElement.dataset.sky||event.type==='pointerleave')rail.classList.remove('pinned')}
if(rail){
 document.addEventListener('pointermove',unpin)
 document.documentElement.addEventListener?.('pointerleave',unpin)
}
window.changeSky=(dark,change)=>{
 if(dark===document.body.classList.contains('dark')||calm()||!document.startViewTransition)return change()
 const run=++skyRun
 if(rail?.matches(':hover'))rail.classList.add('pinned')
 document.querySelector('#sky')?.remove()
 const sky=document.createElement('div')
 sky.id='sky';sky.className=dark?'dusk':'dawn';sky.setAttribute('aria-hidden','true')
 sky.innerHTML='<i class="sky-sun"></i><i class="sky-moon"></i>'
 document.documentElement.dataset.sky=dark?'dusk':'dawn'
 document.body.append(sky)
 let done=false
 const once=()=>{if(!done){done=true;change()}}
 const transition=document.startViewTransition(once)
 transition.ready.catch(()=>{})
 transition.finished.catch(once).finally(()=>{
  sky.remove()
  if(run===skyRun)delete document.documentElement.dataset.sky
 })
}
// The parts of a new page float up one after the other. Parts below the window wait until the
// owner scrolls to them. A redraw replaces them, so nothing can stay hidden.
let watcher=null
function floatIn(){
 watcher?.disconnect()
 if(calm())return
 const parts=[],collect=parent=>{for(const el of parent.children)if(el.matches('.overview,.grid,.stack'))collect(el);else parts.push(el)}
 collect(document.querySelector('#view'))
 const rise=(el,order)=>el.animate([
  {opacity:0,transform:'translateY(46px) scale(.96)'},{opacity:1,offset:.55},{opacity:1,transform:'none'}
 ],{duration:1050,delay:order*95,easing:'cubic-bezier(.16,.9,.3,1)',fill:'backwards'})
 const later=[]
 let order=0
 for(const el of parts)if(el.getBoundingClientRect().top<innerHeight)rise(el,Math.min(order++,7));else later.push(el)
 if(!later.length||!window.IntersectionObserver)return
 watcher=new IntersectionObserver(items=>{
  items.filter(item=>item.isIntersecting).forEach((item,i)=>{watcher.unobserve(item.target);rise(item.target,i)})
 })
 for(const el of later)watcher.observe(el)
}
// The first page floats in when the app opens.
let locked=document.body.classList.contains('locked')
if(window.MutationObserver)new MutationObserver(()=>{
 const now=document.body.classList.contains('locked')
 if(locked&&!now)floatIn()
 locked=now
}).observe(document.body,{attributes:true,attributeFilter:['class']})
// The deleted row crumples and flies into the trash.
function throwAway(row){
 const from=row.getBoundingClientRect()
 const ball=document.createElement('div'),paper=document.createElement('div'),copy=row.cloneNode(true)
 copy.querySelector('.row-actions')?.remove()
 ball.className='thrown';paper.className='thrown-paper';ball.setAttribute('aria-hidden','true')
 paper.append(copy);ball.append(paper)
 Object.assign(ball.style,{left:from.x+'px',top:from.y+'px',width:from.width+'px',height:from.height+'px'})
 setTimeout(()=>{
  const bin=document.querySelector('#trashButton')
  if(!bin)return
  document.body.append(ball)
  const icon=bin.querySelector('svg').getBoundingClientRect()
  const x=icon.x+icon.width/2-from.x-from.width/2,y=icon.y+icon.height/2-from.y-from.height/2
  const small=34/from.width,flat=34/from.height,time=900
  play(bin,'catching',1350)
  // Sideways at a steady pace, up and then down: together they make a throw.
  ball.animate([{translate:'0 0'},{translate:'0 0',offset:.34},{translate:x+'px 0'}],{duration:time,fill:'forwards'})
  paper.animate([
   {transform:'none',borderRadius:'14px',easing:'ease-in'},
   {transform:`scale(${small*2.2},${flat*1.25}) rotate(-7deg)`,borderRadius:'45%',offset:.2,easing:'ease-out'},
   {transform:`scale(${small},${flat})`,borderRadius:'50%',offset:.34,easing:'cubic-bezier(.2,.7,.5,1)'},
   {transform:`translateY(${Math.min(y,0)-70}px) scale(${small},${flat})`,borderRadius:'50%',offset:.7,easing:'cubic-bezier(.5,0,.9,.6)'},
   {transform:`translateY(${y}px) scale(${small*.55},${flat*.55})`,borderRadius:'50%'}
  ],{duration:time,fill:'forwards'}).finished.finally(()=>ball.remove())
  copy.animate([{opacity:1},{opacity:0,offset:.25},{opacity:0}],{duration:time,fill:'forwards'})
 },0)
}
// An approved or skipped payment slides out of its place, then the rows below close the gap.
function dismiss(row,accepted){
 const height=row.parentElement.offsetHeight,box=row.getBoundingClientRect(),place=[...row.parentElement.children].indexOf(row)
 const ghost=row.cloneNode(true),layer=document.createElement('div')
 layer.className='leaving '+(accepted?'accepted':'skipped');layer.setAttribute('aria-hidden','true');layer.inert=true
 Object.assign(layer.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px'})
 layer.append(ghost)
 setTimeout(()=>{
  const list=document.querySelector('#view .due-list')
  if(!list)return
  document.body.append(layer)
  const way=accepted?1:-1
  layer.animate([{transform:'none',opacity:1},{transform:'none',opacity:1,offset:.42,easing:'cubic-bezier(.5,0,.9,.5)'},{transform:`translateX(${way*90}px)`,opacity:0}],{duration:680,fill:'forwards'}).finished.finally(()=>layer.remove())
  list.animate([{height:height+'px'},{height:height+'px',offset:.55,easing:'ease-out'},{height:list.offsetHeight+'px'}],{duration:960})
  for(const next of [...list.children].slice(place))next.animate([{transform:`translateY(${box.height}px)`},{transform:`translateY(${box.height}px)`,offset:.55,easing:'cubic-bezier(.3,1.3,.5,1)'},{transform:'none'}],{duration:960})
 },0)
}
// Capture runs before the action itself, while the old elements are still in place.
document.addEventListener('click',event=>{
 const button=event.target.closest?.('button')
 if(!button||document.querySelector('dialog').open)return
 if(button.dataset.delete!==undefined&&!calm()){const row=button.closest('.line');if(row)throwAway(row)}
 const row=button.closest('.due-list .line')
 if(row&&!calm()&&(button.dataset.accept??button.dataset.skip)!==undefined)dismiss(row,button.dataset.accept!==undefined)
 if(button.matches('.act,.row-actions *,.watch-tools *'))play(button,'pressed',600)
 if(button.dataset.pause!==undefined){const again=`#view [data-pause="${button.dataset.pause}"]`;setTimeout(()=>play(document.querySelector(again),'pressed',600),0)}
 // Each time covers the longest animation of the icon.
 if(button.closest('aside')&&!button.closest('nav'))play(button,'played',button.matches('.brand')?1100:900)
 if(button.dataset.page!==undefined||button.id==='help'){
  // On phones the pages slide (pager.js). Elsewhere the parts of the new page float in.
  if(!window.turnPage?.(button.id==='help'?5:Number(button.dataset.page)))setTimeout(floatIn,0)
 }
},true)
// Glass surfaces catch the light where the pointer is. Dials lean a little towards it.
let spot=null,frame=0
function follow(){
 frame=0
 const {x,y,target}=spot
 const glass=target.closest?.('button,summary,section')
 if(glass){
  const box=glass.getBoundingClientRect()
  glass.style.setProperty('--mx',(x-box.x)+'px');glass.style.setProperty('--my',(y-box.y)+'px')
 }
 if(document.querySelector('.moving'))return
 for(const stage of document.querySelectorAll('.wealth-stage,.meter.stage')){
  const box=stage.getBoundingClientRect(),reach=stage.matches('.meter')?box.width*1.6:box.width
  const dx=(x-box.x-box.width/2)/reach,dy=(y-box.y-box.height/2)/reach,near=Math.hypot(dx,dy)<1
  const lean=stage.matches('.meter')?13:5
  stage.style.setProperty('--lean-y',near?(dx*lean).toFixed(2)+'deg':'0deg')
  stage.style.setProperty('--lean-x',near?(-dy*lean).toFixed(2)+'deg':'0deg')
 }
}
document.addEventListener('pointermove',event=>{
 if(event.pointerType!=='mouse'||calm())return
 spot={x:event.clientX,y:event.clientY,target:event.target}
 frame||=requestAnimationFrame(follow)
})
}
;(globalThis.loadedParts??=[]).push('0.26.1')
