import test from 'node:test'
import assert from 'node:assert/strict'
import { renderCurvedTrail,smoothTrail } from '../core/curved-trail.js'
import { studio } from '../sdk.js'
import { get,png } from '../core/raster.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const recipe={width:192,height:160,seed:31,paths:[[{x:5,y:140,width:25},{x:43,y:125,width:32},{x:80,y:115,width:22},{x:110,y:55,width:28},{x:185,y:12,width:18}],[{x:80,y:115,width:20},{x:145,y:125,width:24},{x:186,y:150,width:15}]]}
test('world-space path is deterministic, curved, variable width and transparent outside',()=>{
  const a=renderCurvedTrail(recipe), b=renderCurvedTrail(recipe)
  assert.ok(a.image.data.equals(b.image.data))
  assert.ok(!a.image.data.equals(renderCurvedTrail({...recipe,seed:32}).image.data))
  assert.equal(a.validation.paths,2)
  assert.equal(a.validation.controlPoints,8)
  assert.equal(get(a.trail,4,4)[3],0)
  assert.equal(get(a.trail,5,140)[3],255)
  assert.equal(get(a.trail,185,12)[3],255)
  assert.equal(get(a.trail,186,150)[3],255)
  for(let i=3;i<a.trail.data.length;i+=4) assert.ok([0,255].includes(a.trail.data[i]))
  for(let i=3;i<a.image.data.length;i+=4) assert.equal(a.image.data[i],255)
  const p=smoothTrail(recipe.paths[0])
  assert.ok(p.length>recipe.paths[0].length)
  assert.deepEqual(p[0],[5,140,12.5])
  assert.deepEqual(p.at(-1),[185,12,9])
  assert.ok(p.every(([x,y,r])=>x>=5&&x<=185&&y>=12&&y<=140&&r>=9&&r<=16))
})
test('SDK read only preview, editable two-layer save and undo match PNG',async t=>{
  const app=studio({database:':memory:'});t.after(()=>app.close())
  const start=await app.call('workspace.inspect')
  const a=await app.call('terrain.trail.preview',{recipe})
  assert.equal(a.version,start.version)
  assert.equal(a.result.data,png(renderCurvedTrail(recipe).image).toString('base64'))
  await assert.rejects(app.call('terrain.trail.save',{recipe:{...recipe,paths:[[{x:11,y:11,width:8},{x:11,y:11,width:9}]]}}),/consecutive/i)
  assert.equal((await app.call('workspace.inspect')).version,start.version)
  const b=await app.call('terrain.trail.save',{recipe})
  assert.equal(b.version,start.version+1)
  assert.deepEqual(b.result.asset.layers.map(l=>l.name),['Meadow','Trail'])
  const preview=await app.call('render.preview',{assetId:b.result.assetId})
  assert.equal(preview.result.data,a.result.data)
  await app.call('history.undo')
  await assert.rejects(app.call('render.preview',{assetId:b.result.assetId}))
})
test('real stdio MCP preview equals SDK bytes',async t=>{
  const app=studio({database:':memory:'});t.after(()=>app.close())
  const client=new Client({name:'trail-qa',version:'1.0.0'})
  const transport=new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}})
  t.after(()=>client.close())
  await client.connect(transport)
  const out=await client.callTool({name:'system.invoke',arguments:{tool:'terrain.trail.preview',args:{recipe}}})
  const payload=out.structuredContent??JSON.parse(out.content[0].text)
  const a=await app.call('terrain.trail.preview',{recipe})
  assert.ok((payload.result.data??out.content.find(v=>v.type==="image")?.data)===a.result.data)
})

test('revision 2 preserves alpha coverage, changes art and matches SDK preview while revision 1 replays',async t=>{
  const a=renderCurvedTrail(recipe),b=renderCurvedTrail({...recipe,rendererRevision:2})
  assert.deepEqual(a.image.data,renderCurvedTrail({...recipe,rendererRevision:1}).image.data)
  assert.notEqual(a.image.data.compare(b.image.data),0)
  assert.equal(a.validation.paintedPixels,b.validation.paintedPixels)
  for(let i=3;i<a.trail.data.length;i+=4) assert.equal(a.trail.data[i],b.trail.data[i])
  assert.deepEqual(b.image.data,renderCurvedTrail({...recipe,rendererRevision:2}).image.data)
  const app=studio({database:':memory:'}); t.after(()=>app.close())
  const preview=await app.call('terrain.trail.preview',{recipe:{...recipe,rendererRevision:2}})
  assert.equal(preview.result.data,png(b.image).toString('base64'))
  const saved=await app.call('terrain.trail.save',{recipe:{...recipe,rendererRevision:2}})
  assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,preview.result.data)
})
