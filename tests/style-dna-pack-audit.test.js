import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,set,png} from '../core/raster.js'
import {auditStylePack,auditStylePackBatches} from '../scripts/style-dna-pack/audit.js'

const make=async(app,name,paint)=>{
 const im=bitmap(16,16);paint(im)
 const {result}=await app.call('image.import',{name,png:png(im).toString('base64')})
 return result.asset.id
}
const ink=[32,80,32,255],gold=[200,160,32,255]
const rect=(im,x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(im,i,j,c)}
const profile={palette:['#205020','#c8a020'],locked:true,tileSize:16,pixelScale:1,worldScale:32,lighting:'Upper left',perspective:'Three-quarter'}
test('multicategory SDK pack: exact locked colors, explicit opaque size, declared context and grid evidence',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=(tool,args={})=>app.call(tool,args)
 await call('style.update',{patch:{...profile,locked:false}})
 const prop=await make(app,'Small prop',im=>{rect(im,4,3,4,4,ink);set(im,0,14,[32,80,32,127]);set(im,15,15,[255,0,0,0])})
 const off=await make(app,'Off palette',im=>{rect(im,4,3,4,4,ink);set(im,5,5,[255,0,0,255])})
 const large=await make(app,'Wrong size',im=>rect(im,1,1,12,12,gold))
 const repeat=await make(app,'Upscale candidate',im=>{for(let y=0;y<6;y++)for(let x=0;x<6;x++)if((x+y)%2===0)rect(im,x*2+2,y*2+2,2,2,ink);else rect(im,x*2+2,y*2+2,2,2,gold)})
 await call('asset.update',{assetId:repeat,patch:{pixelScale:2}})
 await call('style.update',{patch:{locked:true}})
 const before=(await call('workspace.inspect')).version
 const opts={entries:[
  {assetId:prop,role:'inventory',physicalBoundsCells:{width:[.25,.25],height:[.25,.25]},sourcePerspective:' three-quarter ',sourceLighting:'upper LEFT'},
  {assetId:off,role:'rock',sourcePerspective:'Side view'},
  {assetId:large,role:'vegetation',physicalBoundsCells:{width:[.1,.4],height:[.1,.4]}},
  {assetId:repeat,role:'building',expectedGridStep:1},
 ]}
 const r=await auditStylePack(app,opts),[a,b,c,d]=r.entries
 assert.equal(a.checks.palette,'match');assert.equal(a.palette.outsidePixels,0);assert.equal(a.native.partialAlphaPixels,1)
 assert.equal(a.checks.physicalBounds,'match');assert.deepEqual(a.native.opaqueBounds,{x:4,y:3,w:4,h:4})
 assert.ok(a.native.bounds.w>a.native.opaqueBounds.w)
 assert.equal(a.checks.alpha,'advisory');assert.equal(a.checks.lighting,'match');assert.equal(a.checks.perspective,'match')
 assert.equal(b.checks.palette,'mismatch');assert.equal(b.palette.outsidePixels,1);assert.equal(b.checks.perspective,'mismatch')
 assert.equal(c.checks.physicalBounds,'mismatch');assert.equal(c.visibleBounds.physicalSize,'not-verified')
 assert.equal(d.checks.pixelScale,'mismatch');assert.equal(d.checks.grid,'unknown');assert.ok(d.grid.diagnosis.candidates.some(x=>x.scale===2))
 assert.equal(d.technicalStatus,'review-required')
 assert.equal(r.summary.frameCount,4);assert.equal(Object.values(r.summary.technicalStatus).reduce((a,b)=>a+b),4)
 assert.equal(r.status,'human-visual-review-required');assert.equal(r.entries.every(e=>e.artisticScore===null&&e.reward===null),true)
 assert.ok(!JSON.stringify(r).includes('data:image'));assert.equal((await call('workspace.inspect')).version,before)
 assert.deepEqual(await auditStylePack(app,opts),r)
 const hard=await auditStylePack(app,{entries:[{assetId:prop,role:'strict',requireBinaryAlpha:true}]});assert.equal(hard.entries[0].technicalStatus,'mismatch')
})
test('explicit sampled animated frames use actual composite; late off-palette frame, uncovered frame and unlocked advisory remain visible',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 await app.call('style.update',{patch:{...profile,locked:false}})
 const actor=await make(app,'Animated actor',im=>rect(im,4,3,4,8,ink))
 const a=(await app.call('asset.inspect',{assetId:actor})).result.asset
 await app.call('timeline.frame',{assetId:actor,index:0,action:'duplicate'})
 await app.call('timeline.frame',{assetId:actor,index:1,action:'duplicate'})
 await app.call('draw.stroke',{assetId:actor,layerId:a.layers[0].id,frame:1,points:[[5,5]],color:'#ff0000'})
 await app.call('style.update',{patch:{locked:true}})
 const before=(await app.call('workspace.inspect')).version
 const options={entries:[{assetId:actor,role:'character',frame:0},{assetId:actor,role:'character',frame:1}]}
 const r=await auditStylePack(app,options)
 assert.equal(r.entries[0].palette.outsidePixels,0);assert.equal(r.entries[1].palette.outsidePixels,1)
 assert.notEqual(r.entries[0].contract.sha256.rgba,r.entries[1].contract.sha256.rgba)
 assert.deepEqual(r.coverage,[{assetId:actor,frames:[0,1],totalFrames:3,coverage:'sampled'}])
 assert.equal(r.entries[1].technicalStatus,'mismatch')
 assert.equal((await app.call('workspace.inspect')).version,before)
 await app.call('style.update',{patch:{locked:false}})
 const unlocked=await auditStylePack(app,options);assert.equal(unlocked.entries[1].checks.palette,'advisory');assert.equal(unlocked.entries[1].technicalStatus,'review-required')
 const all=await auditStylePack(app,{entries:[...options.entries,{assetId:actor,role:'character',frame:2}]});assert.equal(all.coverage[0].coverage,'all')
})
test('bounds, invalid schema, frame, missing asset, empty export and concurrent project change are fail closed',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const empty=(await app.call('asset.create',{name:'Empty',width:8,height:8})).result.assetId
 const entry={assetId:empty,role:'empty'}
 const r=await auditStylePack(app,{entries:[entry]});assert.equal(r.entries[0].contract.status,'unavailable');assert.equal(r.entries[0].technicalStatus,'mismatch')
 await assert.rejects(()=>auditStylePack(app,{entries:[entry,entry]}),/Duplicate/)
 await assert.rejects(()=>auditStylePack(app,{entries:[{...entry,frame:null}]}),/Invalid frame/)
 await assert.rejects(()=>auditStylePack(app,{entries:[{...entry,frame:1}]}),/Invalid native canvas or frame/)
 await assert.rejects(()=>auditStylePack(app,{entries:[entry],unknown:true}),/Invalid audit options/)
 await assert.rejects(()=>auditStylePack(app,{entries:[{...entry,physicalBoundsCells:{width:[2,1],height:[0,1]}}]}),/Invalid explicit/)
 await assert.rejects(()=>auditStylePack(app,{entries:[{assetId:'not-real',role:'prop'}]}))
 const big=(await app.call('asset.create',{name:'Large',width:2048,height:2048})).result.assetId
 await assert.rejects(()=>auditStylePack(app,{entries:[entry,{assetId:big,role:'atlas'}]}),/4 megapixel/)
 const wrapped={call:async(tool,args)=>{if(tool==='asset.inspect')await app.call('style.update',{patch:{notes:'changed'}});return app.call(tool,args)}}
 await assert.rejects(()=>auditStylePack(wrapped,{entries:[entry]}),/Project changed during audit/)
})
test('100 actual native frame entries audit in bounded stable chunks, not 100 distinct assets',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 await app.call('style.update',{patch:profile})
 const actor=await make(app,'Controlled frame budget',im=>rect(im,2,3,4,8,ink))
 // Real local timeline entries; controlled repeated art is not a diversity claim.
 for(let n=0;n<99;n+=30)await app.call('workflow.batch',{steps:Array.from({length:Math.min(30,99-n)},()=>({tool:'timeline.frame',args:{assetId:actor,index:0,action:'duplicate'}}))})
 const entries=Array.from({length:100},(_,frame)=>({assetId:actor,role:'character-control',frame}))
 const version=(await app.call('workspace.inspect')).version
 const r=await auditStylePackBatches(app,{entries})
 assert.equal(r.summary.assetCount,1);assert.equal(r.summary.frameCount,100)
 assert.deepEqual(r.batch.chunks.map(x=>x.entries),[32,32,32,4])
 assert.ok(r.batch.chunks.every(c=>c.reviewedVersion===version&&c.nativePixels<=4194304))
 assert.equal(r.coverage[0].coverage,'all');assert.equal(r.coverage[0].totalFrames,100)
 assert.equal((await app.call('workspace.inspect')).version,version)
 await assert.rejects(()=>auditStylePackBatches(app,{entries:[...entries,entries[0]]}),/Choose 1–100/)
 let styleReads=0
 const adapter={call:async(tool,args)=>{
  if(tool==='style.get'&&++styleReads===4)await app.call('style.update',{patch:{notes:'new revision'}})
  return app.call(tool,args)
 }}
 await assert.rejects(()=>auditStylePackBatches(adapter,{entries:entries.slice(0,33)}),/Project changed between audit chunks/)
})
