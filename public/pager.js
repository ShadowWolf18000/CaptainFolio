// Paging on phones. The pages lie side by side on a track, and a glass lens in the bottom menu shows
// where the track stands. Both hang on springs: they follow the finger, keep its speed when it lets go,
// and can be caught again at any moment.
// A function of its own keeps names such as "stop" and "open" away from the window.
if(typeof matchMedia==='function')(()=>{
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
 while(way.length<150&&(Math.abs(goal-x)>.002||Math.abs(v)>.02||up>.004)){
  for(let i=0;i<4;i++){
   const dt=step/4
   lead+=(goal-lead)*dt/.035
   v+=(spring.force*(lead-x)-2*Math.sqrt(spring.force)*v)*dt
   x+=v*dt
   up+=((Math.abs(goal-x)>.12?1:0)-up)*dt/.06
  }
  way.push({x,v,up})
 }
 way.push({x:goal,v:0,up:0})
 return way
}
// Reads where a running spring is now.
function read(spring){
 const {way}=spring,at=Math.max(0,(spring.moves[0].currentTime||0)/1000/step),i=Math.min(way.length-1,Math.floor(at)),a=way[i],b=way[Math.min(way.length-1,i+1)],part=Math.min(1,at-i)
 for(const key of ['x','v','up'])spring[key]=a[key]+(b[key]-a[key])*part
}
function run(spring,goal,v=0,atOnce=false){
 stop(spring)
 spring.v=v;spring.way=route(spring,goal)
 const timing={duration:(spring.way.length-1)*step*1000,fill:'forwards'}
 const moves=spring.moves=spring.animate(spring.way,timing)
 // Without a start time the browser holds the first picture for a frame or two. After a finger that
 // would show as a halt.
 if(atOnce)for(const move of moves)move.startTime=document.timeline.currentTime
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
const lens={x:0,v:0,up:0,force:170,show:showLens,watch:markLens,
 animate:(way,timing)=>[nav.animate(way.map(shape),{...timing,pseudoElement:'::before'})],
 done(){if(!swipe?.active)nav.classList.remove('held');markLens()}}
let hold=null,swipe=null
function markLens(){
 // Items that the lens only passes stay as they are.
 const near=!nav.classList.contains('held')?-1:swipe?.active?Math.round(lens.x):heading()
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
 if(aside)return
 undrawn=false
 later(700)
 if(panes&&front!==page){clear();activate(page);settle()}
 nav.classList.toggle('away',page>last)
 if(page>last||swipe?.active||lens.moves)return
 lens.x=page
 showLens()
}

// The panes. Each page has its own, with its own scrolling. The app draws into the one in front, which
// holds the element "view", the header and the top bar. The others keep their last picture and may
// still be gliding, so nothing here takes a pane out of the document.
let panes=null,front=-1,undrawn=false
const brand=$('.brand'),footer=$('footer'),header=$('header')
const top=document.createElement('aside')
function mount(){
 const view=$('#view')
 front=page
 panes=pages.map((name,i)=>{
  const el=document.createElement('div'),content=i===page?view:document.createElement('div')
  el.className='pane off'
  if(i!==page)el.setAttribute('aria-hidden','true')
  el.append(content)
  main.append(el)
  const pane={el,content,parked:true,moved:0,finger:tracker(),glide:0}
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
 window.turnMenu?.(nav,page)
}
const shade=()=>main.style.setProperty('--under',panes[front].el.scrollTop>4?1:0)
// Two pages in the document may not share ids. The style sheet knows the resting ones as "data-was".
function quiet(root){
 for(const el of [root,...root.querySelectorAll('[id]')])if(el.id){el.dataset.was=el.id;el.removeAttribute('id')}
 for(const el of root.querySelectorAll('[name]'))el.removeAttribute('name')
 return root
}
// A redraw empties the pane for a moment. It must not lose its place then.
function keepHeight({content}){
 content.style.minHeight=content.offsetHeight+'px'
 queueMicrotask(()=>content.style.minHeight='')
}
function activate(next){
 const old=panes[front],pane=panes[next]
 // Real buttons go to the new pane, and a copy keeps their place in the old one.
 for(const part of [top,header]){const copy=part.cloneNode(true);part.replaceWith(copy)}
 quiet(old.el)
 old.el.setAttribute('aria-hidden','true');old.el.classList.remove('front')
 for(const part of [...pane.el.children])if(part!==pane.content)part.remove()
 pane.el.prepend(top,header)
 $('#title').textContent=pages[next];$('#arrange').hidden=next!==0
 pane.content.id='view'
 pane.el.removeAttribute('aria-hidden');pane.el.classList.remove('off','next');pane.parked=false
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
// Panes out of sight lie beside the screen. The two neighbours stay there ready painted, so that a
// swipe only has to move them. The others are hidden as soon as they stop gliding.
function settle(){
 for(const [i,pane] of panes.entries()){
  const {el}=pane
  if(i===front){el.classList.add('front');el.classList.remove('off');continue}
  if(gone.some(old=>old.pane===pane)){pane.parked=false;el.classList.remove('off');continue}
  el.classList.remove('next')
  el.style.transform=`translateX(${i<front?-105:105}%)`;el.style.opacity=''
  const wait=()=>{
   if(!panes||panes[front]===pane||gone.some(old=>old.pane===pane))return
   if(performance.now()-pane.moved<400){setTimeout(wait,400);return}
   pane.parked=true
   el.classList.toggle('off',i>last||Math.abs(i-front)>1)
  }
  wait()
 }
}

// The track. "track.x" is the distance of the front pane from the middle, in screen widths. The panes
// that leave lie at a fixed distance "from" it.
const track={x:0,v:0,force:170,show:showTrack,done:finish,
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
 gone=[];track.x=0;coming=null
 if(document.body.classList.contains('paging'))document.body.classList.remove('paging')
 for(const pane of panes||[]){pane.el.style.transform='';pane.el.style.opacity=''}
}
// After a swipe the finger's page is only "coming": it is in the picture and scrolls, but the app opens
// it when the track stands still. Opening costs time, and in the middle of a swipe that would show.
let coming=null
const heading=()=>coming?coming.page:page
function finish(){
 const next=coming
 clear()
 if(next&&!locked()){activate(next.page);page=next.page;undrawn=true}
 if(undrawn&&!locked()){keepHeight(panes[front]);draw()}else markActive(page)
 settle()
}
// A tap on a page that is still coming in opens it first.
document.addEventListener('click',event=>{
 if(!coming||!event.isTrusted||nav.contains(event.target))return
 finish()
},true)
const markActive=at=>[...nav.children].forEach((button,i)=>{button.classList.toggle('active',i===at);button.setAttribute('aria-current',i===at?'page':'false')})
// Only two icons move: the one that is left closes and the new one opens.
function turnIcons(from,to){
 const old=nav.children[from],next=nav.children[to]
 old?.classList.remove('played');next?.classList.remove('left')
 window.playIcon?.(old,'left',750)
 window.playIcon?.(next,'played',to===3?1900:1350)
}
// Makes another pane the front one while the track goes on. Its page is drawn when the track stops.
function open(target){
 leave(target)
 page=target;undrawn=true
 // A pane that was never drawn has nothing to show.
 if(!panes[target].content.children.length){draw();return}
}
// Lays the pane of another page beside the front one, or takes it from where it still glides, and
// opens it.
function leave(target){
 const near=gone.find(old=>old.page===target),way=near?near.from:target>page?1:-1
 gone=gone.filter(old=>old!==near)
 // Only the nearest pane stays at each side.
 gone=gone.filter(old=>Math.abs(track.x+old.from)<1.2)
 for(const old of gone)old.from-=way
 gone.push({pane:panes[page],from:-way,page})
 document.body.classList.add('paging')
 activate(target)
 settle()
 track.x+=way
 showTrack()
}
// Runs before the click reaches the app (motion.js).
window.turnPage=target=>{
 if(!panes||calm()||target===heading()||locked())return false
 // A second tap on the way keeps the speed of the first.
 const speed=stop(track),next=coming
 turnIcons(heading(),target)
 coming=null
 if(next)open(next.page)
 if(target<=last)open(target);else leave(target)
 run(track,0,speed)
 if(target<=last){
  markActive(target)
  const roll=stop(lens)
  nav.classList.remove('away')
  raise();run(lens,target,roll)
 }
 return true
}
// The app leaves a click alone if the page is already on its way in.
window.pageComing=target=>heading()===target&&(undrawn||!!coming)
const choose=at=>nav.children[at]?.click()

// A swipe along the menu goes one page on, in the direction of the finger. Nothing happens past the first and the last one.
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
 const target=heading()+Math.sign(dx)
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

// A sideways swipe over the page. The neighbours come in as they were last drawn, so nothing has to be
// drawn under the finger. Only a grip for moving cards keeps its own gesture.
const own='nav,dialog,#gate,[data-grip],.grip,:focus'
// A wide table or chart inside the page scrolls first, until it reaches its end.
function scrolls(target,dx){
 for(let el=target;el&&el!==document.body;el=el.parentElement){
  const rest=el.scrollWidth-el.clientWidth
  if(rest>1&&/auto|scroll/.test(getComputedStyle(el).overflowX)&&(dx>0?el.scrollLeft>1:el.scrollLeft<rest-1))return true
 }
 return false
}
function start(event){
 const touch=event.touches[0],{target}=event
 if(swipe){if(event.touches.length>1)end(event,false);return}
 if(!moving()||!panes||event.touches.length>1||page>last||locked()||dialog.open||!target.closest||target.closest(own))return
 swipe={x:touch.clientX,y:touch.clientY,active:false,finger:tracker(),target}
 swipe.finger.add(touch.clientX,event.timeStamp)
 // A redraw may take the touched element out of the page. The events still go to it, but to nothing
 // around it.
 target.addEventListener('touchmove',move,{passive:false})
 target.addEventListener('touchend',letGo)
 target.addEventListener('touchcancel',cancel)
}
function move(event){
 if(!swipe)return
 const touch=event.touches[0],dx=touch.clientX-swipe.x,dy=touch.clientY-swipe.y
 if(event.touches.length>1){end(event,false);return}
 swipe.finger.add(touch.clientX,event.timeStamp)
 if(!swipe.active){
  if(swipe.target.closest('.moving')){forget();return}
  // A thumb moves in an arc, so a slanted start still counts. In doubt the next move decides.
  if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.3){forget();return}
  if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*.8)return
  if(scrolls(swipe.target,dx)){forget();return}
  swipe.active=true
  // A page that is still gliding is caught where it is.
  stop(track);stop(lens);raise()
  swipe.base=coming?coming.from:0;swipe.page=heading();swipe.from=-track.x;swipe.lens=lens.x
  coming?.pane.el.classList.remove('next')
  // After a tap on a far page its neighbour takes the place of the page that has almost left.
  if(Math.abs(track.x)<.15)gone=gone.filter(old=>old.page===page+old.from)
  coming=null
  document.body.classList.add('paging')
  if(typeof hideChartTip==='function')hideChartTip()
  // What the finger did so far counts, so the page does not lag behind it.
  swipe.last=swipe.x+Math.sign(dx)*6;swipe.at=track.x
 }
 // While the page still rolls up or down, Safari does not let go of the touch. The swipe works anyway.
 if(event.cancelable)event.preventDefault()
 swipe.at+=(touch.clientX-swipe.last)/innerWidth
 swipe.last=touch.clientX
 // Past the first and the last page the track stands still.
 swipe.at=clamp(swipe.at,page-last,page)
 track.x=swipe.at
 place(Math.floor(-track.x));place(Math.ceil(-track.x))
 lens.x=clamp(swipe.lens-track.x-swipe.from,0,last);lens.up+=(1-lens.up)*.2
 if(!swipe.frame)swipe.frame=requestAnimationFrame(()=>{if(swipe?.active){swipe.frame=0;showTrack();showLens()}})
}
// Lays the page that belongs "k" screens from the front pane there, if it is not there yet.
function place(k){
 const there=gone.find(old=>old.from===k)
 if(!k||there)return there
 const next=page+k
 if(next<0||next>last)return
 gone=gone.filter(old=>old.page!==next)
 const entry={pane:panes[next],from:k,page:next}
 gone.push(entry)
 settle()
 return entry
}
function forget(){
 cancelAnimationFrame(swipe.frame)
 swipe.target.removeEventListener('touchmove',move)
 swipe.target.removeEventListener('touchend',letGo)
 swipe.target.removeEventListener('touchcancel',cancel)
 swipe=null
}
function end(event,done){
 if(!swipe)return
 const {active,finger}=swipe,v=done?clamp(finger.speed(event.timeStamp)/innerWidth,-5,5):0,{base,from,page:left}=swipe
 forget()
 if(!active)return
 showTrack();showLens()
 // Where the page would roll to decides, so a short quick flick is enough.
 const reach=-track.x-from-v*.3,next=place(clamp(Math.abs(reach)>.22?base+Math.sign(reach):base,-page,last-page))
 // Nothing but the start of the two animations may happen here.
 coming=next||null
 run(track,next?-next.from:0,v,true)
 run(lens,heading(),clamp(-v,-5,5),true)
 next?.pane.el.classList.add('next')
 // The icons measure the page, so they start a moment later.
 const target=heading()
 if(target!==left)setTimeout(()=>{if(heading()===target){turnIcons(left,target);markActive(target)}},50)
}
function letGo(event){if(!event.touches.length)end(event,true)}
function cancel(event){end(event,false)}
// A short page leaves room below it, and a swipe there counts too.
document.addEventListener('touchstart',start,{passive:true})
// Safari only lets a page stop a scroll if such a listener was there when the touch began.
document.addEventListener('touchmove',()=>{},{passive:false})

// Draws the resting pages in quiet moments, so that a swipe finds them ready and up to date.
let quietTime=0,aside=false
const picture=()=>[today,document.body.classList.contains('dark'),document.body.classList.contains('mask'),JSON.stringify(snapshot())].join()
function later(wait){clearTimeout(quietTime);if(panes)quietTime=setTimeout(prepare,wait)}
function prepare(){
 if(!panes||locked()||document.hidden)return
 if(track.moves||lens.moves||swipe||hold||dialog.open||performance.now()-panes[front].moved<300)return later(400)
 const now=picture(),next=[page-1,page+1,0,1,2,3,4].find(i=>i>=0&&i<=last&&i!==front&&panes[i].key!==now&&panes[i].parked)
 if(next===undefined)return
 const pane=panes[next],mine=panes[front].content,at=page,state={filters,filterOpen,trashOpen,summing,listLimit}
 aside=window.drawingAhead=true
 mine.removeAttribute('id');pane.content.id='view'
 page=next
 try{keepHeight(pane);draw()}finally{
  for(const part of [...pane.el.children])if(part!==pane.content)part.remove()
  pane.el.prepend(quiet(top.cloneNode(true)),quiet(header.cloneNode(true)))
  quiet(pane.content)
  pane.key=now
  mine.id='view'
  page=at
  ;({filters,filterOpen,trashOpen,summing,listLimit}=state)
  $('#title').textContent=pages[page];$('#arrange').hidden=page!==0
  markActive(page)
  redrawDials()
  aside=window.drawingAhead=false
 }
 later(120)
}
// Signing out empties the open page. The other pages must not stay behind either.
new MutationObserver(()=>{
 if(!panes||!locked())return
 clearTimeout(quietTime)
 undrawn=false
 for(const pane of panes)pane.key=''
 clear()
 panes.forEach((pane,i)=>{if(i!==front){pane.content.innerHTML='';pane.el.scrollTop=0}})
 settle()
}).observe(document.body,{attributes:true,attributeFilter:['class']})
const fit=()=>{if(phone.matches===!!panes)return;if(panes)unmount();else mount()}
phone.addEventListener('change',fit)
window.restLens=rest
fit()
rest()
})()
;(globalThis.loadedParts??=[]).push('0.27.0')
