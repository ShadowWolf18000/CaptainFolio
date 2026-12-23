// Renders the watch dials with one WebGL2 fragment shader. Every dial of a scene is a signed
// distance, so neighbouring rims flow into one case. One hidden context paints all scenes and
// copies them into plain canvases. Amounts stay HTML text above the canvas.
// Frames are painted only while something moves. Without WebGL the CSS and SVG dials remain.
const dialShader=`#version 300 es
precision highp float;
uniform vec2 res;uniform vec3 box;uniform int N;uniform vec4 D[8],V[8];uniform vec3 C[8];uniform vec2 ptr;uniform float dark;uniform vec3 caseC,lo,hi;uniform vec4 hair,K,M2;
out vec4 o;
#define BW K.x
#define SW K.y
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
// x: signed distance of the metal, y: outline of the whole case
vec2 metal(vec2 p){
 float b=9.,wb=9.,s=9.,ws=9.;
 for(int i=0;i<N;i++){float d=length(p-D[i].xy)-D[i].z;
  if(D[i].w>.5){b=smin(b,d-BW,.3);wb=min(wb,d);}else{s=smin(s,d-SW,.05);ws=min(ws,d);}}
 float m=smin(max(b,-wb),s,.075);
 return vec2(max(m,-ws),smin(b,s,.075));
}
float rim(float m){float t=clamp(-m/M2.x,0.,1.);return M2.y*(1.-(1.-t)*(1.-t));}
int owner(vec2 p){int k=-1;for(int i=0;i<N;i++)if(length(p-D[i].xy)<D[i].z+.01){k=i;if(D[i].w<.5)break;}
 for(int i=0;i<N;i++)if(D[i].w<.5&&length(p-D[i].xy)<D[i].z+.01)k=i;return k;}
float arc(vec2 q,float ra,float from,float to){float mid=(from+to)*.5,h=(to-from)*.5,c=cos(mid),s=sin(mid);
 q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);q.x=abs(q.x);
 return atan(q.x,q.y)<h?abs(length(q)-ra):length(q-ra*vec2(sin(h),cos(h)));}
struct F{float track,tube,mark;};
F parts(vec2 p,int i){
 F f=F(9.,9.,9.);if(i<0)return f;
 vec2 q=p-D[i].xy;float r=D[i].z,big=D[i].w,s=V[i].y;
 float hw=(big>.5?.021:clamp(r*.062,.0125,.02))*K.z,ra=r-(big>.5?.052:hw+.016);
 f.track=arc(q,ra,-s,s)-hw-.004;
 if(V[i].x>.004)f.tube=arc(q,ra,-s,-s+2.*s*V[i].x)-hw;
 if(r>.4&&K.w>0.){float a=atan(q.x,q.y),st=.5235988,k=floor(a/st+.5);
  if(abs(k*st)<s+.05){float e=a-k*st;vec2 u=vec2(length(q)*sin(e),length(q)*cos(e)-(ra-.075*r/.66-.012));
   bool major=mod(k,3.)==0.;vec2 z=major?vec2(.0085,.034):vec2(.0055,.022);vec2 w=abs(u)-z;f.mark=length(max(w,0.))+min(max(w.x,w.y),0.);}}
 return f;}
float height(vec2 p,int i){
 float m=metal(p).x;if(m<0.)return rim(m);
 F f=parts(p,i);float h=0.;
 h-=.009*smoothstep(.004,-.006,f.track);
 float hw=(D[max(i,0)].w>.5?.021:clamp(D[max(i,0)].z*.062,.0125,.02))*K.z;
 if(f.tube<0.){float d=f.tube+hw;h=sqrt(max(hw*hw-d*d,0.))*1.05;}
 if(f.mark<0.)h=.012*min(1.,-f.mark/.0045);
 return h;}
// A photo studio: sky softbox, side strip, dark horizon
float env(vec3 r){r.xy+=ptr*.22;
 float e=.30+.34*smoothstep(-.7,.9,r.y);
 e+=.95*smoothstep(.18,.5,r.y-.45*r.x)*smoothstep(1.,.62,r.y-.2*r.x);
 e+=.42*smoothstep(.45,.7,-r.x-.3*r.y)*smoothstep(1.,.8,-r.x);
 e-=.20*smoothstep(.1,.45,-r.y)*smoothstep(.8,.45,-r.y);
 e+=.30*smoothstep(.55,.85,-r.y+.5*r.x);
 return max(.06,.52+(e-.52)*1.38);}
void main(){
 vec2 p=(gl_FragCoord.xy/res-.5)*box.xy+vec2(0,box.z);float px=box.x/res.x;
 vec2 M=metal(p);int i=owner(p);
 float fall=metal(p+vec2(-.03,.075)).y;
 float drop=(dark>.5?.62:.38)*(1.-smoothstep(-.12,.13,fall))+(dark>.5?.4:.25)*(1.-smoothstep(-.02,.03,metal(p+vec2(-.006,.016)).y));
 vec4 back=vec4(mix(vec3(.23,.2,.12),vec3(0),dark),min(drop,.85));
 float inside=smoothstep(px,-px,M.y);
 if(inside<=0.){o=vec4(back.rgb*back.a,back.a);return;}
 float e=max(px*.8,.0012);
 vec3 n=normalize(vec3(height(p-vec2(e,0),i)-height(p+vec2(e,0),i),height(p-vec2(0,e),i)-height(p+vec2(0,e),i),2.*e));
 vec3 L=normalize(vec3(-.5+ptr.x*.35,.72+ptr.y*.35,.85));
 vec3 v=normalize(vec3(-p*.16,1.));vec3 r=reflect(-v,n);float E=env(r);
 vec3 mt=caseC;
 vec3 col;
 // bead-blasted metal: wide soft light, no mirror reflections, one fine lit edge
 float wrap=clamp((dot(n,L)+.35)/1.35,0.,1.);
 float sheen=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),9.);
 vec3 metalC=mt*(.50+.46*wrap*wrap+.12*sheen)+vec3(1.,.98,.94)*M2.z*smoothstep(.25,.8,dot(n.xy,normalize(L.xy)));
 metalC=mix(metalC,hair.rgb*(.72+.5*wrap),hair.a*smoothstep(px*1.3,0.,abs(M.x+.0045)-.0022));
 metalC*=1.+.018*(hash(dot(floor(gl_FragCoord.xy),vec2(12.99,78.23)))-.5);
 // dial face
 vec3 face=vec3(0);
 if(i>=0){vec2 u=p-D[i].xy;float R=D[i].z,l=length(u),a=atan(u.x,u.y);float sub=1.-D[i].w;
  float ray=hash(floor(a*230.))*.5+hash(floor(a*97.)+9.)*.5-.5;
  float sun=pow(abs(cos(a+.65-ptr.x*.7)),3.)*.75+pow(abs(cos(a-.75-ptr.x*.4)),8.)*.25;
  face=mix(lo,hi,sun*.8*M2.w+.12+.35*(1.-M2.w));
  face*=1.+ray*M2.w*(dark>.5?.13:.022)*smoothstep(.0,.25,l/R);
  if(R<.4)face*=1.+M2.w*(dark>.5?.09:.018)*sin(l*760.)*smoothstep(px*3.,px*1.2,.0083*.5*.6);
  face*=1.-(dark>.5?.24:.10)*smoothstep(.45,1.,l/R);
  face=mix(face,mix(lo,hi,.38),.6*smoothstep(R*.66,R*.3,l));
  F f=parts(p,i);
  if(R>.4){float st=.10471976,ka=a-floor(a/st+.5)*st;float tick=smoothstep(px,-px,abs(l*sin(ka))-.0016)*smoothstep(px,-px,abs(l-(R-.097*R/.66))-.008);
   if(abs(a)<V[i].y+.03)face=mix(face,dot(hi,vec3(.33))<.6?vec3(.80,.82,.80):vec3(.30,.34,.33),tick*.55*K.w);}
  float gr=smoothstep(px,-px,f.track);
  face=mix(face,face*(dot(hi,vec3(.33))<.6?.42:.80)*(.8+.35*max(dot(n,L),0.)),gr);
  // soft shadow of the enamel arc and of the metal rim
  float sh=0.;vec2 dir=normalize(L.xy);float sl=L.z/length(L.xy);
  if(M.x<.13)for(int k=1;k<=16;k++){float t=float(k)*.0062;float mm=metal(p+dir*t).x;if(mm<0.)sh=max(sh,smoothstep(0.,.022,rim(mm)-sl*t));}
  float ts=parts(p+dir*.013,i).tube;sh=max(sh,.55*smoothstep(.008,-.012,ts));
  sh=max(sh,.6*smoothstep(.004,-.003,parts(p+dir*.007,i).mark));
  float ao=smoothstep(.0,.05,M.x);
  face*=1.-(dark>.5?.55:.30)*sh;face*=mix(dark>.5?.55:.78,1.,ao);
  vec3 en=C[i];float df=max(dot(n,L),0.);
  vec3 tube=en*(.52+.56*df)+en*E*.08+vec3(1)*pow(max(dot(r,L),0.),30.)*.22;
  tube*=1.-.45*smoothstep(.0,.022,0.);
  face=mix(face,tube,smoothstep(px,-px,f.tube));
  vec3 mk=hair.rgb*(.55+.5*df+.25*E);
  face=mix(face,mk,smoothstep(px,-px,f.mark));
  // domed crystal: one very soft reflection
  float g=smoothstep(R*.99,R*.93,length(u))*smoothstep(R*.86,R*1.02,length(u-vec2(R*.16+ptr.x*.05,-R*.2+ptr.y*.05)))*step(0.,u.y-u.x*.4);
  face+=g*.035;
 }
 col=mix(face,metalC,smoothstep(px,-px,M.x));
 col=pow(clamp(col,0.,1.),vec3(.97));
 col+=(hash(dot(gl_FragCoord.xy,vec2(.071,.113)))-.5)/255.;
 o=vec4(mix(back.rgb*back.a,col,inside),mix(back.a,1.,inside));
}`
// The look of the dials. case: rim width, register rim width, arc width, index marks.
// metal: bevel, height, edge light, sunburst. "hair" is the fine line on the rim.
const dialStyle={
 shape:[.040,.024,.55,.8],metal:[.020,.030,.08,.35],
 light:{body:'#f4f6f8',low:'#142546',high:'#2a4678',hair:'#c9a566',teal:'#a9cdf5',gold:'#e5c17e',red:'#f08c9b'},
 dark:{body:'#18233c',low:'#203a68',high:'#355a90',hair:'#d9b878',teal:'#b7d8fb',gold:'#ecca8a',red:'#f5929f'}
}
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
 for(const name of ['res','box','N','D','V','C','ptr','dark','caseC','lo','hi','hair','K','M2'])dialUniforms[name]=gl.getUniformLocation(program,name)
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();dialGl=null
  for(const view of dialViews)view.stage.classList.remove('lit')
 })
 canvas.addEventListener('webglcontextrestored',()=>{dialGl=null;renderDials()})
 return gl
}
function paintView(view){
 const {stage,canvas,scene,tones}=view
 const width=stage.clientWidth
 if(!width)return
 dialGl??=startDialGl()
 const gl=dialGl,shape=scene[scene.slim&&width<dialSlimWidth?'slim':'wide'],[w,h,middle]=shape.box
 const density=Math.max(1.5,Math.min(2,window.devicePixelRatio||1))
 const columns=Math.round(width*dialMargin*density),lines=Math.round(columns*h/w)
 // The shared canvas only grows, so that scenes of different size do not reallocate it.
 if(gl.canvas.width<columns)gl.canvas.width=columns
 if(gl.canvas.height<lines)gl.canvas.height=lines
 if(canvas.width!==columns||canvas.height!==lines){canvas.width=columns;canvas.height=lines}
 const dark=document.body.classList.contains('dark'),colors=dialStyle[dark?'dark':'light']
 gl.viewport(0,0,columns,lines)
 gl.uniform2f(dialUniforms.res,columns,lines)
 gl.uniform3f(dialUniforms.box,w*dialMargin,h*dialMargin,middle)
 gl.uniform1i(dialUniforms.N,shape.dials.length)
 gl.uniform4fv(dialUniforms.D,shape.dials.flatMap(([x,y,r,big])=>[x,y,r,big]))
 gl.uniform4fv(dialUniforms.V,shape.dials.flatMap((d,i)=>[view.fills[i],d[4]*Math.PI/180,0,0]))
 gl.uniform3fv(dialUniforms.C,tones.flatMap(tone=>rgb(colors[tone])))
 gl.uniform2f(dialUniforms.ptr,...dialLight)
 gl.uniform1f(dialUniforms.dark,dark?1:0)
 gl.uniform3f(dialUniforms.caseC,...rgb(colors.body))
 gl.uniform3f(dialUniforms.lo,...rgb(colors.low));gl.uniform3f(dialUniforms.hi,...rgb(colors.high))
 gl.uniform4f(dialUniforms.hair,...rgb(colors.hair),1)
 gl.uniform4f(dialUniforms.K,...dialStyle.shape);gl.uniform4f(dialUniforms.M2,...dialStyle.metal)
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
 dialViews=[...document.querySelectorAll('canvas.dials3d')].map(canvas=>{
  const name=canvas.dataset.scene+canvas.dataset.key
  const goals=canvas.dataset.fills.split(',').map(value=>hidden?0:Number(value))
  const fills=calmMotion?.matches||hidden?[...goals]:shownFills.get(name)||goals.map(()=>0)
  return {name,canvas,stage:canvas.parentElement,scene:dialScenes[canvas.dataset.scene],tones:canvas.dataset.tones.split(','),goals,fills}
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
