// The page ground: irregular carbon shards laid at random over the whole window, so nothing repeats.
// It is painted once per size and theme.
let groundKey='',groundHeight=0
function layGround(){
 const canvas=document.querySelector('#ground'),x=canvas?.getContext?.('2d')
 if(!x)return
 // Phones change the window height while scrolling. The ground only ever grows.
 const w=window.innerWidth,h=groundHeight=Math.max(groundHeight,window.innerHeight)
 const dark=document.body.classList.contains('dark'),key=[w,h,dark].join()
 if(key===groundKey)return
 groundKey=key
 canvas.style.width=w+'px';canvas.style.height=h+'px'
 const k=Math.min(2,window.devicePixelRatio||1);canvas.width=w*k;canvas.height=h*k;x.scale(k,k)
 let s=20261223;const rnd=()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
 const n=Math.round(w*h/1500)
 for(let i=0;i<n;i++){
  const a=rnd()*Math.PI,l=46+rnd()**2*190,b=10+rnd()*30,shine=Math.cos(a*2-.9)*.5+.5,j=()=>(rnd()-.5)*b*1.5
  x.save();x.translate(rnd()*w,rnd()*h);x.rotate(a)
  x.beginPath();x.moveTo(-l/2+j(),-b/2);x.lineTo(l/2+j(),-b/2);x.lineTo(l/2+j(),b/2);x.lineTo(-l/2+j(),b/2);x.closePath()
  const g=x.createLinearGradient(-l/2,0,l/2,0),[c,p]=dark?['255,226,205',.055*shine]:['92,58,38',.068*(1-shine)]
  // each shard covers the ones below, then takes its own light
  x.globalCompositeOperation='destination-out';x.globalAlpha=.6;x.fill();x.globalAlpha=1;x.globalCompositeOperation='source-over'
  g.addColorStop(0,`rgba(${c},${p*.35})`);g.addColorStop(.3+rnd()*.4,`rgba(${c},${p})`);g.addColorStop(1,`rgba(${c},${p*.35})`)
  x.fillStyle=g;x.fill();x.clip();x.beginPath()
  for(let y=-b/2+rnd()*3;y<b/2;y+=1.4+rnd()*1.6){x.moveTo(-l,y);x.lineTo(l,y)}
  x.lineWidth=.6;x.strokeStyle=`rgba(${c},${dark?.012+.036*shine:.008+.026*(1-shine)})`;x.stroke();x.restore()
 }
}
window.addEventListener('resize',layGround)
;(globalThis.loadedParts??=[]).push('0.26.1')
