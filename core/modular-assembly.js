import { createHash } from 'node:crypto'
import { edit, id, int, label, register, result, z } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { digest, findAsset } from './store.js'
import { orderedLayers } from './layer-placement.js'
import { modularComponentSchema, normalizeModularComponent } from './modular-component-schema.js'

const maxSide=256,maxLayers=24
const nativePoint=z.tuple([int(0,maxSide),int(0,maxSide)])
const partFields={sourceAssetId:id,layerIds:z.array(id).min(1).max(8),name:label.optional()}
const partSchema=z.union([
  z.strictObject({...partFields,x:int(-maxSide,maxSide),y:int(-maxSide,maxSide),sourceAnchor:nativePoint.optional()}),
  z.strictObject({...partFields,attachment:z.strictObject({parentPart:int(0,23),parentSocket:id,socket:id})})
])
const recipeSchema=z.strictObject({
  name:label,width:int(1,maxSide),height:int(1,maxSide),category:label.default('Props'),
  pivot:nativePoint.optional(),
  collision:z.strictObject({x:int(0,maxSide),y:int(0,maxSide),width:int(1,maxSide),height:int(1,maxSide)}).optional(),
  parts:z.array(partSchema).min(1).max(24),
  contactGuard:z.strictObject({radius:int(1,8),minPixels:int(1,64)}).optional(),
})
const shape={recipe:recipeSchema}
const example={recipe:{name:'Cottage',width:128,height:112,pivot:[64,100],
  parts:[{sourceAssetId:'walls',layerIds:['wall'],x:0,y:0},{sourceAssetId:'roof',layerIds:['roof'],x:0,y:0}]}}
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const scaleFields=['pixelScale','worldScale','tileSize','perspective']
function staticAsset(a){
  check(a.width<=maxSide&&a.height<=maxSide&&a.frames.length===1&&!a.clips?.length&&!a.skeleton&&!a.rigs?.length&&
    !a.styleFamily&&!a.directionSet&&!a.direction&&!a.sceneStage&&!a.grid&&!a.tileset&&!a.atlasId&&!a.terrainPath&&
    !a.poseLibrary?.length&&!a.gameSockets?.length&&
    !Object.keys(a.frames[0].overrides??{}).length&&
    Object.keys(a.frames[0]).every(k=>['duration','tag','overrides','layerOrder'].includes(k))&&
    a.layers.every(l=>!l.mask&&!l.vector&&!l.attachment&&l.blend==='normal'&&Number.isInteger(l.x)&&Number.isInteger(l.y)),
    'Modular assembly requires a standalone static native raster source (max 256px), without masks, vectors, rigs, attachments or frame transforms')
}
edit('modular_component.register',
  'Register or clear a custom native component descriptor on an existing editable static asset. Arbitrary kinds and named pixel sockets declare exact compatible kinds; no pixels, game sockets or collision data change.',
  {definition:modularComponentSchema.nullable()},{definition:{kind:'roof',sockets:[{name:'base',point:[12,20],accepts:['wall']}]}},(c,o,a)=>{
    if(o.definition===null)delete a.modularComponent
    else {
      staticAsset(a)
      a.modularComponent=normalizeModularComponent(o.definition,a.width,a.height)
    }
    return {definition:a.modularComponent??null}
  })
function checkPalette(image,locked){
  if(!locked)return
  for(let i=0;i<image.data.length;i+=4)if(image.data[i+3])
    check(locked.has(image.data.readUIntBE(i,3)),'All visible source and composited pixels must match the locked project palette')
}
// Translate raw native pixels onto an output-sized editable layer, preserving
// source alpha and every in-bounds RGBA sample. Clipping visible pixels fails
// before this function. Zero-alpha pixels outside the canvas may be omitted.
function placedRaster(src,w,h,x,y){
  const image=bitmap(w,h)
  const left=Math.max(0,-x),right=Math.min(src.w,w-x)
  for(let v=Math.max(0,-y);v<Math.min(src.h,h-y);v++){
    const from=(v*src.w+left)*4,to=((v+y)*w+left+x)*4
    src.data.copy(image.data,to,from,from+(right-left)*4)
  }
  return image
}
function fits(b,x,y,w,h){return b.x+x>=0&&b.y+y>=0&&b.x+x+b.w<=w&&b.y+y+b.h<=h}
// Verify actual selected, placed raster coverage near the resolved socket.
 // Separate from global composite alpha: even if an unrelated overlapping
 // sibling bridges a gap, it cannot satisfy this parent/child test.
function socketContact(parent,child,w,h,target,{radius,minPixels}) {
  const [tx,ty]=target
  const near=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&Math.abs(x-tx)<=radius&&Math.abs(y-ty)<=radius
  const parentHits=new Set(),childHits=new Set()
  let overlap=0
  for(let y=Math.max(0,ty-radius);y<=Math.min(h-1,ty+radius);y++)
    for(let x=Math.max(0,tx-radius);x<=Math.min(w-1,tx+radius);x++){
      const i=y*w+x
      if(!child[i])continue
      if(parent[i])overlap++
      for(const [dx,dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
        const u=x+dx,v=y+dy,j=v*w+u
        if(near(u,v)&&parent[j]){parentHits.add(j);childHits.add(i)}
      }
    }
  const contactPixels=Math.min(parentHits.size,childHits.size)
  return {target,contactPixels,parentPixels:parentHits.size,childPixels:childHits.size,overlapPixels:overlap,minPixels,radius}
}
function plan(c,o){
  check(o.expectedVersion!==undefined,'Pin the current project version before constructing modules')
  const {p,store,row}=c,{width:w,height:h,collision}=o.recipe
  const guard=o.recipe.contactGuard
  if(guard)check(o.recipe.parts.some(p=>p.attachment),'Choose at least one named attachment before verifying pixel contact')
  const pivot=o.recipe.pivot??[Math.floor(w/2),h]
  check(pivot[0]<=w&&pivot[1]<=h,'Native pivot is outside the output canvas')
  if(collision)check(collision.x+collision.width<=w&&collision.y+collision.height<=h,'Collision rectangle is outside the output canvas')
  const requested=o.recipe.parts.reduce((n,m)=>n+m.layerIds.length,0)
  check(requested<=maxLayers,'Assembled drafts can have at most 24 layers')
  const locked=p.style.locked?new Set(p.style.palette.map(v=>parseInt(v.slice(1),16))):null
  const combined=bitmap(w,h),layers=[],placements=[],parts=[],partPlacements=[],usedNames=new Set(),metadata={},sourceStamps=[],partMasks=[],attachmentContacts=[]
  for(const [partIndex,part] of o.recipe.parts.entries()){
    const a=findAsset(p,part.sourceAssetId);staticAsset(a)
    for(const key of scaleFields){
      const value=a[key]??p.style[key]
      check(metadata[key]===undefined||value===undefined||metadata[key]===value,'Sources must share native pixel/world scale and perspective')
      if(value!==undefined)metadata[key]=value
    }
    const definition=a.modularComponent?normalizeModularComponent(a.modularComponent,a.width,a.height):null
    let anchor=part.sourceAnchor??[0,0],target=[part.x,part.y],attachment
    if(part.attachment){
      attachment=part.attachment
      check(attachment.parentPart<partIndex,'Attach to an earlier part in bottom-to-top order')
      const parentPlacement=partPlacements[attachment.parentPart]
      const parent=parentPlacement?.definition
      check(definition&&parent,'Attached modules need registered custom component definitions')
      const parentSocket=parent.sockets.find(s=>s.name===attachment.parentSocket)
      const socket=definition.sockets.find(s=>s.name===attachment.socket)
      check(parentSocket&&socket,'Named modular attachment socket does not exist')
      check(parentSocket.accepts.includes(definition.kind)&&socket.accepts.includes(parent.kind),'Module kind compatibility rejected by attachment sockets')
      anchor=socket.point
      target=[parentPlacement.origin[0]+parentSocket.point[0],parentPlacement.origin[1]+parentSocket.point[1]]
    }
    check(anchor[0]<=a.width&&anchor[1]<=a.height,'Source anchor is outside its canvas')
    const ox=target[0]-anchor[0],oy=target[1]-anchor[1]
    partPlacements.push({partIndex,sourceAssetId:a.id,definition,origin:[ox,oy],sourceAnchor:anchor,target,
      ...(attachment?{attachment}: {})})
    const picked=new Set(part.layerIds)
    check(picked.size===part.layerIds.length,'Choose each source layer only once per part')
    const chosen=orderedLayers(a.layers,a.frames[0].layerOrder).filter(l=>picked.has(l.id))
    check(chosen.length===picked.size,'A requested source layer does not exist')
    const mask=guard?new Uint8Array(w*h):null
    const partName=part.name??a.name
    parts.push({sourceAssetId:a.id,layerIds:chosen.map(l=>l.id),...(attachment?{attachment}:{x:part.x,y:part.y,sourceAnchor:anchor}),name:partName})
    for(const l of chosen){
      check(l.visible&&l.opacity>0,'Choose visible source layers with positive opacity')
      const raw=store.pixels(a,l.pixels),b=bounds(raw)
      check(b&&raw.w===a.width&&raw.h===a.height,'Choose a nonempty canvas-size native raster layer')
      check(fits(b,l.x,l.y,a.width,a.height),'The source layer is already clipped')
      const x=l.x+ox,y=l.y+oy
      check(fits(b,x,y,w,h),'A translated module would leave the output canvas')
      checkPalette(raw,locked)
      const stem=(partName+' · '+l.name).slice(0,86)
      let name=stem,n=2
      while(usedNames.has(name.toLowerCase()))name=stem+' '+n++
      usedNames.add(name.toLowerCase())
      const image=placedRaster(raw,w,h,x,y)
      layers.push({name,image,opacity:l.opacity})
      placements.push({partIndex,sourceAssetId:a.id,sourceLayerId:l.id,name,index:layers.length-1,x,y,
        sourceBounds:b,destinationBounds:{x:b.x+x,y:b.y+y,w:b.w,h:b.h},opacity:l.opacity})
      sourceStamps.push([a.id,a.version,a.width,a.height,l])
      blit(combined,image,0,0,l.opacity)
      if(mask)for(let at=3,i=0;at<image.data.length;at+=4,i++)if(image.data[at]*l.opacity>=127.5)mask[i]=1
    }
    if(guard){
      if(attachment){
        const contact=socketContact(partMasks[attachment.parentPart],mask,w,h,target,guard)
        check(contact.contactPixels>=guard.minPixels,
          'Attachment pixel contact too small: part '+(partIndex+1)+' touches parent in '+contact.contactPixels+' px; expected '+guard.minPixels)
        attachmentContacts.push({partIndex,parentPart:attachment.parentPart,...contact})
      }
      partMasks.push(mask)
    }
  }
  const box=bounds(combined)
  check(box,'Modular assembly has no visible result')
  checkPalette(combined,locked)
  let visiblePixels=0
  for(let i=3;i<combined.data.length;i+=4)if(combined.data[i])visiblePixels++
  const metrics={partCount:parts.length,layerCount:layers.length,visiblePixels,bounds:box,
    pixelSha256:digest(combined.data),metadataReviewRequired:!collision,...(guard?{attachmentContacts}:{})}
  const recipe={name:o.recipe.name,width:w,height:h,category:o.recipe.category,pivot,...(collision?{collision}:{}),parts,...(guard?{contactGuard:guard}:{})}
  const fingerprint=createHash('sha256').update(JSON.stringify(['modular-assembly-v1',p.id,row.version,recipe,metadata,
    p.style.locked,p.style.palette,sourceStamps,partPlacements,placements,metrics])).update(combined.data).digest('hex')
  return {recipe,layers,placements,partPlacements:partPlacements.map(({definition,...placement})=>placement),combined,metrics,metadata,fingerprint}
}
register('modular_assembly.preview',
  'Inspect a reusable multi-source native raster assembly recipe. Parts are placed explicitly or by compatible named sockets on earlier parts and ordered bottom to top; independent source layer order, alpha and native pixel scale are preserved. Optional contactGuard checks the selected parent/child pixels overlap or touch within the socket radius. No scaling, clipping, source edits or guessing collision. Returns one deterministic PNG and reviewed fingerprint.',
  shape,example,(c,o)=>{
    const r=plan(c,o)
    return {data:png(r.combined).toString('base64'),mimeType:'image/png',fingerprint:r.fingerprint,
      recipe:r.recipe,metrics:r.metrics,placements:r.placements,partPlacements:r.partPlacements,reviewedVersion:c.row.version}
  },'read')
register('modular_assembly.apply',
  'Save an exact reviewed modular recipe as one independent layered draft in one Undo. Native source references are provenance; edits to the sources never silently change the saved result. Repeat a recipe to make a new variant; no automatic collision or live links.',
  {...shape,fingerprint:stamp},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
    const r=plan(c,o)
    check(r.fingerprint===o.fingerprint,'Modular assembly changed; preview it again','CONFLICT')
    const pivot=[r.recipe.pivot[0]/r.recipe.width,r.recipe.pivot[1]/r.recipe.height]
    const a=c.store.add(c.p,r.recipe.name,r.recipe.category,r.layers,{...r.metadata,
      pivot,anchor:pivot,source:'Modular assembly',provenance:'Reviewed native modular assembly '+r.fingerprint,
      references:[...new Set(r.recipe.parts.map(p=>p.sourceAssetId))],
      ...(r.recipe.collision?{collision:r.recipe.collision}:{})})
    for(const [i,l] of a.layers.entries())l.opacity=r.layers[i].opacity
    check(c.store.render(a).data.equals(r.combined.data),'Saved modular assembly differs from the reviewed native preview')
    return {...result(a),recipe:r.recipe,metrics:r.metrics,placements:r.placements.map((p,i)=>({...p,layerId:a.layers[i].id})),
      partPlacements:r.partPlacements,reviewedFingerprint:r.fingerprint}
  })
