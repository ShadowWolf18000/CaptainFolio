// Same-origin Cloudflare Pages gateway. Only the Supabase publishable key is used.
const ACCESS='__Host-cf-access', REFRESH='__Host-cf-refresh',STAY='__Host-cf-stay'
// Browsers keep a cookie for 400 days at most. Every request starts the period again.
const HOUR=3600,LONGEST=400*24*HOUR
const cookie=(key,value,age)=>key+'='+encodeURIComponent(value)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(value?age:0)
// Only the figures that the widget shows may pass.
function widgetSummary(s){
 const whole=n=>Number.isSafeInteger(n),date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)
 if(!s||!date(s.date)||![s.limit,s.spent,s.today,s.free].every(whole))return null
 const n=s.next
 if(n&&!(typeof n.label==='string'&&n.label.length<=60&&whole(n.amount)&&date(n.date)))return null
 return {date:s.date,limit:s.limit,spent:s.spent,today:s.today,free:s.free,next:n?{label:n.label,amount:n.amount,date:n.date}:null}
}
export async function onRequest({request,env}){
 const headers=new Headers({'Cache-Control':'private, no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'})
 const reply=(status,data={})=>new Response(JSON.stringify(data),{status,headers})
 const origin=new URL(request.url).origin
 if(request.method!=='POST'||request.headers.get('Origin')!==origin||request.headers.get('Content-Type')!=='application/json')return reply(403)
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY||origin!==env.APP_ORIGIN)return reply(503)
 const base=env.SUPABASE_URL.replace(/\/$/,'')
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base))return reply(503)
 // "stay" is the owner's choice for this device at login. "stayed" is what the browser has stored.
 let stay=false,stayed=false
 const updateCookies=(a='',r='')=>{
  const age=stay?LONGEST:HOUR
  headers.delete('Set-Cookie')
  headers.append('Set-Cookie',cookie(ACCESS,a,age))
  headers.append('Set-Cookie',cookie(REFRESH,r,age))
  if(stay||stayed)headers.append('Set-Cookie',cookie(STAY,stay&&a?'1':'',age))
 }
 const expire=()=>{updateCookies();return reply(401)}
 let stage='parse-request'
 try{
  if(+request.headers.get('Content-Length')>10000000)return reply(413)
  const data=await request.json(),action=data.action
  const cookies=Object.fromEntries((request.headers.get('Cookie')||'').split('; ').map(s=>s.split('=')))
  let access=decodeURIComponent(cookies[ACCESS]||''),refresh=decodeURIComponent(cookies[REFRESH]||'')
  stayed=cookies[STAY]==='1'
  stay=action==='login'?data.stay===true:stayed
  const call=async(path,method='GET',body,token='')=>{
   const h={apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'}
   if(token)h.Authorization='Bearer '+token
   if(method==='PATCH')h.Prefer='return=representation'
   if(method==='POST'&&path.startsWith('/rest/v1/'))h.Prefer='resolution=merge-duplicates,return=minimal'
   stage=path.startsWith('/auth/v1/token')?'auth-token':path.startsWith('/rest/v1/')?'database': 'auth-other'
   const response=await fetch(base+path,{method,headers:h,body:body?JSON.stringify(body):undefined,redirect:'manual'})
   // Never forward credentials or tokens to a redirect target.
   if(response.status>=300&&response.status<400){
    console.warn('CaptainFolio blocked redirect',stage,response.status)
    throw new Error('Unexpected upstream redirect')
   }
   if(!response.ok)console.warn('CaptainFolio upstream status',stage,response.status)
   return response
  }
  const auth=(path,body)=>call('/auth/v1/'+path,'POST',body)
  if(action==='logout'){
   updateCookies()
   if(access)await call('/auth/v1/logout?scope=local','POST',{},access)
   return reply(200)
  }
  if(action==='reset'){
   const res=await auth('recover?redirect_to='+encodeURIComponent(origin+'/'),{email:data.email})
   return reply(res.status===429?429:res.status>=500?502:200)
  }
  if(action==='recover'){
   if(!data.token||!data.password||data.password.length<12)return reply(400)
   const result=await call('/auth/v1/user','PUT',{password:data.password},data.token)
   if(!result.ok)return reply(400)
   await call('/auth/v1/logout','POST',{},data.token)
   updateCookies();return reply(200)
  }
  let unavailable=0
  async function getSession(grant,body){
   const result=await auth('token?grant_type='+grant,body)
   // An unavailable or busy provider says nothing about the credentials.
   if(result.status===429||result.status>=500){unavailable=result.status===429?429:502;return false}
   if(!result.ok)return false
   const session=await result.json()
   access=session.access_token;refresh=session.refresh_token
   return !!access&&!!refresh
  }
  if(action==='login'){
   if(typeof data.password!=='string'||!data.password||typeof data.email!=='string'||!data.email.trim())return reply(400)
   if(!await getSession('password',{email:data.email,password:data.password}))return unavailable?reply(unavailable):expire()
  }
  if(!access||!refresh)return expire()
  const table='/rest/v1/captain_state'
  const check=()=>call(table+'?select=revision'+(['login','load'].includes(action)?',payload':''),'GET',null,access)
  let result=await check()
  if(result.status===401){
   if(await getSession('refresh_token',{refresh_token:refresh})){
    // The old refresh token is used up. Keep the new one even if a later step fails.
    updateCookies(access,refresh)
    result=await check()
   }else if(unavailable)return reply(unavailable)
  }
  if(!result.ok)return result.status===401?expire():reply(502)
  const [row]=await result.json()
  if(!row)return expire()
  updateCookies(access,refresh)
  if(['login','load','touch'].includes(action))return reply(200,{...row,stay})
  if(action==='history'||action==='version'){
   if(action==='version'&&(!Number.isSafeInteger(data.id)||data.id<1))return reply(400)
   const res=await call('/rest/v1/captain_history?'+(action==='history'?'select=id,revision,saved_at,bytes&order=id.desc&limit=100':'select=payload&id=eq.'+data.id),'GET',null,access)
   // 404 also means that the history migration has not been applied yet.
   if(!res.ok)return reply(res.status===404?404:502)
   const rows=await res.json()
   if(action==='history')return reply(200,{versions:rows})
   return rows[0]?reply(200,rows[0]):reply(404)
  }
  if(['widget','widget-on','widget-off'].includes(action)){
   const place='/rest/v1/captain_widget'
   let res
   if(action==='widget-off')res=await call(place+'?owner_id=not.is.null','DELETE',null,access)
   else{
    const summary=widgetSummary(data.summary)
    if(!summary||action==='widget-on'&&!/^[0-9a-f]{64}$/.test(data.hash))return reply(400)
    const body={summary,updated_at:new Date().toISOString()}
    // Refreshing changes an existing row only, so nothing is stored while the widget is off.
    res=action==='widget'?await call(place+'?owner_id=not.is.null&select=updated_at','PATCH',body,access)
     :await call(place+'?on_conflict=owner_id','POST',{...body,key_hash:data.hash},access)
   }
   // 404 means that the widget migration has not been applied yet.
   if(!res.ok)return res.status===404&&action==='widget'?reply(200,{on:false}):reply(res.status===404?404:502)
   return reply(200,{on:action==='widget'?(await res.json()).length>0:action==='widget-on'})
  }
  if(action==='password'){
   if(typeof data.password!=='string'||data.password.length<12)return reply(400)
   const res=await call('/auth/v1/user','PUT',{password:data.password},access)
   if(!res.ok)return reply(400)
   await call('/auth/v1/logout','POST',{},access)
   updateCookies();return reply(200)
  }
  if(action==='save'){
   if(!Number.isSafeInteger(data.revision)||!['CaptainFolio-4','CaptainFolio-5'].includes(data.payload?.format))return reply(400)
   if(row.revision!==data.revision)return reply(409)
   const patch=await call(table+'?revision=eq.'+data.revision+'&select=revision','PATCH',
    {revision:data.revision+1,payload:data.payload,updated_at:new Date().toISOString()},access)
   if(!patch.ok)return reply(502)
   const [updated]=await patch.json()
   return updated?reply(200,updated):reply(409)
  }
  return reply(400)
 }catch(error){console.error('CaptainFolio gateway failure',stage,error instanceof TypeError?'TypeError':error instanceof SyntaxError?'SyntaxError':'OtherError');return reply(502)}
}
