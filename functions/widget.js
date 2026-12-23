// Read-only endpoint of the phone widget. It has no login and no cookies: the widget sends its own
// key, and the database returns the small stored summary only if the key fits (database/widget.sql).
export async function onRequest({request,env}){
 const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 if(request.method!=='GET')return reply(405)
 const key=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization')||'')?.[1]
 if(!key)return reply(401)
 const base=(env.SUPABASE_URL||'').replace(/\/$/,'')
 if(!env.SUPABASE_PUBLISHABLE_KEY||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||new URL(request.url).origin!==env.APP_ORIGIN)return reply(503)
 try{
  const response=await fetch(base+'/rest/v1/rpc/captain_widget_read',{method:'POST',redirect:'manual',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({key})})
  if(!response.ok)return reply(502)
  const summary=await response.json()
  return summary?reply(200,summary):reply(401)
 }catch{return reply(502)}
}
