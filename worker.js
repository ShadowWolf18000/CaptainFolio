import {onRequest} from './functions/api.js'
import {onRequest as onWidget} from './functions/widget.js'
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/api')return onRequest({request,env})
  if(url.pathname==='/widget')return onWidget({request,env})
  return env.ASSETS.fetch(request)
 }
}
