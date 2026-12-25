import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {worldExample,renderWorld} from '../core/terrain-world.js'
import {worldEngineFiles} from '../core/world-engine-project.js'
import {worldMotionGodotFiles} from '../core/world-motion-godot.js'
import {unzipSync} from 'fflate'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {bitmap,blit,decode,png} from '../core/raster.js'
import {digest} from '../core/store.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=data=>JSON.parse(Buffer.from(data))
const run=app=>async (tool,args={})=>(await app.call(tool,args)).result
const originalProp=readFileSync(new URL('../sample/asset-production-pro/pilot12-undergrowth/meadow-tuft.png',import.meta.url))
async function setup(app,recipe=worldExample){
 const call=run(app),review=await app.call('terrain.world.preview',{recipe})
 const map=await call('terrain.world.save',{recipe:review.result.recipe,fingerprint:review.result.fingerprint,expectedVersion:review.version,name:'Graph source'})
 const prop=await call('image.import',{name:'Existing native meadow tuft',png:originalProp.toString('base64')})
 const getNode=(x,y)=>review.result.metadata.anchors.find(n=>n.x===x&&n.y===y)
 const n=getNode(8,10)??getNode(1,3),spawn=getNode(2,12)?[2,12]:[1,1]
 const scene={mapId:map.assetId,spawn,props:[{assetId:prop.assetId,x:n.pixel[0],y:n.pixel[1]}],blocked:[],worldGraph:{}}
 return {scene,map,prop,review:review.result}
}
test('mixed projected world scene preserves exact terrain/routing/graph, native prop overlay, explicit spawn, history and portable reopen',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close());const call=run(app)
 const {scene,map,prop,review}=await setup(app)
 const before=(await app.call('workspace.inspect')).version
 const original=unpack(await call('terrain.world.engine_export',{recipe:review.recipe,target:'godot'}))
 const preview=await call('scene.stage.preview',{scene})
 assert.equal(preview.terrainMode,'projected-graph');assert.equal(preview.graph.originY,72);assert.equal(preview.graph.connectedBridges,1)
 assert.equal(preview.width,640);assert.equal(preview.height,520)
 assert.deepEqual(preview.graph.links,review.metadata.links)
 assert.equal((await app.call('workspace.inspect')).version,before)
 const saved=await call('scene.stage.save',{scene,name:'Reviewed graph scene',expectedVersion:before})
 const id=saved.assetId
 const initialPreview=(await call('export.asset',{assetId:id,format:'png'})).data
 assert.equal(initialPreview,preview.data)
 for(const target of ['godot','phaser']){
  const files=unpack(await call('scene.stage.export',{assetId:id,target}))
  assert.deepEqual(files['world.png'],original['world.png'])
  assert.deepEqual(files['routing-mask.png'],original['routing-mask.png'])
  const runtime=parse(files['runtime.json']),manifest=parse(files['scene.json'])
  const {startNode,...graph}=runtime
  assert.deepEqual(graph,parse(original['runtime.json']))
  assert.deepEqual([runtime.nodes[startNode].x,runtime.nodes[startNode].y],scene.spawn)
  assert.equal(manifest.terrainMode,'projected-graph');assert.equal(manifest.worldSource.fingerprint,review.fingerprint)
  assert.deepEqual(manifest.sourceBinding,preview.scene.worldGraph.binding)
  assert.equal(manifest.routingSha256,digest(Buffer.from(original['routing-mask.png'])))
  assert.equal(manifest.overlay.sha256,digest(Buffer.from(files['scene-overlay.png'])))
  assert.deepEqual(Buffer.from(files['prop-0.png']),png(decode(originalProp)))
  assert.equal(Buffer.from(files['preview.png']).toString('base64'),initialPreview)
  const terrain=decode(Buffer.from(original['world.png'])),overlay=decode(Buffer.from(files['scene-overlay.png']))
  assert.deepEqual(blit(terrain,overlay).data,decode(Buffer.from(files['preview.png'])).data)
  assert.ok(overlay.data.some((v,i)=>i%4===3&&v>0))
  assert.equal(Object.hasOwn(files,'map.json'),false);assert.equal(Object.hasOwn(files,'atlas.png'),false)
 }
 const updatedScene={...preview.scene,spawn:[3,12]}
 await call('scene.stage.save',{scene:updatedScene,replaceAssetId:id,expectedVersion:(await app.call('workspace.inspect')).version})
 await call('history.undo');assert.deepEqual((await call('scene.stage.preview',{assetId:id})).scene,preview.scene)
 await call('history.redo');assert.deepEqual((await call('scene.stage.preview',{assetId:id})).scene,updatedScene)
 const archive=await call('project.export_file',{assetIds:[id]})
 assert.deepEqual(new Set(archive.selection.retainedAssetIds),new Set([map.assetId,id,prop.assetId]))
 const corrupt=parse(Buffer.from(archive.data,'base64'))
 // A valid-width but disconnected wet/blocked spawn can't be smuggled through import.
 const blocked=review.metadata.blockedCells[0];assert.ok(blocked)
 corrupt.project.assets[id].sceneStage.spawn=blocked
 await assert.rejects(call('project.import_file',{data:Buffer.from(JSON.stringify(corrupt)).toString('base64')}),/connected Terrain World graph spawn/)
 const imported=await call('project.import_file',{data:archive.data})
 assert.deepEqual((await call('scene.stage.preview',{projectId:imported.id,assetId:id})).scene,updatedScene)
 assert.equal((await call('export.asset',{projectId:imported.id,assetId:id,format:'png'})).data,initialPreview)
 const tampered=parse(Buffer.from(archive.data,'base64'))
 tampered.project.assets[id].sceneStage.worldGraph.binding.routing='0'.repeat(64)
 await assert.rejects(call('project.import_file',{data:Buffer.from(JSON.stringify(tampered)).toString('base64')}),/source recipe or routing changed/)
})
test('animated graph export retains the exact six native world-motion frames and rejects unsupported editing or stale source',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close());const call=run(app)
 const {scene,map,prop,review}=await setup(app)
 const before=(await app.call('workspace.inspect')).version
 const original=unpack(await call('terrain.world.motion_godot_export',{recipe:review.recipe}))
 const draft={...scene,worldGraph:{waterMotion:true}}
 const files=unpack(await call('scene.stage.export',{scene:draft,target:'godot'}))
 for(const key of ['world.png','routing-mask.png','world-motion.png','world-motion.json','motion-mask.png'])assert.deepEqual(files[key],original[key],key)
 assert.match(Buffer.from(files['world.gd']).toString(),/bg.play\("water"\)/)
 await assert.rejects(call('scene.stage.export',{scene:draft,target:'phaser'}),/Godot only/)
 for(const bad of [{...scene,blocked:[[1,1]]},{...scene,terrainCollision:{blockedClass:'0',passable:[]}},{...scene,player:{assetId:map.assetId}},{...scene,props:[{...scene.props[0],collision:{width:16,height:8}}]},{...scene,props:[{...scene.props[0],x:10,y:10}]}]){
  await assert.rejects(call('scene.stage.save',{scene:bad,expectedVersion:before}),/graph|Graph/)
 }
 assert.equal((await app.call('workspace.inspect')).version,before)
 const saved=await call('scene.stage.save',{scene,expectedVersion:before})
 await assert.rejects(call('scene.stage.compare_styles',{assetId:saved.assetId}),/Graph scene style comparison/)
 const editVersion=(await app.call('workspace.inspect')).version
 const mapImage=decode(Buffer.from((await call('export.asset',{assetId:map.assetId,format:'png'})).data,'base64'))
 const replacement=bitmap(1,1);replacement.data.set([255,0,255,255])
 assert.notDeepEqual(mapImage.data.subarray(0,4),replacement.data)
 await call('canvas.write_region',{assetId:map.assetId,x:0,y:0,width:1,height:1,rgba:replacement.data.toString('base64'),expectedVersion:editVersion})
 const editedVersion=(await app.call('workspace.inspect')).version
 await assert.rejects(call('scene.stage.preview',{assetId:saved.assetId}),/raster differs/)
 await assert.rejects(call('project.export_file',{assetIds:[saved.assetId]}),/raster differs/)
 assert.equal((await app.call('workspace.inspect')).version,editedVersion)
 await call('history.undo')
 assert.equal((await call('scene.stage.preview',{assetId:saved.assetId})).terrainMode,'projected-graph')
 const propEdited=bitmap(1,1);propEdited.data.set([255,0,255,255])
 const previous=(await call('scene.stage.preview',{assetId:saved.assetId})).data
 // Change one visible pixel of the actual existing native source prop.
 const b=decode(originalProp),index=b.data.findIndex((v,i)=>i%4===3&&v===255)
 assert.ok(index>=0)
 const px=(index>>2)%b.w,py=Math.floor((index>>2)/b.w)
 await call('canvas.write_region',{assetId:prop.assetId,x:px,y:py,width:1,height:1,rgba:propEdited.data.toString('base64')})
 const current=await call('scene.stage.preview',{assetId:saved.assetId})
 assert.notEqual(current.data,previous)
 await assert.rejects(call('scene.stage.export',{assetId:saved.assetId}),/stale or edited/)
 await assert.rejects(call('project.export_file',{assetIds:[saved.assetId]}),/stale or edited/)
 await call('scene.stage.save',{scene:current.scene,replaceAssetId:saved.assetId,expectedVersion:(await app.call('workspace.inspect')).version})
 assert.equal((await call('export.asset',{assetId:saved.assetId,format:'png'})).data,current.data)
 assert.equal((await call('scene.stage.export',{assetId:saved.assetId})).terrainMode,'projected-graph')

})
test('actual SDK, CLI, REST and compact lean MCP preview agree on native graph scene',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-graph-scene-')),db=join(dir,'project.sqlite'),app=studio({database:db})
 let server,client
 t.after(async()=>{await client?.close();await server?.stop();await app.close();rmSync(dir,{recursive:true,force:true})})
 const recipe={version:1,elevation:{version:1,heights:['0000','0000','0000','0000'],rise:24,seed:81,ramps:[]},paths:[]}
 const {scene}=await setup(app,recipe)
 const expected=await run(app)('scene.stage.preview',{scene})
 const saved=await run(app)('scene.stage.save',{scene,expectedVersion:(await app.call('workspace.inspect')).version})
 const member={assetId:scene.props[0].assetId,anchor:[10,18]}
 await assert.rejects(run(app)('scene.prop_brush.preview',{assetId:saved.assetId,members:[member],points:[[30,60]],radius:3,requestedCount:1,minSpacing:1}),/Graph scenes.*manual decorative placement/)
 await assert.rejects(run(app)('scene.prop_variants.preview',{assetId:saved.assetId,families:[{id:'test',members:[member,{assetId:'unneeded',anchor:[10,18]}]}]}),/Graph scenes.*manual decorative placement/)
 const env={...process.env,SPRITEFORGE_DB:db}
 const cli=spawnSync(process.execPath,['cli.js','scene.stage.preview',JSON.stringify({scene})],{env,encoding:'utf8',timeout:30000,maxBuffer:10*1024*1024})
 assert.equal(cli.status,0,cli.stderr)
 const out=parse(cli.stdout)
 assert.deepEqual(out.result,expected)
 client=new Client({name:'graph-scene-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'scene.stage.preview',args:{scene}}})
 assert.ok(!mcp.isError);assert.deepEqual(mcp.structuredContent.result.graph,expected.graph)
 assert.equal(mcp.content.find(c=>c.type==='image').data,expected.data)
 server=await testServer(db)
 const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','connection':'close'},body:JSON.stringify({tool:'scene.stage.preview',args:{scene}})})
 const rest=await response.json();assert.ok(rest.ok,rest.error?.message);assert.deepEqual(rest.result,expected)
})

test('unchanged standalone world engine exports retain every previously verified native file byte',()=>{
 const expected=parse(readFileSync(new URL('../sample/terrain-scene-bridge-pro/legacy-runtime-hashes.json',import.meta.url)))
 const world=renderWorld(worldExample),hashes=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,digest(Buffer.from(v))]))
 assert.deepEqual({godot:hashes(worldEngineFiles(world,'godot')),phaser:hashes(worldEngineFiles(world,'phaser')),tiled:hashes(worldEngineFiles(world,'tiled')),motion:hashes(worldMotionGodotFiles(worldExample))},expected)
})
