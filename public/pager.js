// Paging on phones. The pages lie side by side on a track, and a glass lens in the bottom menu shows
// where the track stands. Both hang on springs: they follow the finger, keep its speed when it lets go,
// and can be caught again at any moment.
if(typeof matchMedia==='function'){
const phone=matchMedia('(max-width:800px)'),calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const nav=$('nav'),main=$('main'),last=4
const moving=()=>phone.matches&&!calm()
const locked=()=>document.body.classList.contains('locked')
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value))

// Springs. "x" goes to "goal" with speed "v" in units per second. The whole way is worked out at once
// and handed to the browser as an animation, so it stays smooth while the new page is being drawn.
const step=1/60
function route(spring,goal){
 // From a standstill the pull grows softly. A finger that lets go hands its speed over at once.
 let {x,v,up=0}=spring,lead=Math.abs(v)<.3?x:goal
 const way=[{x,v,up}]
 while(way.length<150&&(Math.abs(goal-x)>.0008||Math.abs(v)>.01||up>.004)){
  for(let i=0;i<4;i++){
   const dt=step/4
   lead+=(goal-lead)*dt/.07
   v+=(spring.force*(lead-x)-2*Math.sqrt(spring.force)*v)*dt
   x+=v*dt
   up+=((Math.abs(goal-x)>.12?1:0)-up)*dt/.08
  }
  way.push({x,v,up})
 }
 way.push({x:goal,v:0,up:0})
 return way
}
// Reads where a running spring is now.
function read(spring){
 const {way}=spring,at=(spring.moves[0].currentTime||0)/1000/step,i=Math.min(way.length-1,Math.floor(at)),a=way[i],b=way[Math.min(way.length-1,i+1)],part=Math.min(1,at-i)
 for(const key of ['x','v','up'])spring[key]=a[key]+(b[key]-a[key])*part
}
function run(spring,goal,v=0){
 stop(spring)
 spring.v=v;spring.way=route(spring,goal)
 const timing={duration:(spring.way.length-1)*step*1000,fill:'forwards'}
 const moves=spring.moves=spring.animate(spring.way,timing)
 const tick=()=>{
  if(spring.moves!==moves)return
  if(moves[0].playState==='finished'){
   stop(spring)
   Object.assign(spring,{x:goal,up:0})
   spring.show();spring.done()
   return
  }
  read(spring);spring.watch?.()
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
// Catches a spring where it is, and returns its speed.
function stop(spring){
 let speed=0
 if(spring.moves){
  read(spring);speed=spring.v
  const moves=spring.moves
  spring.moves=null
  spring.show()
  for(const move of moves)move.cancel()
 }
 spring.v=0
 return speed
}

// The speed of a finger over its last moment, in pixels per second.
function tracker(){
 let points=[]
 return {
  // The time of the event, not of its handling: opening a page can hold the events up.
  add(x,now){points=points.filter(p=>now-p.now<160);points.push({x,now})},
  speed(now){
   const fresh=points.filter(p=>now-p.now<160),a=fresh[0],b=fresh.at(-1)
   return fresh.length>1&&b.now>a.now?(b.x-a.x)/(b.now-a.now)*1000:0
  }
 }
}

// The lens. It lifts off while it moves ("up") and stretches a little with its speed.
const shape=({x,v,up})=>{
 const pull=Math.min(.12,Math.abs(v)*.014)
 return {translate:`calc(${x.toFixed(4)}*(100% + 4px))`,scale:`${(1+up*.06+pull).toFixed(4)} ${(1+up*.1-pull*.5).toFixed(4)}`}
}
const lens={x:0,v:0,up:0,force:95,show:showLens,watch:markLens,
 animate:(way,timing)=>[nav.animate(way.map(shape),{...timing,pseudoElement:'::before'})],
 done(){if(!swipe?.active)nav.classList.remove('held');markLens()}}
let hold=null,swipe=null
function markLens(){
 const near=nav.classList.contains('held')?Math.round(lens.x):-1
 ;[...nav.children].forEach((button,i)=>{if(button.classList.contains('near')!==(i===near))button.classList.toggle('near',i===near)})
}
function showLens(){
 const {translate,scale}=shape(lens)
 nav.style.setProperty('--at',translate);nav.style.setProperty('--size',scale)
 markLens()
}
const raise=()=>nav.classList.add('held')
// Each redraw calls this first. It also brings the pane of the page to the front if the page changed
// without a tap on the menu. Settings have no item in the menu, so the lens fades out there.
function rest(){
 if(panes&&front!==page){clear();activate(page);settle()}
 nav.classList.toggle('away',page>last)
 if(page>last||swipe?.active||lens.moves)return
 lens.x=page
 showLens()
}

// The panes. Each page has its own, with its own scrolling. The app draws into the one in front, which
// holds the element "view", the header and the top bar. The others keep their last picture and may
// still be gliding, so nothing here takes a pane out of the document.
let panes=null,front=-1
const brand=$('.brand'),footer=$('footer'),header=$('header')
const top=document.createElement('aside')
function mount(){
 const view=$('#view')
 front=page
 panes=pages.map((name,i)=>{
  const el=document.createElement('div'),content=i===page?view:document.createElement('div')
  el.className='pane off'
  el.append(content)
  main.append(el)
  const pane={el,content,moved:0,finger:tracker(),glide:0}
  el.addEventListener('scroll',()=>{pane.moved=performance.now();pane.finger.add(el.scrollTop,pane.moved);if(i===front)shade()},{passive:true})
  el.addEventListener('touchstart',()=>pane.glide=0,{passive:true})
  return pane
 })
 top.append(brand,footer)
 panes[front].el.prepend(top,header)
 document.documentElement.classList.add('paged')
 settle()
}
function unmount(){
 clear()
 const view=panes[front].content
 $('aside:has(nav)').prepend(brand);nav.after(footer)
 main.append(header,view)
 for(const pane of panes)pane.el.remove()
 panes=null;front=-1
 document.documentElement.classList.remove('paged')
}
const shade=()=>main.style.setProperty('--under',panes[front].el.scrollTop>4?1:0)
// Two pages in the document may not share ids. The style sheet knows the resting ones as "data-was".
function quiet(root){
 for(const el of [root,...root.querySelectorAll('[id]')])if(el.id){el.dataset.was=el.id;el.removeAttribute('id')}
 for(const el of root.querySelectorAll('[name]'))el.removeAttribute('name')
}
function activate(next){
 const old=panes[front],pane=panes[next]
 // Real buttons go to the new pane, and a copy keeps their place in the old one.
 for(const part of [top,header]){const copy=part.cloneNode(true);part.replaceWith(copy)}
 quiet(old.el)
 old.el.inert=true;old.el.setAttribute('aria-hidden','true');old.el.classList.remove('front')
 for(const part of [...pane.el.children])if(part!==pane.content)part.remove()
 pane.el.prepend(top,header)
 // The redraw empties the pane for a moment. It must not lose its place then.
 const height=pane.content.offsetHeight
 pane.content.style.minHeight=height+'px'
 queueMicrotask(()=>pane.content.style.minHeight='')
 pane.content.id='view'
 pane.el.inert=false;pane.el.removeAttribute('aria-hidden');pane.el.classList.remove('off')
 pane.el.classList.add('front')
 front=next
 shade()
}
// Some browsers stop a glide when a finger lands anywhere, even outside the page. If that happens to a
// touch on the menu, the page rolls out from the speed it had.
function keepGliding(pane){
 const now=performance.now(),speed=pane.finger.speed(now)
 if(now-pane.moved>150||Math.abs(speed)<80||calm())return
 const turn=pane.glide=now
 let at=pane.el.scrollTop,v=speed,last=0
 const roll=time=>{
  if(pane.glide!==turn||!panes)return
  const dt=last?Math.min(.05,(time-last)/1000):0
  last=time
  at+=v*dt;v*=Math.exp(-dt/.4)
  pane.el.scrollTop=at
  if(Math.abs(v)>12&&at>0&&at<pane.el.scrollHeight-pane.el.clientHeight)requestAnimationFrame(roll)
 }
 setTimeout(()=>{
  // Still moving on its own: nothing to do.
  if(performance.now()-pane.moved<45&&Math.abs(pane.el.scrollTop-at)>1)return
  at=pane.el.scrollTop
  requestAnimationFrame(roll)
 },70)
}
// Panes out of sight stay in the picture until they stop gliding.
function settle(){
 for(const [i,pane] of panes.entries())if(i===front)pane.el.classList.add('front')
 else if(!gone.some(old=>old.pane===pane)&&!pane.el.classList.contains('off')){
  pane.el.style.transform='translateX(-120%)'
  const wait=()=>{
   if(!panes||panes[front]===pane||gone.some(old=>old.pane===pane))return
   if(performance.now()-pane.moved<400)setTimeout(wait,400)
   else pane.el.classList.add('off')
  }
  wait()
 }
 panes[front].el.classList.remove('off')
}

// The track. "track.x" is the distance of the front pane from the middle, in screen widths. The panes
// that leave lie at a fixed distance "from" it.
const track={x:0,v:0,force:95,show:showTrack,done:finish,
 animate:(way,timing)=>[{pane:panes[front],from:0},...gone].map(({pane,from})=>pane.el.animate(way.map(({x})=>look(x+from)),timing))}
let gone=[]
function look(at){
 const far=Math.min(1,Math.abs(at))
 return {transform:`perspective(1100px) translateX(${(at*innerWidth).toFixed(2)}px) rotateY(${(clamp(at,-1,1)*-18).toFixed(3)}deg) scale(${(1-far*.09).toFixed(4)})`,opacity:(1-far*.45).toFixed(3)}
}
function showTrack(){
 Object.assign(panes[front].el.style,look(track.x))
 for(const old of gone)Object.assign(old.pane.el.style,look(track.x+old.from))
}
function clear(){
 stop(track)
 gone=[];track.x=0
 if(document.body.classList.contains('paging'))document.body.classList.remove('paging')
 for(const pane of panes||[]){pane.el.style.transform='';pane.el.style.opacity=''}
}
// The track stands still. If the finger went back, an old page is in the middle: open it again.
function finish(){
 const back=track.x?gone.find(old=>old.from===-track.x):null
 clear()
 if(back&&!locked()){
  activate(back.page)
  page=back.page
  ;({filters,filterOpen,trashOpen,summing,listLimit}=back.state)
  draw()
 }
 settle()
}
// Lays the pane of another page beside the front one, or takes it from where it still glides, and
// opens it. The caller then draws the new page.
function leave(target){
 const near=gone.find(old=>old.page===target),way=near?near.from:target>page?1:-1
 gone=gone.filter(old=>old!==near)
 // Only the nearest pane stays at each side.
 gone=gone.filter(old=>Math.abs(track.x+old.from)<1.2)
 for(const old of gone)old.from-=way
 gone.push({pane:panes[page],from:-way,page,state:{filters,filterOpen,trashOpen,summing,listLimit}})
 document.body.classList.add('paging')
 activate(target)
 settle()
 track.x+=way
 showTrack()
}
// Runs before the click changes the page (motion.js).
window.turnPage=target=>{
 if(!panes||calm()||target===page||locked())return false
 // A second tap on the way keeps the speed of the first.
 const speed=stop(track)
 leave(target)
 if(swipe?.active)return true
 run(track,0,speed)
 if(target<=last){
  const roll=stop(lens)
  if(page>last){lens.x=target;showLens()}
  raise();run(lens,target,roll)
 }
 return true
}
const choose=at=>nav.children[at]?.click()

// A swipe along the menu goes one page on, like a swipe over the page: to the right opens the item on
// the left. Nothing happens past the first and the last one.
let swallow=false,waiting=0
nav.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||!phone.matches)return
 swallow=false
 if(panes)keepGliding(panes[front])
 hold={x:event.clientX,y:event.clientY,id:event.pointerId,used:false}
})
nav.addEventListener('pointermove',event=>{
 if(!hold||hold.used||event.pointerId!==hold.id)return
 const dx=event.clientX-hold.x
 if(Math.abs(dx)<22||Math.abs(dx)<Math.abs(event.clientY-hold.y))return
 hold.used=true
 nav.setPointerCapture(hold.id)
 const target=page-Math.sign(dx)
 if(page<=last&&target>=0&&target<=last)choose(target)
})
nav.addEventListener('pointerup',event=>{
 if(!hold||event.pointerId!==hold.id)return
 const {used}=hold
 hold=null
 if(!used&&event.pointerType==='mouse')return
 // The browser may send a click for the same touch. It must not open another page.
 swallow=true;clearTimeout(waiting);waiting=setTimeout(()=>swallow=false,400)
 // A tap counts when the finger lifts. While a page glides, browsers often leave out the click.
 if(!used)event.target.closest('button')?.click()
})
nav.addEventListener('pointercancel',()=>hold=null)
nav.addEventListener('click',event=>{if(swallow&&event.isTrusted){event.stopPropagation();event.preventDefault()}},true)

// A sideways swipe over the page. Whatever moves sideways itself keeps its own gesture, and so does
// the edge of the screen, where the phone goes back.
const own='nav,dialog,#gate,input,select,textarea,[data-slot],[data-grip],.grip,.chart-box,.trend'
function free(target){
 if(!target.closest||target.closest(own)||locked())return false
 for(let el=target;el&&el!==document.body;el=el.parentElement)if(el.scrollWidth>el.clientWidth+1&&/auto|scroll/.test(getComputedStyle(el).overflowX))return false
 return true
}
function start(event){
 const touch=event.touches[0]
 if(swipe){if(event.touches.length>1)end(event,false);return}
 if(!moving()||event.touches.length>1||page>last||dialog.open||touch.clientX<24||touch.clientX>innerWidth-24||!free(event.target))return
 swipe={x:touch.clientX,y:touch.clientY,active:false,finger:tracker(),target:event.target}
 // A redraw may take the touched element out of the page. The events still go to it, but to nothing
 // around it.
 swipe.target.addEventListener('touchmove',move,{passive:false})
 swipe.target.addEventListener('touchend',letGo)
 swipe.target.addEventListener('touchcancel',cancel)
}
function move(event){
 if(!swipe)return
 const touch=event.touches[0],dx=touch.clientX-swipe.x,dy=touch.clientY-swipe.y
 if(event.touches.length>1){end(event,false);return}
 swipe.finger.add(touch.clientX,event.timeStamp)
 if(!swipe.active){
  if(Math.hypot(dx,dy)<8)return
  if(Math.abs(dx)<Math.abs(dy)*1.3||!event.cancelable){forget();return}
  swipe.active=true
  // A page that is still gliding is caught where it is.
  stop(track);stop(lens);raise()
  swipe.last=touch.clientX;swipe.at=track.x
 }
 event.preventDefault()
 swipe.at+=(touch.clientX-swipe.last)/innerWidth
 swipe.last=touch.clientX
 // Bring the next page in on the side that opens up.
 for(const way of [1,-1])if(swipe.at*way<0&&!gone.some(old=>old.from===way)&&page+way>=0&&page+way<=last){
  track.x=swipe.at
  choose(page+way)
  swipe.at=track.x
 }
 // Where no page follows, the track stands still.
 const [low,high]=range()
 track.x=swipe.at=clamp(swipe.at,low,high)
 lens.x=clamp(page-track.x,0,last);lens.up+=(1-lens.up)*.2
 showTrack();showLens()
}
// The track can stop with the real page in the middle or with the copy beside it.
const range=()=>{const stops=[0,...gone.filter(old=>Math.abs(old.from)===1).map(old=>-old.from)];return [Math.min(...stops),Math.max(...stops)]}
function forget(){
 swipe.target.removeEventListener('touchmove',move)
 swipe.target.removeEventListener('touchend',letGo)
 swipe.target.removeEventListener('touchcancel',cancel)
 swipe=null
}
function end(event,done){
 if(!swipe)return
 const {active,finger}=swipe,v=done?finger.speed(event.timeStamp)/innerWidth:0
 forget()
 if(!active)return
 const [low,high]=range(),goal=Math.abs(v)>.35?(v>0?high:low):track.x-low<high-track.x?low:high
 const target=clamp(page-goal,0,last)
 run(track,goal,clamp(v,-5,5));run(lens,target,clamp(-v,-5,5))
}
function letGo(event){if(!event.touches.length)end(event,true)}
function cancel(event){end(event,false)}
// A short page leaves room below it, and a swipe there counts too.
document.addEventListener('touchstart',start,{passive:true})
// Safari only lets a page stop a scroll if such a listener was there when the touch began.
document.addEventListener('touchmove',()=>{},{passive:false})
// Signing out empties the open page. The other pages must not stay behind either.
new MutationObserver(()=>{
 if(!panes||!locked())return
 clear()
 panes.forEach((pane,i)=>{if(i!==front){pane.content.innerHTML='';pane.el.scrollTop=0}})
 settle()
}).observe(document.body,{attributes:true,attributeFilter:['class']})
const fit=()=>{if(phone.matches===!!panes)return;if(panes)unmount();else mount()}
phone.addEventListener('change',fit)
window.restLens=rest
fit()
rest()
}
;(globalThis.loadedParts??=[]).push('0.24.0')
