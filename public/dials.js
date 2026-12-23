// Renders the clock dials with one WebGL2 fragment shader. Each dial is a tinted glass case, a recessed
// face with minutes and hours, and a hand that runs round towards the goal. One hidden context
// paints all scenes and copies them into plain canvases. Amounts stay HTML text above the canvas.
// Frames are painted only while something moves. Without WebGL the CSS and SVG dials remain.
const dialShader=`#version 300 es
precision highp float;
uniform vec2 res,ptr;uniform vec3 box;uniform float night;uniform int N;uniform vec3 D[8];uniform float V[8];uniform vec3 rimC,faceC,markC,handC;
out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
const float T=6.2831853;
// distance to the nearest of n marks, sideways, in units of the radius
float marks(float an,float n,float q){return abs(fract(an/T*n+.5)-.5)*T/n*q;}
float bar(float side,float q,float w,float a,float b){return max(side-w,max(a-q,q-b));}
void main(){
 vec2 p=(gl_FragCoord.xy/res-.5)*box.xy+vec2(0,box.z);float px=box.x/res.x,unit=1./px;
 vec4 c=vec4(0);                       // straight colour and coverage
 vec2 L=normalize(vec2(.62,.78)+ptr*.35);
 vec3 shade=mix(vec3(.30,.13,.07),vec3(0),night);
 for(int i=0;i<N;i++){vec2 q=p-D[i].xy;float r=D[i].z,l=length(q),d=l-r;
  // wide soft daylight shadow and a close contact shadow
  float s=mix(.30,.55,night)*pow(smoothstep(r*.42,-r*.26,length(q+L*r*.17)-r),1.6)+.20*smoothstep(.030,-.020,length(q+L*.012)-r);
  vec2 rest=box.xy*.5-abs(p-vec2(0,box.z));       // fades out before the edge of the canvas
  s*=smoothstep(-px,px,d)*smoothstep(0.,.07,min(rest.x,rest.y));c=vec4(mix(c.rgb,shade*(c.a+(1.-c.a)),s),c.a+(1.-c.a)*s);
  if(d<px*2.){
   vec2 u=q/r,w=u/max(length(u),1e-4);float e=px/r,t=length(u),an=mod(atan(u.x,u.y)+T,T);
   vec3 l3=normalize(vec3(L,1.2));
   #define cov(x) smoothstep(e,-e,x)
   float side=dot(w,normalize(L));
   // case: a round ring of tinted glass. Light enters on one side and gathers on the other.
   float b=clamp((t-.965)/.035,-1.,1.);vec3 n=normalize(vec3(w*b*1.7,1.));
   vec3 m=rimC*mix(.50,1.16,smoothstep(-.1,1.,dot(n,l3)));
   m+=rimC*vec3(1.,.85,.75)*.30*(1.-b*b)*smoothstep(.1,1.,-side);
   m+=vec3(1.,.95,.9)*(.75*pow(max(dot(n,normalize(l3+vec3(0,0,1))),0.),60.)*smoothstep(-.2,.9,side)+.16*smoothstep(.6,.95,b)*smoothstep(.2,1.,-side));
   // recessed face
   float in1=cov(t-.93);
   vec3 f=faceC;float ray=h1(vec2(floor(an*90.),3.));
   f*=1.+.035*cos(2.*(an-.67))+.010*(ray-.5);              // faint brushed sweep
   f*=mix(.955,1.,cov(t-.735));                            // outer ring sits a step lower
   f*=1.+.10*(cov(abs(t-.735+.004*dot(w,L)/length(L))-.0035))*(-dot(w,L));
   f*=1.-.52*smoothstep(-.115,.0,length(u+L*.040)-.93)*smoothstep(-.7,.9,side+.25);
   // the middle is a raised, softly domed plate with its own shadow on the ring
   f*=1.-.20*(1.-cov(t-.735))*smoothstep(.055,-.02,length(u+L*.026)-.735);
   f*=1.+.05*cov(t-.735)*dot(u,normalize(L))/.735;
   f+=.16*smoothstep(.016,.0,abs(t-.722))*max(side,0.);f*=1.-.13*smoothstep(.016,.0,abs(t-.722))*max(-side,0.);
   // scale: minutes, hours, doubled at twelve
   float mi=bar(marks(an,60.,t),t,.0042,.862,.905),fine=smoothstep(34.,62.,r*unit);
   f=mix(f,markC,.62*fine*cov(mi));
   float top=min(an,T-an)*t,hs=marks(an,12.,t);
   float ho=top<.12?bar(abs(top-.026),t,.0125,.775,.905):bar(hs,t,.0125,.795,.905);
   vec2 us=u+L*.020;float ts=length(us),as=mod(atan(us.x,us.y)+T,T),tp=min(as,T-as)*ts;
   float hh=tp<.12?bar(abs(tp-.026),ts,.0125,.775,.905):bar(marks(as,12.,ts),ts,.0125,.795,.905);
   f*=1.-.32*smoothstep(.016,-.014,hh);
   f=mix(f,markC*mix(.86,1.1,smoothstep(-.012,.012,dot(vec2(w.y,-w.x),L)*hs)),cov(ho));
   if(V[i]>.003){
    float g=V[i]*T;
    f=mix(f,handC,cov(max(abs(t-.735)-.0085,(an-g)*t)));
    // a short hand rises from the arc to the scale and leaves the middle free for the amount
    vec2 hd=vec2(sin(g),cos(g));
    for(int k=0;k<2;k++){vec2 v=k==0?u+L*.036:u;float y=dot(v,hd),x=abs(dot(v,vec2(hd.y,-hd.x)));
     float wd=mix(.034,.003,clamp((y-.73)/.17,0.,1.));
     float ha=max(x-wd,max(.73-y,y-.90));
     if(k==0)f*=1.-.34*smoothstep(.022,-.018,ha);
     else f=mix(f,handC*(dot(v,vec2(hd.y,-hd.x))*dot(vec2(hd.y,-hd.x),L)>0.?1.12:.86),cov(ha));}
   }
   // the domed glass: a bright crescent towards the light, its echo opposite, a clear rim.
   // The middle stays calm, because the amounts are read there.
   vec2 ld=normalize(L);
   float crescent=smoothstep(.930,.920,t)*smoothstep(.925,.955,length(u+ld*.035))*smoothstep(.35,.95,side);
   float echo=smoothstep(.930,.920,t)*smoothstep(.915,.950,length(u-ld*.030))*smoothstep(.60,.98,-side);
   f=mix(f,vec3(1.,.99,.97),.75*crescent+.55*echo);
   f+=.05*smoothstep(.93,.2,length(u-ld*.42))*(1.-.5*night);
   f=mix(f,vec3(1),.18*smoothstep(.010,.0,abs(t-.922)));
   m=mix(m,f,in1);
   m+=(h1(gl_FragCoord.xy*.37)-.5)*.010;
   float a=smoothstep(px,-px,d);c=vec4(mix(c.rgb,m,a),c.a+(1.-c.a)*a);
  }}
 o=vec4(clamp(c.rgb,0.,1.)*c.a,c.a);
}`
const dialColors={rimC:'#a83f28',faceC:'#fbf4e8',markC:'#1c1512',handC:'#b03f26'}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
// The canvas is larger than its stage, so that the shadow is not cut off.
const dialMargin=1.16
const calmMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
let dialGl=null,dialUniforms={},dialBroken=false
let dialViews=[],dialLight=[0,0],lightTarget=[0,0],dialLoop=0,lastFrame=0,slowFrames=0,lightAllowed=true
const shownFills=new Map()
function startDialGl(){
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false})
 if(!gl)throw Error('WebGL2 is not available')
 const program=gl.createProgram()
 const corners='#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'
 for(const [type,source] of [[gl.VERTEX_SHADER,corners],[gl.FRAGMENT_SHADER,dialShader]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Dial shader failed')
 gl.useProgram(program)
 dialUniforms={}
 for(const name of ['res','box','N','D','V','ptr','night',...Object.keys(dialColors)])dialUniforms[name]=gl.getUniformLocation(program,name)
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();dialGl=null
  for(const view of dialViews)view.stage.classList.remove('lit')
 })
 canvas.addEventListener('webglcontextrestored',()=>{dialGl=null;renderDials()})
 return gl
}
function paintView(view){
 const {stage,canvas,scene}=view
 const width=stage.clientWidth
 if(!width)return
 dialGl??=startDialGl()
 const gl=dialGl,[w,h,middle]=scene.box
 const density=Math.max(1.5,Math.min(2,window.devicePixelRatio||1))
 const columns=Math.round(width*dialMargin*density),lines=Math.round(columns*h/w)
 // The shared canvas only grows, so that scenes of different size do not reallocate it.
 if(gl.canvas.width<columns)gl.canvas.width=columns
 if(gl.canvas.height<lines)gl.canvas.height=lines
 if(canvas.width!==columns||canvas.height!==lines){canvas.width=columns;canvas.height=lines}
 gl.viewport(0,0,columns,lines)
 gl.uniform2f(dialUniforms.res,columns,lines)
 gl.uniform3f(dialUniforms.box,w*dialMargin,h*dialMargin,middle)
 gl.uniform1i(dialUniforms.N,scene.dials.length)
 gl.uniform3fv(dialUniforms.D,scene.dials.flat())
 gl.uniform1fv(dialUniforms.V,view.fills)
 gl.uniform2f(dialUniforms.ptr,...dialLight)
 gl.uniform1f(dialUniforms.night,document.body.classList.contains('dark')?1:0)
 for(const [name,color] of Object.entries(dialColors))gl.uniform3f(dialUniforms[name],...rgb(color))
 gl.drawArrays(gl.TRIANGLES,0,3)
 const target=canvas.getContext('2d')
 target.clearRect(0,0,columns,lines)
 target.drawImage(gl.canvas,0,gl.canvas.height-lines,columns,lines,0,0,columns,lines)
 stage.classList.add('lit')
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
 // A device that cannot keep up keeps the dials but gives up the moving light.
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
 const hidden=document.body.classList.contains('mask')
 dialViews=[...document.querySelectorAll('#view canvas.dials3d')].map(canvas=>{
  const name=canvas.dataset.scene+canvas.dataset.key
  const goals=canvas.dataset.fills.split(',').map(value=>hidden?0:Number(value))
  const fills=calmMotion?.matches||hidden?[...goals]:shownFills.get(name)||goals.map(()=>0)
  return {name,canvas,stage:canvas.parentElement,scene:dialScenes[canvas.dataset.scene],goals,fills}
 })
 for(const view of dialViews)dialSizes?.observe(view.stage)
 // The first picture must not wait for a frame, or every save would flash the simple dials.
 paintViews()
 wakeDials()
}
document.addEventListener('pointermove',event=>{
 if(event.pointerType!=='mouse'||!lightAllowed||calmMotion?.matches||!dialViews.length)return
 lightTarget=[event.clientX/window.innerWidth*2-1,1-event.clientY/window.innerHeight*2]
 wakeDials()
})
;(globalThis.loadedParts??=[]).push('0.26.1')
