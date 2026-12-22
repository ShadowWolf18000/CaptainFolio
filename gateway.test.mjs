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
