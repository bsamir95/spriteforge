// Actual native SpriteForge drawing; proof-board composition only uses raster.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize,hex} from '../../core/raster.js'
import {recipes} from './botany-recipe.js'
const out=resolve(process.argv[2]??'sample/blank-asset-benchmark/botany')
const profile=JSON.parse(readFileSync('scripts/blank-asset-benchmark/profile.json','utf8'))
const hash=b=>createHash('sha256').update(b).digest('hex'),raw=s=>Buffer.from(s,'base64')
const save=(p,b)=>writeFileSync(join(out,p),b)
mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),counts={},log=[]
const call=async(tool,args)=>{
 const start=performance.now()
 const r=await app.call(tool,args)
 assert.equal(r.ok,true,tool)
 counts[tool]=(counts[tool]??0)+1
 const entry={tool,ms:+(performance.now()-start).toFixed(2),ok:r.ok}
 if(tool==='workflow.batch')entry.steps=args.steps.map(s=>s.tool)
 log.push(entry)
 return r
}
const start=performance.now()
try{
 const projectId=(await call('project.create',{name:'Native blank botany benchmark'})).result.id
 const run=(tool,args={})=>call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const before=await go('workspace.inspect');assert.equal(before.assets.length,0)
 await go('style.update',{patch:profile})
 const actualStyle=(await go('style.get')).style
 assert.equal(actualStyle.locked,true);assert.deepEqual(actualStyle.palette.map(c=>c.toLowerCase()),profile.palette)
 const allowed=new Set(profile.palette),targets=[],proof=[]
 for(const r of recipes){
  const t0=performance.now(),count0={...counts},log0=log.length
  const {asset}=await go('asset.create',{name:r.name,width:r.width,height:r.height,category:'Nature props'}),assetId=asset.id
  const blank=raw((await go('render.preview',{assetId})).data)
  assert.ok(decode(blank).data.every(v=>v===0),'source is blank transparent canvas')
  const layerIds=[]
  for(const [index,layer] of r.layers.entries()){
   let layerId
   if(index===0){layerId=asset.layers[0].id;await go('layer.update',{assetId,layerId,patch:{name:layer.name}})}
   else layerId=(await go('layer.create',{assetId,name:layer.name})).layerId
   layerIds.push(layerId)
   for(let i=0;i<layer.strokes.length;i+=60){
    await go('workflow.batch',{steps:layer.strokes.slice(i,i+60).map(stroke=>({tool:'draw.stroke',args:{assetId,layerId,...stroke}}))})
   }
  }
  await go('asset.update',{assetId,patch:{anchor:r.anchor,pivot:r.anchor,collision:r.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original authored native strokes, blank source. Layered independent material and branch silhouettes.',tags:['blank-benchmark','nature',r.slug]}})
  const image=raw((await go('render.preview',{assetId})).data),im=decode(image)
  const histogram={}
  for(let i=0;i<im.data.length;i+=4){
   const a=im.data[i+3];assert.ok(a===255||a===0);if(!a)continue
   const c=hex(im.data.subarray(i,i+4));assert.ok(allowed.has(c),'outside palette '+c);histogram[c]=(histogram[c]??0)+1
  }
  assert.ok(Object.keys(histogram).length>3)
  const layers=[]
  for(const [i,layerId] of layerIds.entries()){
   const l=raw((await go('render.preview',{assetId,layerId})).data)
   const path=r.slug+'-layer-'+i+'.png';save(path,l);layers.push({name:r.layers[i].name,file:path,sha256:hash(l)})
  }
  const inspected=(await go('asset.inspect',{assetId})).asset;assert.equal(inspected.layers.length,r.layers.length)
  assert.equal(inspected.frames.length,1)
  const arch=await go('editable_asset.export',{assetId}),archive=raw(arch.data)
  const fresh=(await call('project.create',{name:'Restored '+r.slug})).result.id
  const p=await call('editable_asset.preview',{projectId:fresh,data:arch.data})
  const restored=(await call('editable_asset.restore',{projectId:fresh,data:arch.data,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
  const restoredMeta=(await call('asset.inspect',{projectId:fresh,assetId:restored})).result.asset
  assert.deepEqual(restoredMeta.anchor,inspected.anchor);assert.deepEqual(restoredMeta.collision,inspected.collision)
  assert.equal(restoredMeta.layers.length,inspected.layers.length)
  assert.equal((await call('render.preview',{projectId:fresh,assetId:restored})).result.data,image.toString('base64'))
  for(let i=0;i<layerIds.length;i++){
   const lr=raw((await call('render.preview',{projectId:fresh,assetId:restored,layerId:restoredMeta.layers[i].id})).result.data)
   assert.equal(hash(lr),layers[i].sha256)
  }
  const nativeFile=r.slug+'.png',archiveFile=r.slug+'.sfasset.zip'
  save(nativeFile,image);save(archiveFile,archive);save(r.slug+'-blank.png',blank)
  const toolUsage=Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v-(count0[k]??0)]).filter(([,v])=>v))
  const steps=r.layers.reduce((s,l)=>s+l.strokes.length,0)
  assert.equal(log.slice(log0).flatMap(l=>l.steps??[]).filter(s=>s==='draw.stroke').length,steps)
  targets.push({id:assetId,slug:r.slug,name:r.name,width:r.width,height:r.height,frames:1,assetMode:'blank transparent source',blankBefore:true,blankFile:r.slug+'-blank.png',blankSha256:hash(blank),nativeFile,nativeSha256:hash(image),archiveFile,archiveSha256:hash(archive),layers,anchor:r.anchor,collision:r.collision,
   toolUsage,nativeDrawStrokes:steps,durationMs:+(performance.now()-t0).toFixed(2),paletteHistogram:histogram,exactEditableRoundTrip:true,layerPixelsExact:true,attempts:r.attempts??1})
  proof.push(im)
 }
 const project=await go('project.export_file'),port=raw(project.data),projectFile='botany.spriteforge'
 save(projectFile,port)
 const reopened=(await call('project.import_file',{data:project.data})).result.id
 for(const t of targets){
  const p=raw((await call('render.preview',{projectId:reopened,assetId:t.id})).result.data)
  assert.equal(hash(p),t.nativeSha256);t.exactPortableReopen=true
 }
 const board=bitmap(86*4,104*2)
 // Show common-world anchor and pixel scale at native size. May add no art,
 // only layout and existing SDK-output blit.
 for(const [i,im] of proof.entries()){
  const group=i<3?0:1,col=i<3?i:i-3
  const r=recipes[i],x=col*86+43-Math.round(r.anchor[0]*im.w),y=group*104+91-Math.round(r.anchor[1]*im.h)
  blit(board,im,x,y)
 }
 save('native-contact-sheet.png',png(board));save('nearest-4x-contact-sheet.png',png(resize(board,board.w*4,board.h*4)))
 save('recipes.json',JSON.stringify(recipes,null,2)+'\n')
 const summary={schemaVersion:1,group:'botany',originalBlankProject:true,profileLocked:true,profile:actualStyle,sourceImagesImported:0,sourceImageGeneration:false,projectFile,projectSha256:hash(port),
  toolUsage:counts,durationMs:+(performance.now()-start).toFixed(2),targets,tests:{blankSources:7,canonicalPaletteBinaryAlpha:7,exactEditableRoundTrip:7,exactPortableReopen:7,layerPixelRoundTrips:targets.reduce((s,t)=>s+t.layers.length,0)},
  proof:{contactSheet:'native-contact-sheet.png',contactSheet4x:'nearest-4x-contact-sheet.png'},supportGaps:['Manually authored shape placements; no tested automatic species inference or seasonal generator.','No claimed generalized animation, wind, physics, engine import or premium artistic quality.'],automaticArtScore:false}
 save('summary.json',JSON.stringify(summary,null,2)+'\n');save('tool-log.json',JSON.stringify(log,null,2)+'\n')
 console.log(JSON.stringify({targets:targets.map(t=>[t.slug,t.nativeDrawStrokes,t.nativeSha256,t.durationMs]),tests:summary.tests,toolUsage:counts,durationMs:summary.durationMs}))
}finally{app.close()}
