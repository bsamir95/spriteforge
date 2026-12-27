import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize,bounds,hex} from '../../core/raster.js'
import {digest} from '../../core/store.js'
import {authoredGuide,normalsFromGuide} from '../critic-refinement/height-normal.js'
import {recipes,palette,ramps} from './recipes.mjs'

const out=resolve(process.argv[2]??'sample/pro-prop-depth-light'),contextFile='sample/asset-production-pro/pilot2/willow-market.spriteforge'
mkdirSync(out,{recursive:true})
const save=(name,data)=>writeFileSync(join(out,name),data)
const native=data=>decode(Buffer.from(data,'base64'))
const app=studio({database:':memory:'})
const calls={},results=[]
async function full(projectId,tool,args={}){
 calls[tool]=(calls[tool]??0)+1
 const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r
}
const rgbaSha=b=>digest(b.data)
const alpha=b=>b.data.filter((_,i)=>i%4===3)
const pixel=(b,x,y)=>b.data.subarray((y*b.w+x)*4,(y*b.w+x+1)*4)
function assertVisiblePalette(b){
 const colors=new Set()
 for(let i=0;i<b.data.length;i+=4)if(b.data[i+3]){
  const c=hex(b.data.subarray(i,i+4))
  assert.ok(palette.includes(c),'Visible palette mismatch '+c)
  colors.add(c)
 }
 return [...colors].sort()
}
function inspectDiff(before,after,mask){
 assert.deepEqual(alpha(before),alpha(after))
 let changed=0
 for(let i=0;i<before.data.length;i+=4){
  const differs=before.data.readUInt32BE(i)!==after.data.readUInt32BE(i)
  assert.equal(differs,Boolean(mask.data[i+3]),'Changed-mask mismatch')
  if(differs)changed++
 }
 return changed
}
try{
 const willow=JSON.parse(readFileSync(contextFile,'utf8')).project.style
 assert.deepEqual(new Set(palette),new Set(willow.palette.map(c=>c.toLowerCase())))
 const projectId=(await full('woodland','project.create',{name:'Willow · native material depth study'})).result.id
 const call=(tool,args={})=>full(projectId,tool,args)
 const go=async(tool,args={})=>(await call(tool,args)).result
 const read=async(assetId,layerId)=>native((await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data)
 const initial=await go('workspace.inspect');assert.equal(initial.assets.length,0)
 await go('style.update',{patch:{name:'Willow · material depth study',primary:willow.primary,secondary:willow.secondary,
  atmosphere:willow.atmosphere,perspective:willow.perspective,palette:willow.palette,locked:true,
  tileSize:32,pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Lower right',
  outline:willow.outline,outlineColor:willow.outlineColor,shading:willow.shading,materials:ramps}})
 for(const recipe of recipes){
  const r=recipe,created=await go('asset.create',{name:r.name+' · authored base',category:'Props',width:r.width,height:r.height})
  const id=created.assetId,layers={}
  for(const [i,l] of r.layers.entries()){
   const layerId=i===0?created.asset.layers[0].id:(await go('layer.create',{assetId:id,name:l.name})).layerId
   const patch={...(i===0?{name:l.name}:{}),...(l.opacity!==1?{opacity:l.opacity}:{})}
   if(Object.keys(patch).length)await go('layer.update',{assetId:id,layerId,patch})
   await go('workflow.batch',{steps:l.strokes.map(stroke=>({tool:'draw.stroke',args:{assetId:id,layerId,...stroke}}))})
   layers[l.key]=layerId
  }
  const anchor=[r.anchor[0]/r.width,r.anchor[1]/r.height]
  await go('asset.update',{assetId:id,patch:{anchor,pivot:anchor,collision:r.collision,tileSize:32,worldScale:32,pixelScale:1,
    perspective:willow.perspective,description:'Original native editable material planes; independent authored ground shadow and sparse height guide, upper-left light.',tags:['prop-depth-light',r.slug]}})
  const base=await read(id),baseColors=assertVisiblePalette(base),body=bitmap(r.width,r.height),layerRenders=new Map()
  for(const l of r.layers){
   const im=await read(id,layers[l.key]);layerRenders.set(l.key,im)
   if(!['cast','contact'].includes(l.key))blit(body,im)
  }
  assert.ok(body.data.every((n,i)=>i%4!==3||n===0||n===255),'body must be crisp')
  for(let i=0;i<body.data.length;i+=4)if(body.data[i+3])assert.equal(base.data.readUInt32BE(i),body.data.readUInt32BE(i))
  const outsideShadow=alpha(base).filter((a,i)=>a>0&&!body.data[i*4+3]).length
  assert.ok(outsideShadow>4,'No visible ground shadow')
  let shadowPartial=0
  for(let i=0;i<base.data.length;i+=4)if(base.data[i+3]&&base.data[i+3]!==255){shadowPartial++;assert.equal(body.data[i+3],0,'partial alpha only in authored ground shadow')}
  // Real grayscale guide from explicit manually authored plane formulas;
  // never infer depth from layer order, palette darkness, or alpha silhouette.
  const targetKey=r.relief.layer,at=r.layers.findIndex(l=>l.key===targetKey),target=layerRenders.get(targetKey),
   upper=r.layers.slice(at+1).map(l=>layerRenders.get(l.key)),
   {guide,regions}=authoredGuide(body,target,upper,ramps[r.relief.material],r.relief.planes)
  const plane=bitmap(r.width,r.height)
  for(let i=0;i<regions.length;i++)if(regions[i])plane.data.set([regions[i],regions[i],regions[i],255],i*4)
  const guideId=(await go('layer.create',{assetId:id,name:'Guide · explicit grayscale height (hidden data)'})).layerId
  const planeId=(await go('layer.create',{assetId:id,name:'Guide · explicit local plane IDs (hidden data)'})).layerId
  for(const [layerId,im] of [[guideId,guide],[planeId,plane]]){
   await go('layer.update',{assetId:id,layerId,patch:{visible:false}})
   await go('canvas.write_region',{assetId:id,layerId,x:0,y:0,width:r.width,height:r.height,rgba:im.data.toString('base64')})
   assert.deepEqual(await read(id,layerId),im)
  }
  assert.deepEqual(await read(id),base,'hidden data must not alter visible source')
  const normal=normalsFromGuide(body,guide,regions,{depth:8,radius:1})
  assert.ok(normal.knownPixels>0&&normal.knownPixels<normal.visiblePixels)
  const protectedArea=r.relief.protect
  await go('selection.create_mask',{assetId:id,mode:'rectangle',x:protectedArea.x,y:protectedArea.y,width:protectedArea.width,height:protectedArea.height})
  await go('protected_regions.save',{assetId:id,name:protectedArea.name})
  await go('selection.create_mask',{assetId:id,mode:'clear'})
  for(const m of r.masks){
   const args={assetId:id,layerIds:m.keys.map(k=>layers[k]),colors:m.colors,ownership:'topmost'}
   const review=await call('material_masks.preview',args)
   assert.ok(review.result.selectedPixels>0,m.name+' empty mask')
   await go('material_masks.save',{...args,name:m.name,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  }
  const materialMasks=(await go('material_masks.list',{assetId:id})).masks
  assert.equal(materialMasks.length,r.masks.length)
  assert.deepEqual(await read(id),base)
  const sourceState=(await go('asset.inspect',{assetId:id})).asset
  const fork=(await go('asset.duplicate',{assetId:id,name:r.name+' · reviewed directional relief'})).assetId
  // Broad current selection, but only explicit guide-lane ramp pixels are
  // eligible. Protected ink in the plane remains untouched.
  await go('selection.create_mask',{assetId:fork,mode:'rectangle',x:0,y:0,width:r.width,height:r.height})
  const args={assetId:fork,layerId:layers[targetKey],guideAssetId:fork,guideLayerId:guideId,guidePlaneLayerId:planeId,
   baseColors:r.relief.baseColors,projectMaterial:r.relief.material,lightSource:'project',depth:8,radius:1,maxSteps:1,threshold:5}
  const review=await call('material_relief.preview',args),afterExpected=native(review.result.after),mask=native(review.result.changedMask)
  assert.equal(review.result.effectiveLight,'top-left')
  assert.ok(review.result.metrics.changedPixels>=20,'No meaningful relief lane changes')
  assert.ok(review.result.metrics.lightenedPixels>0&&review.result.metrics.darkenedPixels>0,'Directional plane contrast missing')
  assert.ok(review.result.metrics.protectedPixels>0,'Protection must be assessed inside selected ramp')
  assert.deepEqual(native(review.result.before),base)
  const delta=inspectDiff(base,afterExpected,mask)
  assert.equal(delta,review.result.metrics.changedPixels)
  for(let y=protectedArea.y;y<protectedArea.y+protectedArea.height;y++)
   for(let x=protectedArea.x;x<protectedArea.x+protectedArea.width;x++)assert.deepEqual(pixel(base,x,y),pixel(afterExpected,x,y))
  await assert.rejects(app.call('material_relief.apply',{projectId,...args,expectedVersion:review.version-1,fingerprint:review.result.fingerprint}),e=>e.code==='CONFLICT')
  assert.deepEqual(await read(fork),base)
  await go('material_relief.apply',{...args,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  const after=await read(fork),afterColors=assertVisiblePalette(after);assert.deepEqual(after,afterExpected)
  await go('history.undo');assert.deepEqual(await read(fork),base)
  await go('history.redo');assert.deepEqual(await read(fork),after)
  assert.deepEqual(await read(id),base)
  assert.deepEqual((await go('asset.inspect',{assetId:id})).asset,sourceState)
  await go('selection.create_mask',{assetId:fork,mode:'clear'})
  // Every sibling raster including the hidden guides is byte-exact.
  const layerProof=[]
  for(const l of sourceState.layers){
   const a=await read(id,l.id),b=await read(fork,l.id)
   if(l.id!==layers[targetKey])assert.deepEqual(a,b,'Unrelated layer changed '+l.name)
   layerProof.push({id:l.id,name:l.name,baseSha256:rgbaSha(a),reviewedSha256:rgbaSha(b),changed:l.id===layers[targetKey]})
  }
  const forkState=(await go('asset.inspect',{assetId:fork})).asset
  for(const key of ['width','height','anchor','pivot','collision','protectedRegionCount','materialMaskCount','pixelScale','tileSize','worldScale','perspective'])
   assert.deepEqual(forkState[key],sourceState[key],key+' changed')
  const baseArchive=await go('editable_asset.export',{assetId:id}),afterArchive=await go('editable_asset.export',{assetId:fork})
  for(const [name,archive,im] of [['base',baseArchive,base],['reviewed',afterArchive,after]]){
   save(r.slug+'-'+name+'.sfasset.zip',Buffer.from(archive.data,'base64'))
   const p=await go('editable_asset.preview',{data:archive.data})
   assert.deepEqual(native(p.data),im)
  }
  for(const [name,im] of [['base',base],['reviewed',after],['body-only',body],['height-guide',guide],['plane-guide',plane],
    ['normal-diagnostic',normal.normal],['normal-known-mask',normal.known],['relief-change-mask',mask]])save(r.slug+'-'+name+'.png',png(im))
  results.push({slug:r.slug,sourceId:id,reviewedId:fork,width:r.width,height:r.height,anchor:r.anchor,collision:r.collision,
   strokes:r.layers.reduce((n,l)=>n+l.strokes.length,0),materialRoles:materialMasks,layerProof,baseColors,reviewedColors:afterColors,
   bodyVisible:alpha(body).filter(a=>a===255).length,shadowPartial,outsideShadow,guideOpaque:review.result.metrics.guideOpaquePixels,
   normalKnown:normal.knownPixels,normalVisible:normal.visiblePixels,reliefMetrics:review.result.metrics,
   baseRgbaSha256:rgbaSha(base),reviewedRgbaSha256:rgbaSha(after),protectionExact:true,allSiblingLayersExact:true,undoRedoExact:true,
   profileLight:review.result.effectiveLight,material:r.relief.material,baseArchiveSha256:baseArchive.archiveSha256,reviewedArchiveSha256:afterArchive.archiveSha256})
 }
 const archive=await go('project.export_file',{assetIds:results.flatMap(r=>[r.sourceId,r.reviewedId])})
 save('willow-depth-study.spriteforge',Buffer.from(archive.data,'base64'))
 const reopened=(await go('project.import_file',{data:archive.data})).id
 for(const r of results)for(const [name,id,sha] of [['base',r.sourceId,r.baseRgbaSha256],['reviewed',r.reviewedId,r.reviewedRgbaSha256]]){
  assert.equal(rgbaSha(native((await full(reopened,'render.preview',{assetId:id})).result.data)),sha)
  for(const l of r.layerProof)assert.equal(rgbaSha(native((await full(reopened,'render.preview',{assetId:id,layerId:l.id})).result.data)),name==='base'?l.baseSha256:l.reviewedSha256)
 }
 const board=bitmap(150,120)
 for(let i=0;i<board.data.length;i+=4)board.data.set([92,109,82,255],i)
 for(const [i,r] of results.entries())for(const [name,y] of [['base',48],['reviewed',109]]){
  const b=decode(readFileSync(join(out,r.slug+'-'+name+'.png')))
  blit(board,b,[38,112][i]-r.anchor[0],y-r.anchor[1])
 }
 save('board-native.png',png(board));save('board-4x.png',png(resize(board,board.w*4,board.h*4)))
 const finalProfile=(await go('style.get')).style
 assert.equal(finalProfile.locked,true);assert.deepEqual(finalProfile.palette,willow.palette)
 save('manifest.json',JSON.stringify({scope:'Original native strokes; explicit local fixed directional relief, source-only conservative normal diagnostic, manually authored shadow footprint (not simultaneous runtime lighting); no external art',styleSource:contextFile,palette:willow.palette,materialRamps:ramps,profileLight:finalProfile.lighting,
  results,calls,reopenAllCompositeAndLayersExact:true,archiveSha256:digest(Buffer.from(archive.data,'base64'))},null,2)+'\n')
 console.log(JSON.stringify({results:results.map(r=>({slug:r.slug,changed:r.reliefMetrics.changedPixels,lightened:r.reliefMetrics.lightenedPixels,darkened:r.reliefMetrics.darkenedPixels,protected:r.reliefMetrics.protectedPixels,normalKnown:r.normalKnown,visible:r.normalVisible,shadowPartial:r.shadowPartial,strokes:r.strokes,layers:r.layerProof.length})),sourceReopenExact:true}))
}finally{await app.close()}
