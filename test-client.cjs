// Runs the real client scripts against a mocked page and gateway. Fictional data only.
const vm=require('node:vm'),fs=require('node:fs')
const html=fs.readFileSync('public/index.html','utf8')
const scripts=[...html.matchAll(/<script src="(.*?)">/g)].map(match=>match[1].split('?')[0])
const settle=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve))}
// Start the client against a mocked gateway. "prepare" may change the stored payload first.
async function start(prepare=()=>{}){
 const nodes={},files=[],server={db:null,saves:0,requests:[],save:null}
 const node=q=>nodes[q]??={hidden:false,classList:{add(){},remove(){},toggle(){return true},contains(){return false}},elements:{},style:{setProperty(){}},querySelector:node,insertAdjacentHTML(){},setAttribute(){},addEventListener(){},showModal(){},close(){}}
 const timers=[],store={},messages=[]
 const env=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({click(){}}),body:node('body')},location:{protocol:'https:',hash:'',pathname:'/',replace(){}},window:node('window'),console,setInterval(){},setTimeout(fn,delay){timers.push({fn,delay});return timers.length},clearTimeout(id){if(timers[id-1])timers[id-1].fn=null},localStorage:{getItem:key=>store[key]??null,setItem(key,value){store[key]=value},removeItem(key){delete store[key]}},AbortSignal,URLSearchParams,confirm:text=>{messages.push(text);return true},alert(text){messages.push(text)},
  Blob:class{constructor(parts){files.push(parts.join(''))}},URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}}})
 const run=s=>vm.runInContext(s,env)
 env.fetch=async(url,params)=>{
  const body=JSON.parse(params.body)
  server.requests.push(body.action)
  if(body.action==='load')return Response.json(server.db)
  if(body.action==='logout'&&server.logout)await server.logout
  if(server.answers?.[body.action])return server.answers[body.action](body)
  if(body.action!=='save')return Response.json({})
  server.saves++
  // "save" may replace the answer: 'lost' stores the data but fails, a number is an error status.
  const fault=server.save
  if(typeof fault==='number')return new Response('',{status:fault})
  if(server.db.revision!==body.revision)return new Response('',{status:409})
  server.db={revision:server.db.revision+1,payload:body.payload}
  if(fault==='lost')throw Error('Connection lost')
  return Response.json({revision:server.db.revision})
 }
 for(const file of scripts){
  if(file==='cloud.js'){
   const payload=JSON.parse(run('JSON.stringify(snapshot())'))
   prepare(payload)
   server.db={revision:1,payload}
  }
  run(fs.readFileSync('public/'+file,'utf8'))
 }
 await settle()
 return {run,node,server,files,store,timers,messages}
}
module.exports={start,settle}
