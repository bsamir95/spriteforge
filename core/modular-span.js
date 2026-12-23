import { createHash } from 'node:crypto'
import { id,int,label,register,tools,z } from './registry.js'
import { check } from './raster.js'
import { findAsset } from './store.js'
import { normalizeModularComponent } from './modular-component-schema.js'

const nativePoint=z.tuple([int(0,256),int(0,256)])
const signedPoint=z.tuple([int(-256,256),int(-256,256)])
const moduleFields={sourceAssetId:id,layerIds:z.array(id).min(1).max(8),name:label.optional()}
const startSchema=z.strictObject({...moduleFields,outSocket:id})
const repeatSchema=z.strictObject({...moduleFields,inSocket:id,outSocket:id})
const endSchema=z.strictObject({...moduleFields,inSocket:id})
const overlaySchema=z.strictObject({...moduleFields,x:int(-256,256),y:int(-256,256),sourceAnchor:nativePoint.optional()})
const trackSchema=z.strictObject({origin:signedPoint,step:signedPoint,count:int(1,12).optional(),
  start:startSchema.optional(),repeat:repeatSchema,end:endSchema.optional()})
const recipeSchema=z.strictObject({name:label,width:int(1,256),height:int(1,256),category:label.default('Props'),
  pivot:nativePoint.optional(),collision:z.strictObject({x:int(0,256),y:int(0,256),width:int(1,256),height:int(1,256)}).optional(),
  count:int(1,12),tracks:z.array(trackSchema).min(1).max(8),overlays:z.array(overlaySchema).max(24).optional()})
const shape={recipe:recipeSchema}
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const example={recipe:{name:'Extended enclosure',width:128,height:64,pivot:[64,56],count:2,
  tracks:[{origin:[8,16],step:[16,0],start:{sourceAssetId:'left',layerIds:['left-layer'],outSocket:'right'},
    repeat:{sourceAssetId:'middle',layerIds:['middle-layer'],inSocket:'left',outSocket:'right'},
    end:{sourceAssetId:'right',layerIds:['right-layer'],inSocket:'left'}}]}}
function partIdentity(module){
  return {sourceAssetId:module.sourceAssetId,layerIds:module.layerIds,...(module.name===undefined?{}:{name:module.name})}
}
function descriptor(c,module){
  const a=findAsset(c.p,module.sourceAssetId)
  check(a.modularComponent,'Span modules need registered custom component definitions')
  return normalizeModularComponent(a.modularComponent,a.width,a.height)
}
function socket(d,name){
  const s=d.sockets.find(s=>s.name===name)
  check(s,'Named span attachment socket does not exist')
  return s
}
function connection(parent,parentSocket,child,childSocket){
  check(parentSocket.accepts.includes(child.kind)&&childSocket.accepts.includes(parent.kind),
    'Module kind compatibility rejected by span attachment sockets')
}
function expand(c,recipe){
  const parts=[]
  let requested=recipe.overlays?.length??0,layers=(recipe.overlays??[]).reduce((n,m)=>n+m.layerIds.length,0)
  for(const tr of recipe.tracks){
    const n=tr.count??recipe.count
    requested+=n+Number(Boolean(tr.start))+Number(Boolean(tr.end))
    layers+=n*tr.repeat.layerIds.length+(tr.start?.layerIds.length??0)+(tr.end?.layerIds.length??0)
  }
  check(requested<=24,'An expanded span can have at most 24 parts')
  check(layers<=24,'An expanded span can have at most 24 layers')
  const tracks=[]
  for(const [trackIndex,tr] of recipe.tracks.entries()){
    const count=tr.count??recipe.count
    const [dx,dy]=tr.step
    check(dx!==0||dy!==0,'Native span step must not be zero')
    const repeat=descriptor(c,tr.repeat),entry=socket(repeat,tr.repeat.inSocket),exit=socket(repeat,tr.repeat.outSocket)
    check(exit.point[0]-entry.point[0]===dx&&exit.point[1]-entry.point[1]===dy,
      'Native span step must equal the repeat module socket delta')
    // A repeat module must genuinely be reusable even for a selected count
    // of one. It cannot rely on a currently-unused incompatible connector.
    connection(repeat,exit,repeat,entry)
    let previousIndex=null,previousSocket=null
    const firstIndex=parts.length,appendStart=(m,x,y)=>parts.push({...partIdentity(m),x,y,sourceAnchor:[0,0]})
    const appendAttached=(m,socketName)=>{
      parts.push({...partIdentity(m),attachment:{parentPart:previousIndex,parentSocket:previousSocket,socket:socketName}})
    }
    if(tr.start){
      const d=descriptor(c,tr.start),s=socket(d,tr.start.outSocket)
      connection(d,s,repeat,entry)
      appendStart(tr.start,...tr.origin)
      previousIndex=parts.length-1;previousSocket=tr.start.outSocket
    }
    const repeatIndices=[]
    for(let i=0;i<count;i++){
      if(previousIndex===null)appendStart(tr.repeat,...tr.origin)
      else appendAttached(tr.repeat,tr.repeat.inSocket)
      previousIndex=parts.length-1;previousSocket=tr.repeat.outSocket
      repeatIndices.push(previousIndex)
    }
    if(tr.end){
      const d=descriptor(c,tr.end),s=socket(d,tr.end.inSocket)
      connection(repeat,exit,d,s)
      appendAttached(tr.end,tr.end.inSocket)
    }
    tracks.push({trackIndex,count,step:tr.step,origin:tr.origin,firstPart:firstIndex,lastPart:parts.length-1,repeatIndices})
  }
  parts.push(...(recipe.overlays??[]))
  const expanded={name:recipe.name,width:recipe.width,height:recipe.height,category:recipe.category,
    ...(recipe.pivot?{pivot:recipe.pivot}:{}),...(recipe.collision?{collision:recipe.collision}:{}),parts}
  return {expanded,tracks}
}
function underlying(c,o){
  check(o.expectedVersion!==undefined,'Pin the current project version before expanding modules')
  const {expanded,tracks}=expand(c,o.recipe)
  const tool=tools.get('modular_assembly.preview'),preview=tool.run(c,tool.schema.parse({projectId:c.p.id,expectedVersion:o.expectedVersion,recipe:expanded}))
  // Attachments above are native coordinates resolved by the same reviewed
  // assembly engine. Check actual repeat placement rather than guessing
  // from source dimensions, including diagonal/vertical/negative steps.
  for(const t of tracks){
    const [dx,dy]=t.step
    const origins=t.repeatIndices.map(i=>preview.partPlacements[i].origin)
    for(let i=1;i<origins.length;i++)check(origins[i][0]-origins[i-1][0]===dx&&origins[i][1]-origins[i-1][1]===dy,'Expanded repeat origin differs from the native step')
  }
  const recipe={...o.recipe,pivot:preview.recipe.pivot},fingerprint=createHash('sha256')
    .update(JSON.stringify(['modular-span-v1',recipe,preview.fingerprint,tracks])).digest('hex')
  return {preview,recipe,tracks,fingerprint}
}
register('modular_span.preview',
  'Expand native start/repeat/end module rows or columns by integer socket steps and review the same modular assembly renderer. Shared count with optional per-track override, explicit canvas/pivot/collision, optional one-off overlays, no scaling, no clipping, no automatic pixel art or collision. Returns a reusable span recipe and ordinary expanded assembly recipe.',
  shape,example,(c,o)=>{
    const {preview,recipe,tracks,fingerprint}=underlying(c,o)
    return {...preview,recipe,expandedRecipe:preview.recipe,tracks,fingerprint}
  },'read')
register('modular_span.apply',
  'Save the exact reviewed repeat/cap span as independent native editable layers in one Undo, using the modular assembly engine. No source changes, no stretch/rescale; re-preview changed parameters or source definitions.',
  {...shape,fingerprint:stamp},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
    const {preview,recipe,tracks,fingerprint}=underlying(c,o)
    check(o.fingerprint===fingerprint,'Modular span changed; preview it again','CONFLICT')
    const tool=tools.get('modular_assembly.apply')
    const saved=tool.run(c,tool.schema.parse({projectId:c.p.id,expectedVersion:o.expectedVersion,recipe:preview.recipe,fingerprint:preview.fingerprint}))
    return {...saved,recipe,expandedRecipe:saved.recipe,tracks,reviewedFingerprint:fingerprint}
  })
