import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,png,set} from '../core/raster.js'
import {linkedScenesToRefresh} from '../core/scene-stage.js'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
const grid=['11111','11111','11111','11111']
const simple={spawn:[0,0],props:[],blocked:[]}
const packed=result=>unzipSync(Buffer.from(result.data,'base64'))
const pngData=async(call,id)=>(await call('export.asset',{assetId:id,format:'png'})).data
const stage=async(call,id)=>(await call('scene.stage.preview',{assetId:id})).data
const inspect=async(call,id)=>(await call('asset.inspect',{assetId:id})).asset
const setup=async call=>{
 const {assetId:mapId,atlasId}=await call('tileset.save',{grid,seed:81})
 const scene={...simple,mapId}
 const {assetId:id}=await call('scene.stage.save',{scene})
 return {mapId,atlasId,scene,id}
}

test('linked paint and fill materialize all dependent scenes; preserve unrelated assets, metadata, history, portable and native exports',async t=>{
 const app=studio({database:':memory:'}),full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result;t.after(()=>app.close())
 const {mapId,atlasId,scene,id}=await setup(call)
 const r=bitmap(4,4);for(let y=0;y<4;y++)for(let x=0;x<4;x++)set(r,x,y,[64,90,50,255])
 const {assetId:propId}=await call('image.import',{png:png(r).toString('base64'),name:'Native prop'})
 const other={...scene,spawn:[1,0],blocked:[[4,3]],props:[{assetId:propId,x:80,y:64,anchor:[2,4],collision:{width:4,height:4}}]}
 const {assetId:id2}=await call('scene.stage.save',{scene:other})
 const unrelated=await setup(call)
 const capture=async(ids=[id,id2])=>Promise.all(ids.map(async i=>({image:await pngData(call,i),live:await stage(call,i),meta:await inspect(call,i)})))
 const before=await capture(),outside=await capture([unrelated.id]),atlasBefore=await pngData(call,atlasId),propBefore=await pngData(call,propId)
 for(const a of before)assert.equal(a.image,a.live)
 const initial=await full('workspace.inspect')
 const paint={assetId:mapId,points:[[2,1],[3,1]],terrain:0,expectedVersion:initial.version}
 await full('tilemap.paint',paint)
 assert.equal((await full('workspace.inspect')).version,initial.version+1)
 const after=await capture();for(let i=0;i<2;i++){
  assert.equal(after[i].image,after[i].live);assert.notEqual(after[i].image,before[i].image)
  assert.deepEqual(after[i].meta.sceneStage,before[i].meta.sceneStage)
  assert.deepEqual(after[i].meta.references,before[i].meta.references)
  assert.equal(after[i].meta.version,before[i].meta.version+1)
 }
 assert.deepEqual(await capture([unrelated.id]),outside)
 assert.equal(await pngData(call,atlasId),atlasBefore);assert.equal(await pngData(call,propId),propBefore)
 const changedGrid=['11111','11001','11111','11111']
 const terrain=await call('tileset.preview',{assetId:mapId});assert.deepEqual(terrain.map.grid,changedGrid)
 for(const target of ['godot','phaser']){
  const f=packed(await call('scene.stage.export',{assetId:id2,target})),prefix=target==='phaser'?'assets/':'',meta=JSON.parse(Buffer.from(f[prefix+'scene.json']))
  assert.deepEqual(meta.spawn,other.spawn);assert.deepEqual(meta.blocked,other.blocked)
  assert.deepEqual(JSON.parse(Buffer.from(f[prefix+'map.json'])).grid,changedGrid)
  if(target==='godot')assert.deepEqual(Buffer.from(f['preview.png']),Buffer.from(after[1].image,'base64'))
 }
 const edited=await full('workspace.inspect')
 await assert.rejects(full('tilemap.paint',paint),/version|changed|conflict/i)
 assert.equal((await full('workspace.inspect')).version,edited.version)
 await call('history.undo');assert.deepEqual((await capture()).map(a=>a.image),before.map(a=>a.image));assert.deepEqual((await call('tileset.preview',{assetId:mapId})).map.grid,grid)
 await call('history.redo');assert.deepEqual((await capture()).map(a=>a.image),after.map(a=>a.image))
 const fillVersion=(await full('workspace.inspect')).version
 await full('tilemap.paint',{assetId:mapId,points:[[2,1]],terrain:1,mode:'fill',expectedVersion:fillVersion})
 const filled=await capture();assert.deepEqual(filled.map(a=>a.image),before.map(a=>a.image));assert.deepEqual(filled.map(a=>a.live),before.map(a=>a.live))
 const archive=await call('project.export_file',{assetIds:[id,id2]});const {id:projectId}=await call('project.import_file',{data:archive.data})
 for(const [i,assetId] of [id,id2].entries()){
  const saved=(await full('render.preview',{assetId,projectId})).result,live=(await full('scene.stage.preview',{assetId,projectId})).result
  assert.equal(saved.data,filled[i].image);assert.equal(live.data,saved.data)
 }
})

test('approved or modified relocked dependent cache rejects whole paint; no-op and unrelated map retain prior behavior',async t=>{
 const app=studio({database:':memory:'}),full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result;t.after(()=>app.close())
 const {mapId,scene,id}=await setup(call),{assetId:id2}=await call('scene.stage.save',{scene})
 const snapshot=async()=>({version:(await full('workspace.inspect')).version,grid:(await call('tileset.preview',{assetId:mapId})).map.grid,first:await pngData(call,id),second:await pngData(call,id2)})
 const paint={assetId:mapId,points:[[2,1]],terrain:0}
 await call('asset.approve',{assetId:id2,approved:true,confirm:true})
 const locked=await snapshot();await assert.rejects(full('tilemap.paint',paint),/approved/i);assert.deepEqual(await snapshot(),locked)
 // A no-op must not bump or overwrite an otherwise read-only dependent.
 await call('tilemap.paint',{...paint,terrain:1});assert.deepEqual((await snapshot()).grid,grid);assert.equal(await pngData(call,id2),locked.second)
 await call('asset.approve',{assetId:id2,approved:false,confirm:true})
 const layerId=(await inspect(call,id2)).layers[0].id
 await call('layer.update',{assetId:id2,layerId,patch:{locked:false}})
 const unlocked=await snapshot();await assert.rejects(full('tilemap.paint',paint),/custom edits/i);assert.deepEqual(await snapshot(),unlocked)
 await call('draw.stroke',{assetId:id2,layerId,points:[[0,0]],color:'#ff00ff'})
 await call('layer.update',{assetId:id2,layerId,patch:{locked:true}})
 const altered=await snapshot();assert.notEqual(altered.second,altered.first)
 await assert.rejects(full('tilemap.paint',paint),/stale or customized/);assert.deepEqual(await snapshot(),altered)
 const isolated=await call('tileset.save',{grid,seed:81});await call('tilemap.paint',{assetId:isolated.assetId,points:[[2,1]],terrain:0})
 const actual=await call('tileset.preview',{assetId:isolated.assetId}),expected=await call('tileset.preview',{assetId:isolated.assetId,grid:['11111','11011','11111','11111']})
 assert.equal(actual.data,expected.data)
})

test('scene refresh limit rejects 49 real dependent scenes atomically; same helper enforces 16MP total',async t=>{
 const app=studio({database:':memory:'}),full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result;t.after(()=>app.close())
 const {assetId:mapId}=await call('tileset.save',{grid:['11','11'],seed:81}),scene={...simple,mapId}
 const ids=[];for(let i=0;i<49;i++)ids.push((await call('scene.stage.save',{scene})).assetId)
 const v=(await full('workspace.inspect')).version,before=await pngData(call,ids[0])
 await assert.rejects(full('tilemap.paint',{assetId:mapId,points:[[1,0]],terrain:0}),/refresh budget/)
 assert.equal((await full('workspace.inspect')).version,v);assert.deepEqual((await call('tileset.preview',{assetId:mapId})).map.grid,['11','11']);assert.equal(await pngData(call,ids[0]),before);assert.equal(await stage(call,ids[48]),before)
 const fake={p:{assets:Object.fromEntries(Array.from({length:17},(_,i)=>[i,{sceneStage:{mapId},width:1024,height:1024}]))}}
 assert.throws(()=>linkedScenesToRefresh(fake,new Set([mapId])),/refresh budget/)
})

test('real compact lean MCP paint yields identical SDK cached and live PNGs',async t=>{
 const app=studio({database:':memory:'}),mcp=new Client({name:'linked-scene-paint',version:'1.0.0'});t.after(async()=>{await mcp.close();await app.close()})
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 const sdk=async(tool,args)=>(await app.call(tool,args)).result,remote=async(tool,args)=>{
  const r=await mcp.callTool({name:'system.invoke',arguments:{tool,args}});assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
  const result=r.structuredContent.result,image=r.content.find(x=>x.type==='image')?.data
  return image&&!result.data?{...result,data:image}:result
 }
 const a=await setup(sdk),b=await setup(remote)
 for(const [run,x] of [[sdk,a],[remote,b]])await run('tilemap.paint',{assetId:x.mapId,points:[[2,1]],terrain:0})
 const expected=await stage(sdk,a.id),actual=await stage(remote,b.id)
 assert.equal(await pngData(sdk,a.id),expected);assert.equal((await remote('render.preview',{assetId:b.id})).data,expected);assert.equal(actual,expected)
})

test('existing native field contract stays valid; post-render terrain rejection rolls back even another refreshed scene',async()=>{
 const {makeFieldScene}=await import('../sample/character-scene-field-pro/fixture.mjs')
 const f=makeFieldScene();try{
  const ordinary=f.go('scene.stage.save',{scene:f.base}).assetId,field=f.go('scene.stage.save',{scene:f.field}).assetId
  const snapshot=()=>({version:f.go('workspace.inspect').version,grid:f.get(f.field.mapId).grid,images:[ordinary,field].map(assetId=>f.go('render.preview',{assetId}).data),live:[ordinary,field].map(assetId=>f.go('scene.stage.preview',{assetId}).data)})
  const before=snapshot(),bad=f.raw('tilemap.paint',{assetId:f.field.mapId,points:[f.cell],terrain:0})
  assert.ok(!bad.ok);assert.match(bad.error.message,/full interior soil/);assert.deepEqual(snapshot(),before)
 }finally{f.close()}
})

test('CLI and REST mutations on persistent scene materialize identical SDK PNGs with one version step',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs'),{join}=await import('node:path'),{tmpdir}=await import('node:os'),{spawnSync}=await import('node:child_process'),{testServer}=await import('../scripts/test-server.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-scene-paint-')),database=join(dir,'db.sqlite'),app=studio({database}),server=await testServer(database)
 try{
  const full=(...a)=>app.call(...a),call=async(...a)=>(await full(...a)).result,base=await setup(call)
  const v=(await full('workspace.inspect')).version,env={...process.env,SPRITEFORGE_DB:database},args={assetId:base.mapId,points:[[2,1]],terrain:0,expectedVersion:v}
  const cli=spawnSync(process.execPath,['cli.js','tilemap.paint',JSON.stringify(args)],{env,encoding:'utf8',timeout:10000,maxBuffer:4_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(JSON.parse(cli.stdout).version,v+1)
  const after=await stage(call,base.id);assert.equal(await pngData(call,base.id),after)
  await call('history.undo');const expectedVersion=(await full('workspace.inspect')).version
  const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor',connection:'close'},body:JSON.stringify({tool:'tilemap.paint',args:{...args,expectedVersion}})})
  assert.equal(response.status,200);assert.equal((await response.json()).version,expectedVersion+1)
  assert.equal(await pngData(call,base.id),after);assert.equal(await stage(call,base.id),after)
 }finally{app.close();await server.stop();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})
