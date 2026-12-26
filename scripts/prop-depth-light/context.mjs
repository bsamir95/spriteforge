// Existing Willow Scene Editor: exact editable asset restore, native screen
// scale, same actor comparator, A/B and source state guard. No engine run.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {Engine} from '../../core/index.js'
import {digest} from '../../core/store.js'
import {decode,png,resize,bounds} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'sample/pro-prop-depth-light')
const contextFile='sample/asset-production-pro/pilot2/willow-market.spriteforge',actorFile='sample/human-native-visual-master/proof/compact-down.png'
mkdirSync(out,{recursive:true})
const manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8')),originalBytes=readFileSync(contextFile),actorBytes=readFileSync(actorFile)
const native=data=>decode(Buffer.from(data,'base64')),e=new Engine(':memory:')
const go=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,name+': '+r.error?.message);return r}
try{
 const projectId=go('project.import_file',{data:originalBytes.toString('base64')}).result.id
 const call=(name,args={})=>go(name,{projectId,...args})
 const run=(name,args={})=>call(name,args).result
 const original=structuredClone(e.store.load(projectId).p),saved=original.assets['c1ae9762-a05'];assert.ok(saved?.sceneStage)
 const old=run('scene.stage.preview',{assetId:saved.id})
 const scene=structuredClone(saved.sceneStage)
 const oldRgba=native(old.data)
 assert.equal(oldRgba.w,384);assert.equal(oldRgba.h,320)
 const placements=[{x:207,y:212},{x:220,y:280}],propIds=[],masksProof=[]
 // Actor is an already-existing 28 visible px neutral comparison only.
 const actor=run('image.import',{name:'Native compact human · 1× scale comparison',png:actorBytes.toString('base64'),
  provenance:JSON.stringify({scope:'Existing native neutral pose, no rig or new art',file:actorFile,sha256:digest(actorBytes)})}).assetId
 const actorImage=decode(actorBytes)
 assert.equal(actorImage.w,32);assert.equal(actorImage.h,32);assert.equal(bounds(actorImage).h,28)
 run('asset.update',{assetId:actor,patch:{anchor:[.5,29/32],pivot:[.5,29/32],pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 scene.props.push({assetId:actor,x:250,y:232,anchor:[16,29]})
 for(const [i,r] of manifest.results.entries()){
  const variants={}
  let beforeMeta
  for(const name of ['base','reviewed']){
   const bytes=readFileSync(join(out,r.slug+'-'+name+'.sfasset.zip'))
   const zip=unzipSync(bytes),meta=JSON.parse(Buffer.from(zip['asset.json']).toString('utf8'))
   if(name==='base')beforeMeta=meta
   else{
    for(const key of ['materialMasks','protectedRegions','anchor','pivot','collision'])assert.deepEqual(meta[key],beforeMeta[key],key+' changed')
    for(const l of meta.layers){
     const prior=beforeMeta.layers.find(x=>x.id===l.id)
     if(!r.layerProof.find(x=>x.id===l.id).changed)assert.deepEqual(l,prior,'Sibling archive layer changed '+l.name)
    }
   }
   const data=bytes.toString('base64'),preview=call('editable_asset.preview',{data})
   const expected=readFileSync(join(out,r.slug+'-'+name+'.png'))
   assert.deepEqual(native(preview.result.data),decode(expected))
   const imported=run('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
   run('asset.update',{assetId:imported.assetId,patch:{category:'Props',tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter'}})
   const a=e.store.load(projectId).p.assets[imported.assetId]
   assert.deepEqual(e.store.render(a),decode(expected))
   for(const l of meta.layers)assert.equal(a.layers.find(x=>x.id===l.id).pixels,l.pixels)
   assert.deepEqual(a.materialMasks,meta.materialMasks);assert.deepEqual(a.protectedRegions,meta.protectedRegions)
   assert.deepEqual(a.anchor,meta.anchor);assert.deepEqual(a.collision,meta.collision)
   variants[name]=imported.assetId
  }
  const place=placements[i],dx=r.collision.x+r.collision.width/2-r.anchor[0],dy=r.collision.y+r.collision.height/2-r.anchor[1]
  assert.ok(Number.isInteger(dx)&&Number.isInteger(dy),'Explicit footprint must align native pixels')
  propIds.push({slug:r.slug,...variants,...place,anchor:r.anchor,collisionFootprints:[{dx,dy,width:r.collision.width,height:r.collision.height}]})
  masksProof.push({slug:r.slug,protectedMaskHashes:beforeMeta.protectedRegions.map(x=>x.mask),
   materialMaskHashes:beforeMeta.materialMasks.map(x=>x.mask),bothVariantsExact:true,allIsolatedLayerHashesExact:true})
 }
 const makeScene=key=>({...structuredClone(scene),props:[...structuredClone(scene.props),...propIds.map(r=>({assetId:r[key],x:r.x,y:r.y,anchor:r.anchor,collisionFootprints:r.collisionFootprints}))]})
 const a=makeScene('base'),b=makeScene('reviewed')
 const first=run('scene.stage.preview',{scene:a}),second=run('scene.stage.preview',{scene:b})
 const firstIm=native(first.data),secondIm=native(second.data)
 assert.equal(firstIm.w,oldRgba.w);assert.equal(firstIm.h,oldRgba.h)
 const expectedChanges=[]
 for(const p of propIds){
  const im=decode(readFileSync(join(out,p.slug+'-relief-change-mask.png'))),before=decode(readFileSync(join(out,p.slug+'-base.png'))),after=decode(readFileSync(join(out,p.slug+'-reviewed.png')))
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const at=(y*im.w+x)*4
   if(!im.data[at+3])continue
   const worldX=p.x-p.anchor[0]+x,worldY=p.y-p.anchor[1]+y
   assert.ok(worldX>=0&&worldX<firstIm.w&&worldY>=0&&worldY<firstIm.h)
   const dst=(worldY*firstIm.w+worldX)*4
   assert.equal(firstIm.data.readUInt32BE(dst),before.data.readUInt32BE(at),'A/B art placement obscured')
   assert.equal(secondIm.data.readUInt32BE(dst),after.data.readUInt32BE(at),'A/B art placement obscured')
   expectedChanges.push(dst)
  }
 }
 const expected=new Set(expectedChanges);let changed=0
 for(let i=0;i<firstIm.data.length;i+=4){
  const differs=firstIm.data.readUInt32BE(i)!==secondIm.data.readUInt32BE(i)
  assert.equal(differs,expected.has(i),'Changed outside placed relief mask')
  if(differs)changed++
 }
 assert.equal(changed,manifest.results.reduce((n,r)=>n+r.reliefMetrics.changedPixels,0))
 const savedScene=run('scene.stage.save',{scene:b,name:'Willow Market · native material depth and scale study'}).assetId
 const final=e.store.load(projectId).p
 assert.deepEqual(final.style,original.style)
 for(const [id,o] of Object.entries(original.assets))assert.deepEqual(final.assets[id],o,'Original asset changed '+id)
 assert.deepEqual(e.store.render(final.assets[savedScene]),secondIm)
 const portable=run('project.export_file',{assetIds:[savedScene]})
 const reopened=go('project.import_file',{data:portable.data}).result.id
 const restored=e.store.load(reopened).p
 assert.deepEqual(e.store.render(restored.assets[savedScene]),secondIm)
 for(const p of propIds){
  const previous=final.assets[p.reviewed],next=restored.assets[p.reviewed]
  assert.deepEqual(next.layers,previous.layers)
  assert.deepEqual(next.materialMasks,previous.materialMasks);assert.deepEqual(next.protectedRegions,previous.protectedRegions)
 }
 assert.equal(digest(readFileSync(contextFile)),digest(originalBytes))
 writeFileSync(join(out,'context-base-native.png'),png(firstIm))
 writeFileSync(join(out,'context-reviewed-native.png'),png(secondIm))
 writeFileSync(join(out,'context-reviewed-2x.png'),png(resize(secondIm,secondIm.w*2,secondIm.h*2)))
 writeFileSync(join(out,'context-proof.json'),JSON.stringify({scope:'Native scene scale comparison only, same existing Willow scene and actor neutral; no gameplay physics/lighting claim.',source:contextFile,
  sourceArchiveSha256:digest(originalBytes),actorSource:actorFile,actorSourceSha256:digest(actorBytes),nativeSize:[384,320],actorVisibleHeight:28,
  props:propIds,masksProof,originalSceneAndStyleExact:true,changedScenePixels:changed,outsideReliefLaneChanged:0,portableReopenExact:true,sceneId:savedScene,sceneRgbaSha256:digest(secondIm.data)},null,2)+'\n')
 // Export the context with all actual source dependencies; retain only when
 // affordable, otherwise reproducible native context image and proof suffice.
 writeFileSync(join(out,'context-reviewed.spriteforge'),Buffer.from(portable.data,'base64'))
 console.log(JSON.stringify({changedScenePixels:changed,originalSceneAndStyleExact:true,portableReopenExact:true,maskProof:masksProof.length}))
}finally{e.store.db.close()}
