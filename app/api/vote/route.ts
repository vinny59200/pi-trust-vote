import {env} from 'cloudflare:workers'
import {handle} from '../../../lib/api.mjs'
const route=(request:Request)=>handle(request,env)
export {route as GET,route as POST,route as PUT,route as DELETE}
