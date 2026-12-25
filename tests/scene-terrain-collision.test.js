import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,png,set} from '../core/raster.js'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'

const grid=['11011','11011','11011','11111']
const initialBlocked=[[4,0],[2,0],[2,2]].sort((a,b)=>a[1]-b[1]||a[0]-b[0])
const nextBlocked=[[2,0],[4,0],[1,2],[2,2]]
const simple={spawn:[0,0],props:[],blocked:[[4,0]]}
const rule={blockedClass:'0',passable:[[2,1]]}
const setup=async run=>{
 const {assetId:mapId}=await run('tileset.save',{grid,seed:81})
 const scene={...simple,mapId,terrainCollision:rule}
 const {assetId:id}=await run('scene.stage.save',{scene})
 return {mapId,id,scene}
}
const meta=(r,target)=>{const files=unzipSync(Buffer.from(r.data,'base64'));return JSON.parse(Buffer.from(files[(target==='phaser'?'assets/':'')+'scene.json']))}
const query=async (run,id,target)=>meta(await run('scene.stage.export',{assetId:id,target}),target)
test('explicit grid collision, manual and bridge overrides update atomically, survive history and portable archives; legacy unchanged',async t=>{
 const app=studio({database:':memory:'}),full=(...args)=>app.call(...args),run=async(...args)=>(await full(...args)).result;t.after(()=>app.close())
 const {mapId,id,scene}=await setup(run)
 const legacy={...simple,mapId},leg=(await run('scene.stage.save',{scene:legacy})).assetId
 const verify=async(expected,expectedGrid)=>{
  const result=await run('scene.stage.preview',{assetId:id})
  assert.deepEqual(result.scene,scene)
  assert.deepEqual(result.effectiveBlocked,expected)
  assert.equal((await run('export.asset',{assetId:id,format:'png'})).data,result.data)
  for(const target of ['godot','phaser']){
   assert.deepEqual((await query(run,id,target)).blocked,expected)
   assert.deepEqual((await query(run,leg,target)).blocked,legacy.blocked)
  }
  assert.equal((await run('scene.stage.preview',{assetId:leg})).effectiveBlocked,undefined)
  assert.deepEqual((await run('tileset.preview',{assetId:mapId})).map.grid,expectedGrid)
 }
 await verify(initialBlocked,grid)
 const version=(await full('workspace.inspect')).version
 await full('tilemap.paint',{assetId:mapId,points:[[1,2]],terrain:0,expectedVersion:version})
 assert.equal((await full('workspace.inspect')).version,version+1)
 const nextGrid=['11011','11011','10011','11111']
 await verify(nextBlocked,nextGrid)
 const updated=(await full('workspace.inspect')).version
 const before=await run('scene.stage.preview',{assetId:id})
 for(const mode of ['paint','fill']){
  await assert.rejects(full('tilemap.paint',{assetId:mapId,points:[[0,0]],terrain:0,...(mode==='fill'?{mode}:{})}),/Player start is blocked/)
 }
 assert.equal((await full('workspace.inspect')).version,updated)
 assert.deepEqual(await run('scene.stage.preview',{assetId:id}),before)
 await verify(nextBlocked,nextGrid)
 await run('history.undo');await verify(initialBlocked,grid)
 await run('history.redo');await verify(nextBlocked,nextGrid)
 const archive=await run('project.export_file',{assetIds:[id,leg]})
 // Reject a tampered portable edit, rather than admitting invalid collision.
 const corrupt=JSON.parse(Buffer.from(archive.data,'base64'))
 corrupt.project.assets[id].sceneStage.spawn=[2,0]
 await assert.rejects(run('project.import_file',{data:Buffer.from(JSON.stringify(corrupt)).toString('base64')}),/player start is blocked/i)
 assert.deepEqual(await run('scene.stage.preview',{assetId:id}),before)
 const {id:projectId}=await run('project.import_file',{data:archive.data})
 for(const target of ['godot','phaser']){
   const exported=(await full('scene.stage.export',{assetId:id,projectId,target})).result
   assert.deepEqual(meta(exported,target).blocked,nextBlocked)
 }
 const reopened=(await full('scene.stage.preview',{projectId,assetId:id})).result
 assert.deepEqual(reopened,before)
})
test('class choice is explicit; reject inconsistent or out-of-bounds overrides, blocked spawn, and brush respects effective mask',async t=>{
 const app=studio({database:':memory:'}),full=(...args)=>app.call(...args),run=async(...args)=>(await full(...args)).result;t.after(()=>app.close())
 const {mapId,id,scene}=await setup(run)
 const version=(await full('workspace.inspect')).version
 for(const [patch,message] of [
  [{terrainCollision:{...rule,passable:[[4,0]]}},/both manually blocked and passable/],
  [{terrainCollision:{...rule,passable:[[2,1],[2,1]]}},/Duplicate passable/],
  [{terrainCollision:{...rule,passable:[[5,0]]}},/outside the map/],
  [{spawn:[2,0]},/Player start is blocked/],
  [{terrainCollision:{blockedClass:'1',passable:[]}},/Player start is blocked/],
 ]){
  for(const tool of ['scene.stage.preview','scene.stage.save','scene.stage.export'])
   await assert.rejects(full(tool,{scene:{...scene,...patch}}),message)
  assert.equal((await full('workspace.inspect')).version,version)
 }
 const reversed=await run('scene.stage.preview',{scene:{...scene,spawn:[2,0],terrainCollision:{blockedClass:'1',passable:[]}}})
 assert.equal(reversed.effectiveBlocked.length,17)
 const raster=bitmap(4,4);set(raster,1,1,[64,90,50,255])
 const {assetId}=await run('image.import',{png:png(raster).toString('base64'),name:'Bridge test prop'})
 const options={assetId:id,members:[{assetId,anchor:[2,4]}],radius:3,requestedCount:1,minSpacing:1}
 const denied=await run('scene.prop_brush.preview',{...options,points:[[80,16]]})
 assert.equal(denied.placed,0);assert.ok(denied.rejected.blockedCell>0)
 const allowed=await run('scene.prop_brush.preview',{...options,points:[[80,48]]})
 assert.equal(allowed.placed,1);assert.deepEqual(allowed.effectiveBlocked,initialBlocked)
 assert.deepEqual(allowed.scene.terrainCollision,rule)
 // Bridge remains explicit when a terrain edit changes the cell to dry.
 await run('tilemap.paint',{assetId:mapId,points:[[2,1]],terrain:1})
 await run('tilemap.paint',{assetId:mapId,points:[[2,1]],terrain:0})
 assert.deepEqual((await run('scene.stage.preview',{assetId:id})).effectiveBlocked,initialBlocked)
})
test('SDK, CLI, editor REST and compact lean MCP return same effective block mask; reject spawn repaint on each entry point',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-collision-')),database=join(dir,'db.sqlite'),app=studio({database}),server=await testServer(database),client=new Client({name:'scene-collision',version:'1.0.0'})
 try{
  const run=async(...args)=>(await app.call(...args)).result,{id,mapId}=await setup(run)
  const args={assetId:id},expected=await run('scene.stage.preview',args),env={...process.env,SPRITEFORGE_DB:database}
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const cli=(tool,args)=>spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8',timeout:20000,maxBuffer:4_000_000})
  const rest=(tool,args)=>fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor',connection:'close'},body:JSON.stringify({tool,args})})
  const c=cli('scene.stage.preview',args);assert.equal(c.status,0,c.stderr||c.stdout)
  assert.deepEqual(JSON.parse(c.stdout).result,expected)
  const res=await rest('scene.stage.preview',args);assert.equal(res.status,200);assert.deepEqual((await res.json()).result,expected)
  const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'scene.stage.preview',args}})
  assert.ok(!mcp.isError&&mcp.structuredContent.ok);assert.deepEqual(mcp.structuredContent.result.effectiveBlocked,expected.effectiveBlocked)
  const paint={assetId:mapId,points:[[0,0]],terrain:0}
  const version=(await app.call('workspace.inspect')).version
  assert.notEqual(cli('tilemap.paint',paint).status,0)
  const failure=await rest('tilemap.paint',paint);assert.ok(failure.status>=400);assert.match(JSON.stringify(await failure.json()),/Player start is blocked/)
  const mcpFailure=await client.callTool({name:'system.invoke',arguments:{tool:'tilemap.paint',args:paint}})
  assert.ok(mcpFailure.isError||!mcpFailure.structuredContent.ok)
  assert.match(JSON.stringify(mcpFailure.structuredContent),/Player start is blocked/)
  assert.equal((await app.call('workspace.inspect')).version,version)
  assert.deepEqual(await run('scene.stage.preview',args),expected)
 }finally{await client.close();app.close();await server.stop();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})
