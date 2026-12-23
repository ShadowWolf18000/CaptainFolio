// The figures sent for the widget, and the widget code itself against a mocked Scriptable. Fictional data only.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),{start,settle}=require('./test-client.cjs')
const source=fs.readFileSync('public/widget-script.txt','utf8')
async function widget(data,{family='medium',date='2026-12-23T12:00:00',status=200,cache=null}={}){
 const texts=[],drawn=[],store={file:cache}
 const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':any(),set:()=>true,apply:()=>any(),construct:()=>any()})
 class Draw{constructor(){return new Proxy(this,{get:(t,k)=>k==='drawTextInRect'?s=>drawn.push(s):()=>any(),set:()=>true})}}
 class List{addText(s){texts.push(s);return {}}addImage(){return {centerAlignImage(){}}}addStack(){return new List}addSpacer(){}setPadding(){}centerAlignContent(){}layoutVertically(){}async presentMedium(){}}
 class Clock extends Date{constructor(...a){super(...a.length?a:[date])}}
 const env={DrawContext:Draw,ListWidget:List,Date:Clock,Color:Object.assign(class{},{dynamic(){},white(){}}),Font:Object.assign(class{},{systemFont(){},semiboldSystemFont(){}}),
  Path:class{move(){}addLine(){}closeSubpath(){}},Point:class{},Rect:class{},Size:class{},config:{widgetFamily:family,runsInWidget:true},Script:{setWidget(){},complete(){}},
  FileManager:{local:()=>({joinPath:(a,b)=>b,documentsDirectory:()=>'',fileExists:()=>store.file!==null,remove(){store.file=null},writeString(p,s){store.file=s},readString:()=>store.file})},
  Request:class{constructor(url){assert.equal(url,'https://example.test/widget')}async loadJSON(){assert.equal(this.headers.Authorization,'Bearer key');this.response={statusCode:status};if(!status)throw Error('offline');return data}}}
 await vm.runInNewContext('(async()=>{'+source.replace('{{ORIGIN}}','https://example.test').replace('{{KEY}}','key')+'\n})()',env)
 return {texts:texts.join('|').replaceAll('\u00a0',' '),drawn:drawn.join('|').replaceAll('\u00a0',' '),store}
}
async function main(){
 const app=await start()
 await settle();await settle()
 const summary=JSON.parse(app.run('JSON.stringify(widgetSummary())'))
 assert.deepEqual(Object.keys(summary),['date','limit','spent','today','free','next'])
 assert.equal(summary.spent,app.run("monthly('expense')"))
 assert.equal(summary.free,app.run('sum(wallet().filter((v,i)=>accounts[i].type!==2))'))
 assert(summary.next.date>summary.date)
 // The mocked gateway answers without "on": the widget stays off, and nothing is sent after that.
 app.run('widgetOn=false')
 const sent=()=>app.server.requests.filter(r=>r==='widget').length,before=sent()
 app.run('targets[0]=4321;draw()');await settle();await settle()
 assert.equal(sent(),before)
 app.server.answers={widget:()=>Response.json({on:true})}
 app.run('widgetOn=null;targets[0]=4322;draw()');await settle();await settle()
 assert.equal(sent(),before+1);assert.equal(app.run('widgetOn'),true)

 const data={date:'2026-12-23',limit:290000,spent:201400,today:3490,free:1412600,next:{label:'Spotify',amount:2490,date:'2026-12-28'}}
 const now=await widget(data)
 assert.equal(now.drawn,'Maradt|88 600 Ft|31%')
 assert.equal(now.texts,'Ma költöttél|3 490 Ft|Szabad egyenleg|1 412 600 Ft|Spotify, 12. 28.|2 490 Ft')
 // Older figures on a new day and in a new month.
 assert((await widget(data,{date:'2026-12-24T08:00:00'})).texts.startsWith('Ma költöttél|0 Ft'))
 const january=await widget(data,{date:'2027-01-01T08:00:00'})
 assert.equal(january.drawn,'Maradt|290 000 Ft|100%');assert(!january.texts.includes('Spotify'))
 assert.equal((await widget({...data,spent:300000})).drawn,'Túllépve|-10 000 Ft|0%')
 // The lock screen shows no amounts.
 for(const family of ['accessoryInline','accessoryCircular','accessoryRectangular']){
  const {texts,drawn}=await widget(data,{family})
  assert((texts+drawn).includes('31%')&&!(texts+drawn).includes('Ft')&&!texts.includes('Spotify'))
 }
 // Offline it shows the last figures. A revoked key also removes them from the phone.
 const cache=JSON.stringify(data)
 assert.equal((await widget(null,{status:0,cache})).drawn,now.drawn)
 const revoked=await widget({}, {status:401,cache})
 assert(revoked.texts.includes('kikapcsoltad'));assert.equal(revoked.store.file,null)
 console.log('Widget figures, new days, lock screen and revoked keys passed')
}
main().catch(error=>{console.error(error);process.exitCode=1})
