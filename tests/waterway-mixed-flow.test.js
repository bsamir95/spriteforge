import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {studio} from '../sdk.js'
import {prepareWaterMotion,waterMotionAtlas,waterMotionFrame,waterRippleCandidates} from '../core/waterway-motion.js'
import {prepareWorldWaterMotion,worldWaterMotionAtlas,worldWaterMotionFrame} from '../core/world-water-motion.js'
import {digest} from '../core/store.js'
import {get,png,decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

const world=JSON.parse(readFileSync(new URL('./fixtures/living-creek-flow-recipe.json',import.meta.url)))
const withMixed=r=>({...r,motionProfile:'mixed-flow-v1'})
const recipe={...world.water,width:384,height:320,seed:world.elevation.seed}
const mixedWorld={...world,water:withMixed(world.water)}
const wide=p=>p.ripples.filter(r=>r.kind!=='short-flow')
const short=p=>p.ripples.filter(r=>r.kind==='short-flow')
const rgba=(image,n)=>image.data.readUInt32BE(n*4)
test('mixed pond and narrow creek: existing pond animation conserved, opt-in upstream flow, safe palette/routing and finite loop',()=>{
 for(const artRevision of [1,2]){
   const r={...recipe,artRevision},a=prepareWaterMotion(r),b=prepareWaterMotion(withMixed(r))
   assert.ok(wide(a).length>0)
   assert.equal(short(a).length,0)
   assert.ok(a.eligible.slice(0,68*r.width).some(Boolean))
   assert.ok(short(b).some(p=>p.y<68),'upstream creek was static while pond rippled')
   assert.deepEqual(wide(b),wide(a))
   for(const k of ['image','mask','deckMask','routing'])assert.deepEqual(a[k].data,b[k].data)
   const candidates=new Set(wide(a).flatMap(p=>waterRippleCandidates(p,r.width))),shortCells=new Set()
   for(const p of short(b))for(const n of p.cells){
     assert.ok(!candidates.has(n)&&!shortCells.has(n))
     shortCells.add(n)
     assert.equal(b.eligible[n],1)
     assert.equal(rgba(b.mask,n),0xffffffff)
     assert.equal(rgba(b.deckMask,n),0x000000ff)
   }
   const A=waterMotionAtlas(a),B=waterMotionAtlas(b)
   assert.deepEqual(B.atlas.data,waterMotionAtlas(prepareWaterMotion(withMixed(r))).atlas.data)
   assert.deepEqual(B.frames[0].data,waterMotionFrame(b,6).data)
   assert.equal(new Set(B.frames.map(f=>digest(f.data))).size,6)
   let upstream=0
   for(let i=0;i<6;i++){
      let changed=0;for(let n=0;n<r.width*r.height;n++)if(rgba(A.frames[i],n)!==rgba(B.frames[i],n)){
        assert.ok(shortCells.has(n));changed++
        if(n<68*r.width)upstream++
      }
      assert.ok(changed>0&&changed<=2*short(b).length)
   }
   assert.ok(upstream>0)
 }
})
test('mixed-world frames change only valid unoccluded masks; exact static cliff, path, bridge and routing',()=>{
 const a=prepareWorldWaterMotion(world),b=prepareWorldWaterMotion(mixedWorld)
 assert.deepEqual(a.world.image.data,b.world.image.data)
 assert.deepEqual(a.world.routing.data,b.world.routing.data)
 assert.deepEqual(a.world.metadata,b.world.metadata)
 assert.deepEqual(a.water.ripples.filter(r=>r.kind!=='short-flow'),wide(b.water))
 const {originY,worldWidth:w}=b.world.metadata
 const shortPixels=new Set(short(b.water).flatMap(r=>r.cells))
 const A=worldWaterMotionAtlas(a),B=worldWaterMotionAtlas(b)
 assert.deepEqual(worldWaterMotionFrame(b,6).data,B.frames[0].data)
 for(const [i,f] of B.frames.entries())for(let n=0;n<f.w*f.h;n++){
   if(rgba(f,n)===rgba(A.frames[i],n))continue
   const x=n%w,y=Math.floor(n/w)-originY,k=y*w+x
   assert.equal(rgba(b.mask,n),0xffffffff)
   assert.equal(rgba(b.water.mask,k),0xffffffff)
   assert.equal(rgba(b.water.deckMask,k),0x000000ff)
   assert.equal(b.eligible[k],1)
   assert.ok(shortPixels.has(k))
   assert.equal(rgba(b.world.image,n),rgba(b.water.image,k))
 }
})
test('mixed mode never invents flow for lakes or wide rivers; explicit mode can reverse upstream direction',()=>{
 const pond={...recipe,rivers:[],bridges:[]}
 assert.deepEqual(waterMotionAtlas(prepareWaterMotion(pond)).atlas.data,waterMotionAtlas(prepareWaterMotion(withMixed(pond))).atlas.data)
 const wideOnly={...recipe,lakes:[],bridges:[],rivers:[recipe.rivers[0].map(([x,y])=>[x,y,48])]}
 assert.deepEqual(waterMotionAtlas(prepareWaterMotion(wideOnly)).atlas.data,waterMotionAtlas(prepareWaterMotion(withMixed(wideOnly))).atlas.data)
 const rev=prepareWaterMotion(withMixed({...recipe,rivers:recipe.rivers.map(path=>[...path].reverse())}))
 const upstream=short(rev).filter(r=>r.y<68)
 assert.ok(upstream.length)
 assert.ok(upstream.every(r=>r.step[1]===-1))
})
test('SDK and compact MCP mixed flow metadata and preview/atlas match; profile persists on save and portable reopen',async t=>{
 const app=studio({database:':memory:'}),client=new Client({name:'mixed-flow-proof',version:'1'})
 t.after(async()=>{await client.close();await app.close()})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 const call=async(name,args)=>app.call(name,args)
 const args={recipe:mixedWorld,frame:2},sdk=(await call('terrain.world.motion_preview',args)).result
 assert.equal(sdk.metadata.motionProfile,'mixed-flow-v1')
 assert.ok(sdk.metadata.shortFlowRippleCount>0)
 const res=await client.callTool({name:'system.invoke',arguments:{tool:'terrain.world.motion_preview',args}})
 assert.ok(res.structuredContent?.ok,JSON.stringify(res.structuredContent?.error))
 assert.equal(res.structuredContent.result.data??res.content.find(x=>x.type==='image').data,sdk.data)
 assert.deepEqual(res.structuredContent.result.metadata,sdk.metadata)
 const exp=(await call('terrain.world.motion_export',{recipe:mixedWorld})).result,files=unzipSync(Buffer.from(exp.data,'base64'))
 const meta=JSON.parse(Buffer.from(files['world-motion.json'])),sheet=decode(Buffer.from(files['world-motion.png'])),f=meta.frames[2]
 assert.equal(png(region(sheet,f.x,f.y,f.width,f.height)).toString('base64'),sdk.data)
 const review=await call('terrain.world.preview',{recipe:mixedWorld})
 const saved=(await call('terrain.world.save',{recipe:review.result.recipe,fingerprint:review.result.fingerprint,expectedVersion:review.version})).result
 const opened=(await call('terrain.world.open',{assetId:saved.assetId})).result
 assert.equal(opened.data,review.result.data)
 assert.equal(opened.recipe.water.motionProfile,'mixed-flow-v1')
 const archive=(await call('project.export_file',{assetIds:[saved.assetId]})).result
 const restored=(await call('project.import_file',{data:archive.data})).result
 const reopened=(await call('terrain.world.open',{projectId:restored.id,assetId:saved.assetId})).result
 assert.deepEqual(reopened,opened)
})
