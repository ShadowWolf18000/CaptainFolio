const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const nodes={}
const node=q=>nodes[q]??={hidden:false,classList:{remove(){},contains(){return false}},querySelector:node,insertAdjacentHTML(){},style:{},setAttribute(){},addEventListener(){}}
const env=vm.createContext({document:{querySelector:node,querySelectorAll:()=>[],addEventListener(){},body:node('body')},location:{protocol:'https:',hash:''},window:node('window'),console,setInterval(){},setTimeout(){},clearTimeout(){},AbortSignal,URLSearchParams})
const run=s=>vm.runInContext(s,env)
const html=fs.readFileSync('public/index.html','utf8')
let db
env.fetch=async (url,params)=>{
 assert.equal(url,'/api')
 const body=JSON.parse(params.body)
 if(body.action==='load')return Response.json(db)
 if(body.action==='save'){
  if(db.revision!==body.revision)return new Response('',{status:409})
  db={revision:db.revision+1,payload:body.payload}
  return Response.json({revision:db.revision})
 }
 throw Error('Unexpected request')
}
for(const [,src] of html.matchAll(/<script src="(.*?)">/g)){
 const file=src.split("?")[0]
 if(file==='cloud.js'){
  const payload=JSON.parse(run('JSON.stringify(snapshot())'))
  delete payload.categories
  db={revision:1,payload}
 }
 run(fs.readFileSync('public/'+file,'utf8'))
}
setImmediate(async()=>{
 assert.equal(run('ready'),true)
 await run('chain')
 const rev=db.revision
 run('targets[0]=555;draw();targets[0]=666;draw()')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(db.payload.targets[0],666)
 assert.equal(db.revision,rev+2)
 db={revision:db.revision+1,payload:{...db.payload,targets:[1,2,3]}}
 run('targets[0]=777;draw()')
 for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve))
 assert.equal(run('blocked'),true)
 assert.equal(db.payload.targets[0],1)
 console.log('Online session mock, consecutive edits and revision conflicts passed')
})
