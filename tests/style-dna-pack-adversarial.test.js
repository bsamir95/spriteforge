import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { bitmap, set, png, decode } from '../core/raster.js'
import { createHash } from 'node:crypto'
import { auditStylePack } from '../scripts/style-dna-pack/audit.js'

const setup=()=>{
 const app=studio({database:':memory:'})
 const call=async(tool,args={})=>{
  const r=await app.call(tool,args);assert.ok(r.ok,JSON.stringify(r.error));return r.result
 }
 return {app,call}
}

test('Style DNA actual SDK: isolated shadow does not inflate opaque bounds, hidden layers are not composite evidence, later frame and strict alpha checked',async()=>{
 const {app,call}=setup()
 try{
  await call('style.update',{patch:{palette:['#112233'],locked:false,tileSize:16,pixelScale:1,worldScale:32}})
  const image=bitmap(16,16)
  for(let y=3;y<7;y++)for(let x=4;x<8;x++)set(image,x,y,[17,34,51,255])
  set(image,0,14,[17,34,51,127])
  set(image,15,0,[255,255,255,0])
  const a=(await call('image.import',{name:'with shadow',png:png(image).toString('base64')})).asset
  const b=(await call('asset.create',{name:'actor',category:'Characters',width:16,height:16})).asset
  await call('draw.set_pixel',{assetId:b.id,x:2,y:2,color:'#112233'})
  await call('timeline.frame',{assetId:b.id,index:0,action:'duplicate'})
  await call('draw.set_pixel',{assetId:b.id,frame:1,x:2,y:2,color:'#445566'})
  const hidden=(await call('layer.create',{assetId:b.id,name:'Hidden draft'})).layerId
  await call('draw.set_pixel',{assetId:b.id,layerId:hidden,x:0,y:0,color:'#ff0000'})
  await call('layer.update',{assetId:b.id,layerId:hidden,patch:{visible:false}})
  await call('style.update',{patch:{locked:true}})
  const version=(await app.call('workspace.inspect')).version
  const raw=await Promise.all([0,1].map(frame=>call('render.preview',{assetId:b.id,frame})))
  const entries=[
   {assetId:a.id,role:'Tree',physicalBoundsCells:{width:[.25,.25],height:[.25,.25]},sourcePerspective:'different',sourceLighting:'Upper left'},
   {assetId:b.id,role:'Character',frame:0},
   {assetId:b.id,role:'Character',frame:1},
  ]
  const report=await auditStylePack(app,{entries})
  const [shadow,good,bad]=report.entries
  const digest=b=>createHash('sha256').update(b).digest('hex')
  for(const [row,preview] of [[good,raw[0]],[bad,raw[1]]]){
   const bytes=Buffer.from(preview.data,'base64')
   assert.equal(row.contract.sha256.png,digest(bytes))
   assert.equal(row.contract.sha256.rgba,digest(decode(bytes).data))
  }
  assert.deepEqual(shadow.native.opaqueBounds,{x:4,y:3,w:4,h:4})
  assert.deepEqual(shadow.native.bounds,{x:0,y:3,w:8,h:12})
  assert.equal(shadow.visibleBounds.status,'match')
  assert.equal(shadow.technicalStatus,'review-required')
  assert.equal(shadow.palette.outsidePixels,0)
  assert.equal(shadow.alpha.status,'advisory')
  assert.equal(good.palette.outsidePixels,0)
  assert.equal(bad.palette.outsidePixels,1)
  assert.equal(bad.technicalStatus,'mismatch')
  assert.equal(report.coverage.find(x=>x.assetId===b.id).coverage,'all')
  assert.equal(Object.values(report.summary.technicalStatus).reduce((a,b)=>a+b,0),3)
  const sample=await auditStylePack(app,{entries:[entries[1]]})
  assert.equal(sample.coverage[0].coverage,'sampled')
  const strict=await auditStylePack(app,{entries:[{...entries[0],requireBinaryAlpha:true}]})
  assert.equal(strict.entries[0].alpha.status,'mismatch')
  await assert.rejects(()=>auditStylePack(app,{entries:[{...entries[1],frame:null}]}),/Invalid frame/)
  assert.equal((await app.call('workspace.inspect')).version,version)
  assert.deepEqual(await Promise.all([0,1].map(frame=>call('render.preview',{assetId:b.id,frame}))),raw)
 }finally{app.close()}
})

test('Style DNA fails rather than publishing results if the real project changes during audit',async()=>{
 const {app,call}=setup()
 try{
  const a=(await call('asset.create',{name:'Stale guard',width:16,height:16})).asset
  await call('draw.set_pixel',{assetId:a.id,x:2,y:3,color:'#112233'})
  const beforeVersion=(await app.call('workspace.inspect')).version
  const beforeRender=await call('render.preview',{assetId:a.id,frame:0})
  let injected=0
  const racing={call:async(tool,args={})=>{
   const r=await app.call(tool,args)
   if(tool==='asset.inspect'&&!injected++){
    await call('style.update',{patch:{name:'Intentional concurrent edit'}})
   }
   return r
  }}
  await assert.rejects(()=>auditStylePack(racing,{entries:[{assetId:a.id,role:'Prop'}]}),/Project changed during audit/)
  assert.equal((await app.call('workspace.inspect')).version,beforeVersion+1)
  assert.deepEqual(await call('render.preview',{assetId:a.id,frame:0}),beforeRender)
 }finally{app.close()}
})

test('Style DNA checks known generated grid, but never hard-fails an unverified repeated raster pattern',async()=>{
 const {app,call}=setup()
 try{
  const a=await call('generator.create',{kind:'lantern',style:'pixel',width:64,height:64,resolution:32,seed:193,shadow:false,light:'left'})
  const entry={assetId:a.assetId,role:'Lantern',expectedGridStep:2}
  const good=(await auditStylePack(app,{entries:[entry]})).entries[0]
  assert.equal(good.grid.status,'match')
  assert.equal(good.grid.declaredContract.step,2)
  assert.equal(good.grid.declaredContract.aligned,true)
  await call('draw.set_pixel',{assetId:a.assetId,x:8,y:8,color:'#ff00ff'})
  const broken=(await auditStylePack(app,{entries:[entry]})).entries[0]
  assert.equal(broken.grid.declaredContract.aligned,false)
  assert.equal(broken.grid.status,'mismatch')
  const im=bitmap(16,16)
  for(let y=2;y<14;y++)for(let x=2;x<14;x++){
   const c=((x>>1)+(y>>1))%2?[17,34,51,255]:[68,85,102,255]
   set(im,x,y,c)
  }
  const b=(await call('image.import',{name:'Unverified pattern',png:png(im).toString('base64')})).asset
  const inferred=(await auditStylePack(app,{entries:[{assetId:b.id,role:'Prop',expectedGridStep:1}]})).entries[0]
  assert.equal(inferred.grid.declaredContract,null)
  assert.ok(inferred.grid.diagnosis.candidates.some(x=>x.scale===2))
  assert.equal(inferred.grid.status,'unknown')
 }finally{app.close()}
})
