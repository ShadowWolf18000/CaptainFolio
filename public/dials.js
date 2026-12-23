// Draws the clock dials as solid 3D models with WebGL2: a glass case turned on a lathe, a recessed
// face with a raised plate, hour blocks, a bead that shows the progress and a hand above them. The
// viewer sits in front of the middle of the screen, so a dial shows its side as it moves away from
// there, and it swings once when its page opens. One hidden context paints all scenes and
// copies them into plain canvases. Amounts stay HTML text that turns together with the dial.
// Frames are painted only while something moves. Without WebGL the CSS and SVG dials remain.
// Lengths are in units of the radius. Height 0 is the plate that carries the text.
const dialFloor=-.05,dialRing=.735
const shadowShader=`#version 300 es
precision highp float;
uniform vec2 res;uniform vec3 box,D,light;uniform float night;
out vec4 o;
void main(){
 vec2 p=(gl_FragCoord.xy/res-.5)*box.xy+vec2(0,box.z);vec2 L=normalize(light.xy);
 vec2 q=p-D.xy;float r=D.z;
 // a wide soft daylight shadow and a close contact shadow, both fading before the canvas ends
 float s=mix(.30,.55,night)*pow(smoothstep(r*.42,-r*.26,length(q+L*r*.17)-r),1.6)+.22*smoothstep(.045*r+.01,-.03,length(q+L*r*.05)-r);
 vec2 rest=box.xy*.5-abs(p-vec2(0,box.z));
 s*=smoothstep(0.,.07,min(rest.x,rest.y));
 o=vec4(mix(vec3(.30,.13,.07),vec3(0),night)*s,s);
}`
const modelCorners=`#version 300 es
layout(location=0) in vec3 at;layout(location=1) in vec3 normal;layout(location=2) in float part;
uniform vec3 box,D;uniform vec2 turn;uniform float fill;
out vec3 P,n;flat out int kind;
void main(){
 kind=int(part+.5);P=at;n=normal;
 if(kind==4){float g=fill*6.2831853;mat2 m=mat2(cos(g),-sin(g),sin(g),cos(g));P.xy=m*P.xy;n.xy=m*n.xy;}
 vec2 c=cos(turn),s=sin(turn);
 vec3 v=vec3(P.x*c.y+P.z*s.y,P.y,-P.x*s.y+P.z*c.y);
 v=vec3(v.x,v.y*c.x+v.z*s.x,-v.y*s.x+v.z*c.x)*D.z;
 // perspective as seen from the middle of the scene
 vec2 eye=vec2(0,box.z);float far=box.x*1.9;
 vec2 q=(D.xy+v.xy-eye)*far/(far-v.z);
 gl_Position=vec4(q/(box.xy*.5),-v.z/(D.z*2.),1);
}`
const modelShader=`#version 300 es
precision highp float;
in vec3 P,n;flat in int kind;
uniform vec3 D,light,view;uniform vec2 res;uniform vec3 box;uniform float night,fill;uniform vec3 rimC,faceC,markC,handC;
out vec4 o;
const float T=6.2831853,ring=${dialRing};
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// distance to the nearest of n marks, sideways
float marks(float an,float n,float q){return abs(fract(an/T*n+.5)-.5)*T/n*q;}
float bar(float side,float q,float w,float a,float b){return max(side-w,max(a-q,q-b));}
void main(){
 vec3 N=normalize(n),l=normalize(light),h=normalize(l+view);
 vec2 u=P.xy,L=normalize(light.xy);float t=length(u),e=box.x/res.x/D.z,an=mod(atan(u.x,u.y)+T,T);
 vec2 w=u/max(t,1e-4);float side=dot(w,L),lit=dot(N,l);vec3 m;float a=1.;
 #define cov(x) smoothstep(e,-e,x)
 if(kind==0){                            // tinted glass case: light enters on one side and gathers on the other
  m=rimC*mix(.42,1.17,smoothstep(-.25,1.,lit));
  m+=rimC*vec3(1.,.85,.75)*.32*N.z*N.z*smoothstep(.1,1.,-side);
  m+=rimC*vec3(1.,.8,.7)*.35*smoothstep(-.05,-.17,P.z)*smoothstep(.2,1.,-side)*step(.95,t);
  m+=vec3(1.,.95,.9)*(.75*pow(max(dot(N,h),0.),70.)+.20*pow(1.-max(dot(N,view),0.),3.));
  m*=mix(.62,1.,t<.95?smoothstep(${dialFloor},.03,P.z):smoothstep(-.24,-.08,P.z));
 }else if(kind==1){                      // face and plate with the shadows that the parts above cast
  float plate=step(t,ring-.0005);
  m=faceC*(1.+.035*cos(2.*(an-.67))+.010*(h1(vec2(floor(an*90.),3.))-.5));
  m*=mix(.955,1.,plate)*max(.80,1.+1.1*(lit-l.z));
  m*=1.-.52*smoothstep(-.115,.0,length(u+L*mix(.055,.035,plate))-.93)*smoothstep(-.7,.9,side+.25);
  m*=1.-.24*(1.-plate)*smoothstep(.055,-.02,length(u+L*.030)-ring);
  m*=1.+.05*plate*dot(u,L)/ring;
  m+=.22*pow(max(dot(N,h),0.),90.)*plate*smoothstep(.69,.72,t);
  float fine=smoothstep(34.,62.,D.z/box.x*res.x);
  m=mix(m,markC,.62*fine*(1.-plate)*cov(bar(marks(an,60.,t),t,.0042,.862,.905)));
  vec2 us=u+L*.022;float ts=length(us),as=mod(atan(us.x,us.y)+T,T),tp=min(as,T-as)*ts;
  float hh=tp<.12?bar(abs(tp-.026),ts,.0125,.775,.905):bar(marks(as,12.,ts),ts,.0125,.795,.905);
  m*=1.-.36*(1.-plate)*smoothstep(.016,-.012,hh);
  if(fill>.003){vec2 hd=vec2(sin(fill*T),cos(fill*T)),v=u+L*.042;float y=dot(v,hd),x=abs(dot(v,vec2(hd.y,-hd.x)));
   m*=1.-.34*(1.-plate)*smoothstep(.022,-.018,max(x-mix(.034,.003,clamp((y-.73)/.17,0.,1.)),max(.73-y,y-.90)));}
 }else if(kind==2){                      // hour blocks
  m=markC*(.7+.5*max(lit,0.))+vec3(1.,.95,.9)*.14*pow(max(dot(N,h),0.),24.);
 }else if(kind==5){                      // clear watch glass. It gathers its light at the edge, away from the amounts.
  vec2 see=view.xy*.55;float rim=smoothstep(.930,.918,t);
  float glow=rim*smoothstep(.905,.955,length(u+L*.045+see*.2))*smoothstep(.20,.95,side);
  float echo=rim*smoothstep(.905,.950,length(u-L*.036+see*.2))*smoothstep(.55,.98,-side);
  // a window mirrored in the dome: a pale curved pane on the light side, which wanders as the dial turns
  float pane=smoothstep(.0,.012,.80-length(u-L*.60+see))*smoothstep(-.25,.95,dot(u,L));
  float low=smoothstep(.0,.03,length(u-L*.16+see*.5)-.90)*smoothstep(.35,.95,-side)*rim;
  // the ground edge of the glass
  float edge=smoothstep(.010,.0,abs(t-.914))*(.30+.45*abs(side)),dim=smoothstep(.012,.0,abs(t-.900))*.10;
  float white=clamp(.62*glow+.38*echo+mix(.17,.13,night)*pane+.14*low+edge,0.,1.);
  a=clamp(white+dim*(1.-white),0.,1.);
  o=vec4(vec3(.985,.995,1.)*white+vec3(.16,.12,.10)*dim*(1.-white),a);return;
 }else{                                  // progress bead and hand
  if(kind==3&&an>fill*T)discard;
  m=handC*(.62+.62*max(lit,0.))+vec3(1.,.9,.85)*.35*pow(max(dot(N,h),0.),40.);
 }
 m+=(h1(gl_FragCoord.xy*.37)-.5)*.010;
 o=vec4(clamp(m,0.,1.),1);
}`
// The model as triangles: place, normal and part. Parts: 0 case, 1 face, 2 hour blocks, 3 bead,
// 4 hand (pointing to twelve, turned in the shader), 5 glass.
function dialModel(){
 const data=[],ranges=[]
 const put=(place,normal,part)=>data.push(...place,...normal,part)
 // Turns a profile of [radius, height, normal outwards, normal upwards] round the axis.
 const lathe=(profile,part,steps=144)=>{
  const at=(k,[r,z,out,up])=>{const g=k/steps*Math.PI*2,s=Math.sin(g),c=Math.cos(g);put([r*s,r*c,z],[out*s,out*c,up],part)}
  for(let i=1;i<profile.length;i++)for(let k=0;k<steps;k++){
   const p=profile[i-1],q=profile[i]
   at(k,p);at(k+1,p);at(k,q);at(k,q);at(k+1,p);at(k+1,q)
  }
 }
 const flat=(corners,part)=>{
  const [a,b,c]=corners,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i])
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],sign=n[2]<-1e-9?-1:1,size=Math.hypot(...n)*sign
  for(let i=2;i<corners.length;i++)for(const corner of [corners[0],corners[i-1],corners[i]])put(corner,n.map(v=>v/size),part)
 }
 const round=(r,z,wide,high,from,to,steps)=>Array.from({length:steps+1},(_,i)=>{
  const g=from+(to-from)*i/steps,size=Math.hypot(Math.cos(g)/wide,Math.sin(g)/high)
  return [r+wide*Math.cos(g),z+high*Math.sin(g),Math.cos(g)/wide/size,Math.sin(g)/high/size]
 })
 const part=build=>{const start=data.length/7;build();ranges.push([start,data.length/7-start])}
 part(()=>{
  lathe([[.955,-.24,.8,-.6],[.985,-.215,.97,-.24],[1,-.17,1,0],...round(.965,.02,.035,.05,0,Math.PI,18),[.93,dialFloor,-1,0]],0)
  const dome=[]
  for(let i=0;i<=10;i++){const r=.712*i/10,tip=-.03*r;dome.push([r,-.012*(r/.712)**2,-tip,1])}
  lathe([[.93,dialFloor,0,1],[dialRing,dialFloor,0,1]],1)
  lathe([[dialRing,dialFloor,1,0],[dialRing-.002,-.030,1,.1],[dialRing-.008,-.017,.75,.66],[.718,-.0125,.25,.97],[.712,-.012,.03,1]],1)
  lathe(dome.reverse(),1)
  for(let hour=0;hour<12;hour++)for(const shift of hour?[0]:[-.026,.026]){
   const g=hour*Math.PI/6,s=Math.sin(g),c=Math.cos(g),low=hour?.795:.775,edge=.0045
   const spot=(x,y,z)=>[(x+shift)*c+y*s,-(x+shift)*s+y*c,z]
   const frame=(cut,z)=>[[-.0125+cut,low+cut],[.0125-cut,low+cut],[.0125-cut,.905-cut],[-.0125+cut,.905-cut]].map(([x,y])=>spot(x,y,z))
   const layers=[frame(0,dialFloor),frame(0,-.026),frame(edge,-.021)]
   for(let i=1;i<3;i++)for(let k=0;k<4;k++){
    const next=(k+1)%4,corners=[layers[i-1][k],layers[i-1][next],layers[i][next],layers[i][k]]
    flat(corners,2)
   }
   flat(layers[2],2)
  }
 })
 part(()=>{
  lathe(round(dialRing+.002,-.018,.0095,.013,-.6,Math.PI+.6,10),3)
  const ridge=[[0,.725,.012],[0,.905,-.004]],left=[[-.034,.725,-.014],[-.003,.905,-.014]],right=left.map(([x,y,z])=>[-x,y,z])
  flat([left[0],ridge[0],ridge[1],left[1]],4);flat([ridge[0],right[0],right[1],ridge[1]],4);flat([left[0],right[0],ridge[0]],4)
 })
 part(()=>lathe(Array.from({length:9},(_,i)=>{const r=.93*(1-i/8);return [r,.02+.035*(1-(r/.93)**2),.08*r,1]}),5))
 return {data:new Float32Array(data),ranges}
}
const dialColors={rimC:'#a83f28',faceC:'#fbf4e8',markC:'#1c1512',handC:'#b03f26'}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
// The canvas is larger than its stage, so that the shadow is not cut off.
const dialMargin=1.16
const calmMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
let dialGl=null,dialShadow=null,dialSolid=null,dialRanges=[],dialBroken=false
let dialViews=[],dialLight=[0,0],lightTarget=[0,0],dialLoop=0,lastFrame=0,slowFrames=0,lightAllowed=true
const shownFills=new Map(),dialSwings=new Map()
let dialPage=-1
function linkDial(gl,corners,colours){
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,corners],[gl.FRAGMENT_SHADER,colours]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Dial shader failed')
 const places={}
 for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){const {name}=gl.getActiveUniform(program,i);places[name]=gl.getUniformLocation(program,name)}
 return {program,places}
}
function startDialGl(){
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:true})
 if(!gl)throw Error('WebGL2 is not available')
 dialShadow=linkDial(gl,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}',shadowShader)
 dialSolid=linkDial(gl,modelCorners,modelShader)
 const {data,ranges}=dialModel()
 dialRanges=ranges
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 for(const [index,size,start] of [[0,3,0],[1,3,12],[2,1,24]]){gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,28,start)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LEQUAL)
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();dialGl=null
  for(const view of dialViews)view.stage.classList.remove('lit')
 })
 canvas.addEventListener('webglcontextrestored',()=>{dialGl=null;renderDials()})
 return gl
}
// The angles of one dial in radians, around the level and the upright axis, as in CSS.
function dialTurn(view,index){
 // A push that dies away. It starts and ends in the resting place.
 const time=view.since===null?0:Math.max(0,view.since-index*.07),wave=Math.exp(-1.9*time)*Math.sin(3.4*time)*(1-Math.exp(-7*time))
 return [.16+view.place[1]*.42+wave*.35,view.place[0]*.30-wave*1.15]
}
// The matrix that the vertex shader uses, the other way round: from the room into the dial.
function intoDial([x,y,z],[a,b]){
 const up=y*Math.cos(a)-z*Math.sin(a),near=y*Math.sin(a)+z*Math.cos(a)
 return [x*Math.cos(b)-near*Math.sin(b),up,x*Math.sin(b)+near*Math.cos(b)]
}
function paintView(view){
 const {stage,canvas,scene}=view
 const width=stage.clientWidth
 if(!width)return
 const rect=stage.getBoundingClientRect(),still=calmMotion?.matches||!lightAllowed
 // Nothing to see: the next scroll into view paints it.
 view.seen=rect.bottom>-40&&rect.top<window.innerHeight+40
 if(view.painted&&!view.seen)return
 const limit=value=>Math.max(-.6,Math.min(.6,value))
 view.place=still?[0,0]:[limit((rect.x+rect.width/2)/window.innerWidth-.5),limit(.5-(rect.y+rect.height/2)/window.innerHeight)]
 dialGl??=startDialGl()
 const gl=dialGl,[w,h,middle]=scene.box
 const density=Math.max(1.5,Math.min(2,window.devicePixelRatio||1))
 const columns=Math.round(width*dialMargin*density),lines=Math.round(columns*h/w)
 // The shared canvas only grows, so that scenes of different size do not reallocate it.
 if(gl.canvas.width<columns)gl.canvas.width=columns
 if(gl.canvas.height<lines)gl.canvas.height=lines
 if(canvas.width!==columns||canvas.height!==lines){canvas.width=columns;canvas.height=lines}
 gl.viewport(0,0,columns,lines)
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
 const size=[w*dialMargin,h*dialMargin,middle],night=document.body.classList.contains('dark')?1:0
 const light=[.62+dialLight[0]*.35,.78+dialLight[1]*.35,1.2]
 for(const {program,places} of [dialShadow,dialSolid]){
  gl.useProgram(program)
  gl.uniform2f(places.res,columns,lines);gl.uniform3f(places.box,...size);gl.uniform1f(places.night,night)
 }
 for(const [name,color] of Object.entries(dialColors))gl.uniform3f(dialSolid.places[name],...rgb(color))
 scene.dials.forEach((dial,i)=>{
  const turn=dialTurn(view,i)
  view.faces[i]?.style.setProperty('--turn',`rotateX(${turn[0].toFixed(4)}rad) rotateY(${turn[1].toFixed(4)}rad)`)
  gl.useProgram(dialShadow.program)
  gl.uniform3f(dialShadow.places.D,...dial);gl.uniform3f(dialShadow.places.light,...light)
  gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3)
  // Later dials lie on top of earlier ones, whatever their height is.
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(dialSolid.program)
  gl.uniform3f(dialSolid.places.D,...dial);gl.uniform2f(dialSolid.places.turn,...turn);gl.uniform1f(dialSolid.places.fill,view.fills[i])
  gl.uniform3f(dialSolid.places.light,...intoDial(light,turn));gl.uniform3f(dialSolid.places.view,...intoDial([0,0,1],turn))
  const [body,hand,glass]=dialRanges
  gl.drawArrays(gl.TRIANGLES,...body)
  if(view.fills[i]>.003)gl.drawArrays(gl.TRIANGLES,...hand)
  gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,...glass);gl.depthMask(true)
 })
 const target=canvas.getContext('2d')
 target.clearRect(0,0,columns,lines)
 target.drawImage(gl.canvas,0,gl.canvas.height-lines,columns,lines,0,0,columns,lines)
 stage.classList.add('lit');view.painted=true
}
function paintViews(){
 if(dialBroken)return
 try{dialViews.forEach(paintView)}
 catch{
  // Keep the simple dials if the graphics driver refuses the shader.
  dialBroken=true
  for(const view of dialViews)view.stage.classList.remove('lit')
 }
}
function dialFrame(time){
 // While pages slide on a phone, the hands wait (pager.js). Drawing them would make the slide stutter.
 if(document.body.classList.contains('paging')){lastFrame=time;dialLoop=requestAnimationFrame(dialFrame);return}
 const elapsed=Math.min(.05,(time-lastFrame)/1000)
 // A device that cannot keep up keeps the dials but gives up the movement in space.
 if(lastFrame&&time-lastFrame>45&&++slowFrames>12){lightAllowed=false;lightTarget=[0,0]}
 lastFrame=time
 let moving=false
 for(const view of dialViews){
  view.goals.forEach((goal,i)=>{
   const gap=goal-view.fills[i]
   if(Math.abs(gap)<.0015)view.fills[i]=goal
   else{view.fills[i]+=gap*Math.min(1,elapsed*5);moving=true}
  })
  shownFills.set(view.name,[...view.fills])
  if(view.since!==null&&view.seen){
   view.since=view.since>3.6||!lightAllowed?null:view.since+elapsed
   dialSwings.set(view.name,view.since);moving=true
  }
 }
 dialLight=dialLight.map((value,i)=>value+(lightTarget[i]-value)*Math.min(1,elapsed*7))
 if(Math.hypot(lightTarget[0]-dialLight[0],lightTarget[1]-dialLight[1])>.004)moving=true
 paintViews()
 dialLoop=moving&&!dialBroken&&dialViews.length?requestAnimationFrame(dialFrame):0
}
function wakeDials(){
 if(dialLoop||dialBroken||!dialViews.length)return
 lastFrame=performance.now()
 dialLoop=requestAnimationFrame(dialFrame)
}
const dialSizes=typeof ResizeObserver==='function'?new ResizeObserver(wakeDials):null
// Called after every redraw of the page and after a change of theme or privacy mode.
function renderDials(){
 dialSizes?.disconnect()
 const hidden=document.body.classList.contains('mask'),ahead=!!window.drawingAhead
 // Dials swing once when their page opens, but not while the pager draws a page in advance.
 if(!ahead&&dialPage!==page){dialPage=page;dialSwings.clear()}
 dialViews=[...document.querySelectorAll('#view canvas.dials3d')].map(canvas=>{
  const name=canvas.dataset.scene+canvas.dataset.key
  const goals=canvas.dataset.fills.split(',').map(value=>hidden?0:Number(value))
  const fills=calmMotion?.matches||hidden?[...goals]:shownFills.get(name)||goals.map(()=>0)
  const stage=canvas.parentElement
  const since=calmMotion?.matches||!lightAllowed?null:dialSwings.has(name)?dialSwings.get(name):ahead?null:0
  return {name,canvas,stage,scene:dialScenes[canvas.dataset.scene],goals,fills,since,place:[0,0],faces:[...stage.children].filter(child=>child.matches('.face'))}
 })
 for(const view of dialViews)dialSizes?.observe(view.stage)
 // The first picture must not wait for a frame, or every save would flash the simple dials.
 paintViews()
 wakeDials()
}
// Scrolling moves the dials past the viewer. Each page scrolls on its own on phones, so this listens
// to all of them.
document.addEventListener('scroll',()=>{if(lightAllowed&&!calmMotion?.matches)wakeDials()},{capture:true,passive:true})
// The light, not the dials, follows the mouse a little.
document.addEventListener('pointermove',event=>{
 if(event.pointerType!=='mouse'||!lightAllowed||calmMotion?.matches||!dialViews.length)return
 lightTarget=[event.clientX/window.innerWidth*2-1,1-event.clientY/window.innerHeight*2]
 wakeDials()
})
;(globalThis.loadedParts??=[]).push('0.27.0')
