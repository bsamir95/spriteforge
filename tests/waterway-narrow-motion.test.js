import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {prepareWaterMotion,waterMotionFrame,waterMotionAtlas,shortFlowRippleCount,waterRippleCandidates} from '../core/waterway-motion.js'
import {prepareWorldWaterMotion,worldWaterMotionFrame,worldWaterMotionAtlas} from '../core/world-water-motion.js'
import {worldExample} from '../core/terrain-world.js'
import {digest} from '../core/store.js'
import {decode,png,region,hex} from '../core/raster.js'
import {unzipSync} from 'fflate'

const vertical=(artRevision=2,width=16,reverse=false)=>({width:256,height:224,seed:81,artRevision,
 rivers:[[...[ [128,0,width],[128,112,width],[128,224,width] ]]].map(p=>reverse?p.reverse():p),lakes:[]})
const curved={width:256,height:224,seed:81,artRevision:2,rivers:[[[116,0,16],[122,60,16],[108,112,16],[139,174,16],[144,224,16]]],lakes:[],
 bridges:[{from:[72,112],to:[152,112],width:16}]}
const world=r=>({version:1,elevation:{...worldExample.elevation,heights:Array.from({length:r.height/32},()=> '0'.repeat(r.width/32)),ramps:[],lateralRamps:[]},
 water:{artRevision:r.artRevision,rivers:r.rivers,lakes:r.lakes,...(r.bridges?{bridges:r.bridges}:{})},paths:[]})
const changed=(a,b)=>Array.from({length:a.w*a.h},(_,n)=>n).filter(n=>a.data.readUInt32BE(n*4)!==b.data.readUInt32BE(n*4))
const shallow={width:128,height:128,seed:81,artRevision:2,rivers:[],lakes:[[[60,60],[68,60],[68,68],[60,68]]]}

test('16px streams animate by translating real short deep-water pulses in the authored flow direction; exact masks and loop',()=>{
 for(const artRevision of [1,2])for(const reverse of [false,true]){
  const recipe=vertical(artRevision,16,reverse),p=prepareWaterMotion(recipe),{frames,atlas}=waterMotionAtlas(p)
  assert.ok(shortFlowRippleCount(p)>0)
  assert.equal(shortFlowRippleCount(p),p.ripples.length)
  const used=new Set()
  for(const r of p.ripples){
   assert.deepEqual(r.step,[0,reverse?-1:1])
   const cells=waterRippleCandidates(r,recipe.width)
   assert.equal(cells.length,4)
   assert.equal(new Set(cells).size,4)
   for(const [i,n] of cells.entries()){
    assert.equal(p.eligible[n],1)
    assert.equal(p.mask.data[n*4],255)
    if(i)assert.equal(n-cells[i-1],(reverse?-1:1)*recipe.width)
    assert.ok(!used.has(n));used.add(n)
   }
  }
  assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
  assert.deepEqual(waterMotionFrame(p,6).data,frames[0].data)
  assert.deepEqual(waterMotionFrame(p,-1).data,frames[5].data)
  assert.deepEqual(waterMotionAtlas(prepareWaterMotion(recipe)).atlas.data,atlas.data)
  for(const [i,f] of frames.entries()){
   assert.deepEqual(region(atlas,i%3*f.w,Math.floor(i/3)*f.h,f.w,f.h).data,f.data)
   const pixels=changed(p.image,f)
   assert.ok(pixels.length>0&&pixels.length<=2*p.ripples.length)
   for(const n of pixels){
    assert.ok(used.has(n));assert.equal(p.eligible[n],1)
    assert.ok(p.palette.includes(hex(f.data.subarray(n*4,n*4+4))))
   }
   const step=changed(f,frames[(i+1)%6])
   assert.ok(step.length>0&&step.length<=2*p.ripples.length,'including last-to-first loop')
  }
 }
})
test('24px and 48px controls plus canonical mixed terrain retain exact pre-fallback frames and masks',()=>{
 const frozen=[
  [1,24,'2a2c3a6304c872d7a524bcd5fe88df64950386d9636963ce0f10d749f16f6fea'],
  [1,48,'0b80e04d16d6ab399b624be1c9fe4ff14b64c690e7d941e197a6d5e7e6b9fabd'],
  [2,24,'80c3182cdb5a09bb0ce9cf47130546b0b431fb5f6d82ca83a47c4e8f7d41e569'],
  [2,48,'7ad020c22109fca20f94ef45dac2f8cb6dd30b96abafabce0d1861b79f19116f']
 ]
 for(const [rev,width,hash] of frozen){
  const p=prepareWaterMotion(vertical(rev,width))
  assert.equal(shortFlowRippleCount(p),0)
  assert.equal(digest(waterMotionAtlas(p).atlas.data),hash)
 }
 for(const [rev,atlas,mask] of [
  [1,'d59989630e118777170fa96c6cc72576e5b288a4b145887c2d96350bba7b6ea0','6cfc6c4deaea783d2250f1ea6d7ef0aa261b06e9477b35846b5a256a2a01414a'],
  [2,'45bc25f7981443a456daabda8ab0bbc365c21d198e20e56ddabe8acf97983ced','a65061a8ee2c28e0a0bb97d09baa722229bac89fcf13c84447c036d8bc86a27c']
 ]){
  const p=prepareWorldWaterMotion({...worldExample,water:{...worldExample.water,artRevision:rev}})
  assert.equal(digest(worldWaterMotionAtlas(p).atlas.data),atlas)
  assert.equal(digest(p.mask.data),mask)
  assert.equal(digest(p.world.routing.data),'d0779aa3b2ba411b2d2f7a41f361727c590d064995d95624f2dd3905d1dd28a8')
 }
})
test('curved narrow stream with bridge keeps composed terrain geometry, dry pixels, shoreline, depth, deck and routing exact',()=>{
 const recipe=world(curved),p=prepareWorldWaterMotion(recipe),{frames}=worldWaterMotionAtlas(p)
 assert.ok(p.world.metadata.crossings.length&&shortFlowRippleCount(p.water)>0)
 assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
 assert.deepEqual(worldWaterMotionFrame(p,6).data,frames[0].data)
 const {originY,worldWidth:w,worldHeight:h}=p.world.metadata
 const routing=digest(p.world.routing.data),staticWorld=digest(p.world.image.data),expected=new Set(p.water.ripples.flatMap(r=>waterRippleCandidates(r,w)))
 assert.equal(p.eligibleCount,expected.size)
 for(const f of frames){
  for(const n of changed(p.world.image,f)){
   const x=n%w,y=Math.floor(n/w)-originY,k=y*w+x
   assert.ok(y>=0&&y<h&&expected.has(k))
   assert.equal(p.mask.data[n*4],255)
   assert.equal(p.water.mask.data[k*4],255)
   assert.equal(p.water.deckMask.data[k*4],0)
   assert.equal(p.water.eligible[k],1)
   assert.equal(p.world.image.data.readUInt32BE(n*4),p.water.image.data.readUInt32BE(k*4))
  }
 }
 assert.equal(digest(p.world.routing.data),routing)
 assert.equal(digest(p.world.image.data),staticWorld)
})
test('shallow lake has no invented flow or fake six-frame success; SDK and compact MCP narrow exports agree',async t=>{
 const app=studio({database:':memory:'}),mcp=new Client({name:'narrow-water-motion',version:'1.0.0'})
 t.after(async()=>{await mcp.close();await app.close()})
 const zero=prepareWaterMotion(shallow)
 assert.equal(zero.stats.deep,0);assert.equal(zero.ripples.length,0)
 const version=(await app.call('workspace.inspect')).version
 await assert.rejects(app.call('terrain.waterway.motion_preview',{recipe:shallow,frame:0}),/eligible visible deep-water/)
 await assert.rejects(app.call('terrain.waterway.motion_export',{recipe:shallow}),/eligible visible deep-water/)
 await assert.rejects(app.call('terrain.world.motion_preview',{recipe:world(shallow),frame:0}),/no eligible visible deep-water/)
 const recipe=curved
 const preview=(await app.call('terrain.waterway.motion_preview',{recipe,frame:2})).result
 const exp=(await app.call('terrain.waterway.motion_export',{recipe})).result
 const original=(await app.call('terrain.waterway.export',{recipe})).result
 const file=unzipSync(Buffer.from(exp.data,'base64')),staticFiles=unzipSync(Buffer.from(original.data,'base64'))
 for(const name of ['water-mask.png','bridge-mask.png','routing-mask.png'])assert.deepEqual(file[name],staticFiles[name])
 const meta=JSON.parse(Buffer.from(file['water-motion.json'])),atlas=decode(Buffer.from(file['water-motion.png']))
 assert.equal(meta.motionProfile,'narrow-flow-fallback-v1')
 assert.ok(meta.shortFlowRippleCount>0)
 const f=meta.frames[2];assert.equal(png(region(atlas,f.x,f.y,f.width,f.height)).toString('base64'),preview.data)
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 const result=await mcp.callTool({name:'system.invoke',arguments:{tool:'terrain.waterway.motion_preview',args:{recipe,frame:2}}})
 assert.ok(!result.isError&&result.structuredContent?.ok,JSON.stringify(result.structuredContent?.error))
 assert.equal(result.structuredContent.result.data??result.content.find(x=>x.type==='image')?.data,preview.data)
 assert.deepEqual(result.structuredContent.result.metadata,preview.metadata)
 const mw=world(recipe),wp=(await app.call('terrain.world.motion_atlas_preview',{recipe:mw})).result
 const we=(await app.call('terrain.world.motion_export',{recipe:mw})).result
 const out=await mcp.callTool({name:'system.invoke',arguments:{tool:'terrain.world.motion_atlas_preview',args:{recipe:mw}}})
 assert.ok(!out.isError&&out.structuredContent?.ok,JSON.stringify(out.structuredContent?.error))
 assert.equal(out.structuredContent.result.data??out.content.find(x=>x.type==='image')?.data,wp.data)
 assert.deepEqual(out.structuredContent.result.metadata,wp.metadata)
 assert.deepEqual(we.metadata,wp.metadata)
 assert.equal(wp.metadata.motionProfile,'narrow-flow-fallback-v1')
 assert.equal((await app.call('workspace.inspect')).version,version)
})
