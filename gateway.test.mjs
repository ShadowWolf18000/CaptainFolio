import {onRequest} from './functions/api.js'
import assert from 'node:assert/strict'
const env={APP_ORIGIN:'https://example.test',SUPABASE_URL:'https://demo.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test'}
const post=(action,body={},cookie='',origin=env.APP_ORIGIN)=>onRequest({env,request:new Request(env.APP_ORIGIN+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,...body})})})
const cookie='__Host-cf-access=test; __Host-cf-refresh=refresh'
let owner=true,conflict=false
globalThis.fetch=async (url,options)=>{
 if(url.includes('token?'))return Response.json({access_token:'test',refresh_token:'refresh'})
 if(url.includes('logout'))return new Response('',{status:200})
 assert.equal(options.headers.Authorization,'Bearer test')
 if(options.method==='PATCH'){
  assert(url.includes('revision=eq.4'))
  assert.equal(JSON.parse(options.body).revision,5)
  return Response.json(conflict?[]:[{revision:5}])
 }
 return Response.json(owner?[{revision:4,payload:null}]:[])
}
assert.equal((await post('load')).status,401)
assert.equal((await post('load',{},cookie,'https://other.test')).status,403)
const login=await post('login',{email:'test@example.test',password:'fake'})
assert.equal(login.status,200)
assert(login.headers.getSetCookie().every(s=>s.includes('Secure; SameSite=Strict; Max-Age=3600')&&s.includes('HttpOnly')))
assert(!JSON.stringify(await login.json()).includes('refresh'))
// Staying logged in: long cookies, renewed with every request, gone after logout or a plain login.
const ages=response=>response.headers.getSetCookie().map(s=>/^__Host-cf-(\w+)=(.*?);.*Max-Age=(\d+)/.exec(s).slice(1).join(' '))
const kept=await post('login',{email:'test@example.test',password:'fake',stay:true})
assert.equal((await kept.json()).stay,true)
assert.deepEqual(ages(kept),['access test 34560000','refresh refresh 34560000','stay 1 34560000'])
const stayCookie=cookie+'; __Host-cf-stay=1'
assert.equal(ages(await post('touch',{},stayCookie))[2],'stay 1 34560000')
assert.equal(ages(await post('logout',{},stayCookie))[2],'stay  0')
assert.deepEqual(ages(await post('login',{email:'test@example.test',password:'fake'},stayCookie)),['access test 3600','refresh refresh 3600','stay  0'])
owner=false
assert.equal((await post('load',{},cookie)).status,401)
owner=true
const save=revision=>post('save',{revision,payload:{format:'CaptainFolio-4'}},cookie)
assert.equal((await save(3)).status,409)
assert.equal((await save(4)).status,200)
conflict=true
assert.equal((await save(4)).status,409)
assert.equal((await post('logout',{},cookie)).headers.getSetCookie().length,2)
console.log('Gateway mocks passed')
const {default:worker}=await import('./worker.js')
const assets={fetch:()=>new Response('asset')}
assert.equal(await (await worker.fetch(new Request(env.APP_ORIGIN+'/'),{ASSETS:assets})).text(),'asset')
assert.equal((await worker.fetch(new Request(env.APP_ORIGIN+'/api'),{ASSETS:assets})).status,403)
assert.equal((await worker.fetch(new Request(env.APP_ORIGIN+'/api',{method:'POST',headers:{Origin:env.APP_ORIGIN,'Content-Type':'application/json'},body:'{}'}),{ASSETS:assets})).status,503)
console.log('Workers route tests passed')
const mock=globalThis.fetch
const credentials={email:'test@example.test',password:'fake'}
let requests=0,mode='ok'
globalThis.fetch=async (url,options)=>{
 requests++
 if(options.redirect==='error')throw new TypeError('Unsupported redirect mode')
 assert.equal(options.redirect,'manual')
 if(mode==='redirect')return Response.redirect('https://other.test/',307)
 if(mode==='invalid')return Response.json({}, {status:400})
 return mock(url,options)
}
assert.equal((await post('login',{...credentials,password:''})).status,400)
assert.equal(requests,0)
assert.equal((await post('login',credentials)).status,200)
assert.equal(requests,2)
mode='invalid'
assert.equal((await post('login',credentials)).status,401)
mode='redirect'
const blocked=await post('login',credentials)
assert.equal(blocked.status,502)
assert.equal(blocked.headers.has('Set-Cookie'),false)
assert.equal(requests,4)
console.log('Workers compatibility, empty password, invalid credentials and redirect checks passed')

// A busy or unavailable provider must not end the session, and a rotated refresh token is never lost.
let databaseCalls=0,tokenStatus=503,databaseStatus=503
globalThis.fetch=async url=>{
 if(url.includes('token?'))return tokenStatus===200?Response.json({access_token:'new',refresh_token:'rotated'}):new Response('',{status:tokenStatus})
 return new Response('',{status:databaseCalls++===0?401:databaseStatus})
}
for(const [status,expected] of [[503,502],[429,429]]){
 databaseCalls=0;tokenStatus=status
 const response=await post('load',{},cookie)
 assert.equal(response.status,expected)
 assert.equal(response.headers.has('Set-Cookie'),false)
}
assert.equal((await post('login',credentials)).status,429)
databaseCalls=0;tokenStatus=400
const denied=await post('load',{},cookie)
assert.equal(denied.status,401)
assert(denied.headers.getSetCookie().every(s=>s.includes('Max-Age=0')))
databaseCalls=0;tokenStatus=200
const rotated=await post('load',{},cookie)
assert.equal(rotated.status,502)
assert.deepEqual(rotated.headers.getSetCookie().map(s=>s.split(';')[0]),['__Host-cf-access=new','__Host-cf-refresh=rotated'])
console.log('Provider outages keep the session and rotated tokens')

let historyStatus=200
const asked=[]
globalThis.fetch=async(url,options)=>{
 if(!url.includes('captain_history'))return Response.json([{revision:4}])
 asked.push([url,options.method,options.headers.Authorization])
 return historyStatus===200?Response.json(url.includes('id=eq.')?[{payload:{n:1}}]:[{id:7,revision:3}]):new Response('',{status:historyStatus})
}
assert.deepEqual(await (await post('history',{},cookie)).json(),{versions:[{id:7,revision:3}]})
assert.deepEqual(await (await post('version',{id:7},cookie)).json(),{payload:{n:1}})
assert(asked.every(([,method,token])=>method==='GET'&&token==='Bearer test'))
for(const id of ['7&select=*',0,-1,1.5,null])assert.equal((await post('version',{id},cookie)).status,400)
assert.equal(asked.length,2)
historyStatus=404
assert.equal((await post('history',{},cookie)).status,404)
assert.equal((await post('history')).status,401)
console.log('Version history is read-only and needs a session')

// The widget: a key instead of a login, only known figures, and nothing stored while it is off.
{
 const summary={date:'2026-12-23',limit:100,spent:40,today:5,free:900,next:{label:'Zene',amount:3,date:'2026-12-28'}}
 const calls=[]
 let rows=[{updated_at:'x'}],stored=null
 globalThis.fetch=async (url,options)=>{
  calls.push({url,method:options.method,body:options.body&&JSON.parse(options.body),headers:options.headers})
  if(url.includes('/rpc/'))return Response.json(JSON.parse(options.body).key==='k'.repeat(43)?stored:null)
  if(url.includes('captain_widget'))return options.method==='PATCH'?Response.json(rows):new Response(null,{status:options.method==='POST'?201:204})
  return Response.json([{revision:4}])
 }
 const send=async(action,body)=>{const r=await post(action,body,cookie);return [r.status,await r.json()]}
 assert.deepEqual(await send('widget',{summary:{...summary,entries:['secret']}}),[200,{on:true}])
 assert.deepEqual(calls.at(-1).body.summary,summary)
 rows=[];assert.deepEqual(await send('widget',{summary}),[200,{on:false}])
 assert.equal((await send('widget',{summary:{...summary,free:'x'}}))[0],400)
 assert.equal((await send('widget-on',{summary,hash:'short'}))[0],400)
 assert.deepEqual(await send('widget-on',{summary,hash:'a'.repeat(64)}),[200,{on:true}])
 assert(calls.at(-1).headers.Prefer.includes('merge-duplicates'))
 assert.deepEqual(await send('widget-off',{}),[200,{on:false}])
 assert.equal(calls.at(-1).method,'DELETE')
 stored=summary
 const read=(key,init={})=>worker.fetch(new Request(env.APP_ORIGIN+'/widget',{headers:key?{Authorization:'Bearer '+key}:{},...init}),{...env,ASSETS:assets})
 const before=calls.length
 assert.equal((await read()).status,401);assert.equal((await read('short')).status,401)
 assert.equal((await read('k'.repeat(43),{method:'POST'})).status,405)
 assert.equal(calls.length,before)
 assert.equal((await read('x'.repeat(43))).status,401)
 const good=await read('k'.repeat(43))
 assert.deepEqual([good.status,await good.json(),good.headers.get('Cache-Control')],[200,summary,'private, no-store'])
 console.log('Widget access passed')
}
