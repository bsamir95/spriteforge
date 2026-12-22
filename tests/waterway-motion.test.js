import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {unzipSync} from 'fflate'
import {prepareWaterMotion,waterMotionFrame,waterMotionAtlas} from '../core/waterway-motion.js'
import {decode,png,region} from '../core/raster.js'
import {digest} from '../core/store.js'
const recipe={width:256,height:224,seed:81,rivers:[[[0,110,48],[128,110,48],[256,110,48]]],lakes:[],bridges:[{from:[128,64],to:[128,158],width:24}]}
test('water motion is a real six-frame loop while all dry, shallow, bridge and shadow pixels remain exact',()=>{
  const p=prepareWaterMotion(recipe)
  const {frames,atlas}=waterMotionAtlas(p)
  assert.ok(p.ripples.length>10)
  assert.equal(frames.length,6)
  const hashes=frames.map(f=>digest(f.data))
  assert.equal(new Set(hashes).size,6)
  assert.deepEqual(waterMotionFrame(p,6).data,frames[0].data)
  assert.deepEqual(waterMotionFrame(p,-1).data,frames[5].data)
  assert.deepEqual(waterMotionAtlas(prepareWaterMotion(recipe)).atlas.data,atlas.data)
  for(const [j,f] of frames.entries()){
    let changes=0
    assert.deepEqual(region(atlas,j%3*f.w,Math.floor(j/3)*f.h,f.w,f.h).data,f.data)
    for(let i=0;i<f.data.length;i+=4){
      if(f.data.subarray(i,i+4).equals(p.image.data.subarray(i,i+4)))continue
      assert.equal(p.mask.data[i],255)
      assert.equal(p.deckMask.data[i],0)
      assert.equal(p.image.data.readUInt32BE(i),0x2c586bff)
      assert.equal(p.eligible[i/4],1)
      changes++
    }
    assert.ok(changes>=p.ripples.length&&changes<=p.ripples.length*4)
  }
})
test('SDK ZIP manifest matches native preview, masks and frame hashes; preview/export are read-only',async t=>{
  const app=studio({database:':memory:'});t.after(()=>app.close())
  const start=(await app.call('workspace.inspect')).version
  const preview=(await app.call('terrain.waterway.motion_preview',{recipe,frame:4})).result
  const exported=(await app.call('terrain.waterway.motion_export',{recipe})).result
  const files=unzipSync(Buffer.from(exported.data,'base64'))
  const sheet=decode(Buffer.from(files['water-motion.png']))
  const meta=JSON.parse(Buffer.from(files['water-motion.json']))
  assert.equal(meta.loop,true);assert.equal(meta.frameCount,6);assert.equal(meta.frameDurationMs,120)
  for(const f of meta.frames){
    const tile=png(region(sheet,f.x,f.y,f.width,f.height))
    assert.equal(digest(tile),f.sha256)
    if(f.index===4)assert.equal(tile.toString('base64'),preview.data)
  }
  const old=(await app.call('terrain.waterway.preview',{recipe})).result.metadata
  assert.equal(meta.waterMaskSha256,old.sha256.waterMask)
  assert.equal(meta.bridgeMaskSha256,old.sha256.bridgeMask)
  assert.equal(digest(Buffer.from(files['routing-mask.png'])),old.sha256.routingMask)
  assert.equal((await app.call('workspace.inspect')).version,start)
  await assert.rejects(app.call('terrain.waterway.motion_preview',{recipe,frame:6}))
})
test('compact lean MCP returns byte-identical animation frame',async t=>{
  const app=studio({database:':memory:'})
  const mcp=new Client({name:'water-motion-qa',version:'1.0.0'})
  t.after(async()=>{await mcp.close();await app.close()})
  await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
  const args={recipe,frame:3},tool='terrain.waterway.motion_preview'
  const sdk=(await app.call(tool,args)).result
  const out=await mcp.callTool({name:'system.invoke',arguments:{tool,args}})
  assert.ok(!out.isError&&out.structuredContent?.ok,JSON.stringify(out.structuredContent?.error))
  assert.equal(out.structuredContent.result.data??out.content.find(x=>x.type==='image')?.data,sdk.data)
})
