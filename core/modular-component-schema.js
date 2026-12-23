import { id,int,label,z } from './registry.js'
import {check} from './raster.js'
export const componentPoint=z.tuple([int(0,256),int(0,256)])
export const modularComponentSchema=z.strictObject({
  kind:label,
  sockets:z.array(z.strictObject({name:id,point:componentPoint,accepts:z.array(label).min(1).max(8)})).max(16)
})
export function normalizeModularComponent(definition,width,height){
  const c=modularComponentSchema.parse(definition)
  check(new Set(c.sockets.map(s=>s.name)).size===c.sockets.length,'Duplicate modular socket name')
  for(const s of c.sockets){
    check(s.point[0]<=width&&s.point[1]<=height,'Modular socket is outside the native source canvas')
    check(new Set(s.accepts).size===s.accepts.length,'Duplicate accepted component kind on modular socket')
  }
  return {kind:c.kind,sockets:c.sockets.map(s=>({...s,accepts:[...s.accepts].sort()})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)}
}
