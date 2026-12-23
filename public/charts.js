// The net worth chart, and the tooltip that it shares with the yearly plan. The pointer picks a
// point, or the line between two points, by its horizontal place alone, so no precise aim is needed.
let wealthPoints=[]
const shortDate=date=>date.replaceAll('-','.')+'.'
function graph(){
 const items=sorted().reverse(),points=[{value:sum(accounts.map(a=>a.opening))+assetValue()-debtTotal()}]
 for(const e of items)points.push({value:points.at(-1).value+net(e),entry:e})
 const values=points.map(p=>p.value),high=Math.max(...values),low=Math.min(...values)
 points.forEach((p,i)=>{p.x=i*600/(points.length-1||1);p.y=120-106*(p.value-low)/(high-low||1)})
 wealthPoints=points
 const line=points.map(p=>p.x+','+p.y).join(' ')
 // Dots are HTML, because the drawing itself is stretched. A long history has no room for them.
 const dots=points.length>60?'':points.map((p,i)=>`<i data-dot="${i}" style="left:${(p.x/6).toFixed(3)}%;top:${(p.y/1.32).toFixed(3)}%"></i>`).join('')
 return `<div class="chart-box" data-chart="wealth" tabindex="0" role="group" aria-label="Számlaegyenlegek tranzakciónként, az eszközök mai értékével. A nyilakkal léptethető."><svg class="chart" viewBox="0 0 600 132" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--hero-line)" stop-opacity=".38"/><stop offset="1" stop-color="var(--hero-line)" stop-opacity="0"/></linearGradient></defs><path d="M0 20H600M0 67H600M0 114H600" stroke="currentColor" opacity=".16" stroke-dasharray="4 5"/><polygon fill="url(#fade)" points="0,132 ${line} 600,132"/><polyline fill="none" stroke="var(--hero-line)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${line}"/><path class="chart-part"/></svg>${dots}</div>`
}
const tipRow=(label,value,style='')=>`<div><span>${label}</span><b class="money ${style}">${value}</b></div>`
const change=n=>(n>0?'+':'')+money(n)
const tone=n=>n<0?'neg':n>0?'pos':''
// What a tooltip says about point "index", or about the line from "index" to the next point.
function wealthTip(index,between){
 const point=wealthPoints[index],next=wealthPoints[index+1]
 if(!between){
  const e=point.entry
  return `<strong>${e?safe(e.label):'Nyitóérték'}</strong><small>${e?shortDate(e.date)+' · '+safe(e.kind==='transfer'?accounts[e.account].name+' → '+accounts[e.target].name:categories[e.category]):'Az első tranzakció előtt'}</small>${e?tipRow(e.kind==='transfer'?'Átvezetve':e.kind==='income'?'Bevétel':'Kiadás',e.kind==='transfer'?money(e.amount):change(net(e)),tone(net(e))):''}${tipRow('Nettó vagyon',money(point.value))}`
 }
 const difference=next.value-point.value,from=point.entry?.date,to=next.entry.date
 return `<strong>${difference>0?'Emelkedés':difference<0?'Csökkenés':'Nincs változás'}</strong><small>${from&&from!==to?shortDate(from)+' – ':''}${shortDate(to)} · ${safe(next.entry.label)}</small>${tipRow('Előtte',money(point.value))}${tipRow('Utána',money(next.value))}${tipRow('Változás',change(difference),tone(difference))}`
}
function planTip(index,between){
 const data=planForecast(),now=data[index],next=data[index+1]
 if(!between)return `<strong>${months[index]}</strong><small>Szabadon elkölthető hó végén</small>${tipRow('A terv',money(now.cases[0].free),tone(Math.min(0,now.cases[0].free)))}${tipRow('B terv',money(now.cases[1].free),tone(Math.min(0,now.cases[1].free)))}${tipRow('Különbség · B − A',change(now.delta))}<hr>${tipRow('Érkező fizetés · A',money(now.cases[0].salary))}${tipRow('Érkező fizetés · B',money(now.cases[1].salary))}${tipRow('Kiadások',money(now.spent))}${tipRow('Félretéve',money(plan.rows[index].reserved))}<em>Kattints a hónap szerkesztéséhez</em>`
 const moves=[0,1].map(j=>next.cases[j].free-now.cases[j].free)
 return `<strong>${months[index]} → ${months[index+1]}</strong><small>Így változik a szabad pénzed</small>${tipRow('A terv',change(moves[0]),tone(moves[0]))}${tipRow('B terv',change(moves[1]),tone(moves[1]))}`
}
const charts={
 wealth:{size:()=>wealthPoints.length,place:x=>x/600*(wealthPoints.length-1),x:i=>wealthPoints[i].x,lines:()=>[wealthPoints.map(p=>[p.x,p.y])],text:wealthTip},
 plan:{size:()=>12,place:x=>(x-90)/60,x:i=>90+60*i,lines:()=>planLines,text:planTip}
}
let chartTip=null
function hideChartTip(){
 if(!chartTip)return
 chartTip.hidden=true
 for(const el of document.querySelectorAll('[data-dot].on'))el.classList.remove('on')
 for(const el of document.querySelectorAll('.chart-part'))el.removeAttribute('d')
}
function showChartTip(box,index,between){
 const chart=charts[box.dataset.chart],svg=box.querySelector('svg'),matrix=svg.getScreenCTM(),part=svg.querySelector('.chart-part')
 if(!matrix||document.body.classList.contains('mask'))return hideChartTip()
 if(!chartTip){
  chartTip=document.createElement('div')
  chartTip.className='chart-tip';chartTip.setAttribute('role','status')
  document.body.append(chartTip)
 }
 const html=chart.text(index,between)
 if(chartTip.innerHTML!==html)chartTip.innerHTML=html
 chartTip.hidden=false
 for(const el of box.querySelectorAll('[data-dot]'))el.classList.toggle('on',+el.dataset.dot===index||between&&+el.dataset.dot===index+1)
 if(between)part.setAttribute('d',chart.lines().map(line=>`M${line[index]}L${line[index+1]}`).join(''));else part.removeAttribute('d')
 const spots=chart.lines().flatMap(line=>between?[line[index],line[index+1]]:[line[index]])
 const x=matrix.a*(between?(chart.x(index)+chart.x(index+1))/2:chart.x(index))+matrix.e
 const ys=spots.map(([,y])=>matrix.d*y+matrix.f),top=Math.min(...ys),bottom=Math.max(...ys)
 const {offsetWidth:w,offsetHeight:h}=chartTip,below=top-h-16<8
 chartTip.style.left=Math.max(8,Math.min(document.documentElement.clientWidth-w-8,x-w/2))+'px'
 chartTip.style.top=(below?Math.min(innerHeight-h-8,bottom+16):top-h-16)+'px'
}
function pointChart(target,clientX){
 // A swipe between the pages of a phone is not about the chart under it.
 if(document.body.classList.contains('paging'))return
 const box=target?.closest?.('[data-chart]'),matrix=box?.querySelector('svg').getScreenCTM()
 if(!matrix)return hideChartTip()
 const chart=charts[box.dataset.chart],last=chart.size()-1
 const place=Math.max(0,Math.min(last,chart.place((clientX-matrix.e)/matrix.a))),near=Math.round(place)
 const step=last?(chart.x(1)-chart.x(0))*matrix.a:0,onPoint=!last||Math.abs(place-near)*step<=Math.min(14,step*.3)
 showChartTip(box,onPoint?near:Math.min(last-1,Math.floor(place)),!onPoint)
}
document.addEventListener('pointermove',event=>pointChart(event.target,event.clientX))
document.addEventListener('pointerdown',event=>pointChart(event.target,event.clientX))
document.addEventListener('scroll',hideChartTip,true)
document.addEventListener('focusout',hideChartTip)
document.addEventListener('keydown',event=>{
 const box=event.target.closest?.('.chart-box')
 if(event.key==='Escape')hideChartTip()
 if(!box||!['ArrowLeft','ArrowRight'].includes(event.key))return
 event.preventDefault()
 const last=charts[box.dataset.chart].size()-1,at=+(box.dataset.at??last+1)
 box.dataset.at=Math.max(0,Math.min(last,at+(event.key==='ArrowLeft'?-1:1)))
 showChartTip(box,+box.dataset.at,false)
})
;(globalThis.loadedParts??=[]).push('0.28.1')
