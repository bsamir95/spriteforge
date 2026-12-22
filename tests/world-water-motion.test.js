import test from 'node:test'
import assert from 'node:assert/strict'
import {worldExample} from '../core/terrain-world.js'
import {prepareWorldWaterMotion,worldWaterMotionFrame,worldWaterMotionAtlas} from '../core/world-water-motion.js'
import {studio} from '../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {digest} from '../core/store.js'
import {png,decode,region,hex} from '../core/raster.js'
import {unzipSync} from 'fflate'

test('mixed terrain retains all static dry, cliff/ramp, path, bridge and routing pixels across loop for both water art revisions',()=>{
 for(const artRevision of [1,2]){
  const recipe={...worldExample,water:{...worldExample.water,artRevision}}
  const p=prepareWorldWaterMotion(recipe),{frames,atlas}=worldWaterMotionAtlas(p)
  assert.ok(recipe.elevation.ramps.length&&recipe.water.bridges.length&&p.world.metadata.crossings.length)
  assert.ok(p.eligibleCount>100)
  assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
  assert.deepEqual(worldWaterMotionFrame(p,6).data,frames[0].data)
  const {originY,worldWidth:w,worldHeight:h}=p.world.metadata
  for(const [i,f] of frames.entries()){
   assert.deepEqual(region(atlas,i%3*f.w,Math.floor(i/3)*f.h,f.w,f.h).data,f.data)
   let changed=0
   for(let k=0;k<f.data.length;k+=4){
    if(f.data.readUInt32BE(k)===p.world.image.data.readUInt32BE(k))continue
    const x=(k/4)%w,y=Math.floor(k/4/w)-originY
    assert.ok(y>=0&&y<h)
    const src=(y*w+x)*4
    assert.equal(p.mask.data[k],255)
    assert.equal(p.eligible[src/4],1)
    assert.equal(p.water.mask.data[src],255)
    assert.equal(p.water.deckMask.data[src],0)
    assert.equal(p.world.image.data.readUInt32BE(k),p.water.image.data.readUInt32BE(src))
    assert.ok(p.water.palette.includes(hex(f.data.subarray(k,k+4))))
    changed++
   }
   assert.ok(changed>50&&changed<p.eligibleCount)
  }
 }
 assert.throws(()=>prepareWorldWaterMotion({...worldExample,water:undefined,paths:[]}),/needs water/)
})
test('world motion SDK export native coordinates, masks and preview parity read-only',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const recipe={...worldExample,water:{...worldExample.water,artRevision:2}}
 const start=(await app.call('workspace.inspect')).version
 const preview=(await app.call('terrain.world.motion_preview',{recipe,frame:3})).result
 const out=(await app.call('terrain.world.motion_export',{recipe})).result
 const f=unzipSync(Buffer.from(out.data,'base64')),m=JSON.parse(Buffer.from(f['world-motion.json']))
 const sheet=decode(Buffer.from(f['world-motion.png']))
 assert.equal(m.frames.length,6);assert.equal(m.loop,true)
 assert.equal(digest(Buffer.from(f['motion-mask.png'])),m.motionMaskSha256)
 assert.equal(digest(Buffer.from(f['routing-mask.png'])),m.routingMaskSha256)
 const meta=m.frames[3],b=png(region(sheet,meta.x,meta.y,meta.width,meta.height))
 assert.equal(b.toString('base64'),preview.data);assert.equal(digest(b),meta.sha256)
 assert.equal((await app.call('workspace.inspect')).version,start)
})
test('world frame real compact lean MCP equals SDK image bytes',async t=>{
 const app=studio({database:':memory:'}),mcp=new Client({name:'world-water-motion-qa',version:'1.0.0'})
 t.after(async()=>{await mcp.close();await app.close()})
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 const args={recipe:{...worldExample,water:{...worldExample.water,artRevision:2}},frame:5}
 const sdk=(await app.call('terrain.world.motion_preview',args)).result
 const out=await mcp.callTool({name:'system.invoke',arguments:{tool:'terrain.world.motion_preview',args}})
 assert.ok(!out.isError&&out.structuredContent?.ok,JSON.stringify(out.structuredContent?.error))
 assert.equal(out.structuredContent.result.data??out.content.find(x=>x.type==='image')?.data,sdk.data)
})
