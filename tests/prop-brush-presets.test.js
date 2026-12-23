import assert from 'node:assert/strict'
import test from 'node:test'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
const settings={radius:40,requestedCount:5,minSpacing:32,seed:42,maxNeighborDistance:96,allowedTerrain:['0']}
const prefix='scene.prop_brush_preset.'
async function fixture(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app)
 const members=[],layers=[]
 for(let i=0;i<3;i++){
  const a=(await call('asset.create',{name:'Native preset variant '+i,width:32,height:32})).asset
  const layerId=a.layers[0].id
  await call('draw.stroke',{assetId:a.id,layerId,kind:'polygon',filled:true,color:['#58804d','#79a15a','#3e6548'][i],points:[[2,18],[4,8],[12,3],[26,5+i],[29,17],[22,26],[9,27]]})
  members.push({assetId:a.id,anchor:[16,27],collision:{width:12+i*2,height:8}})
  layers.push(layerId)
 }
 return {app,call,scene,members,layers}
}
test('named project preset replays exact direct brush across different scenes and survives portable archive; no duplicate pixels',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-presets-')),database=join(dir,'db.sqlite')
 const {app,call,scene,members}=await fixture(t,database)
 const db=new DatabaseSync(database,{readOnly:true});t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})})
 const blobCount=()=>db.prepare('SELECT count(*) AS n FROM blobs').get().n
 const before=await app.call('workspace.inspect'),blobs=blobCount()
 const saved=await app.call(prefix+'save',{name:'Forest shrubs',members,settings,expectedVersion:before.version})
 const preset=saved.result.preset,presetId=preset.id
 assert.equal(saved.version,before.version+1);assert.equal(blobCount(),blobs);assert.equal(preset.status,'ready')
 assert.deepEqual((await call(prefix+'list')).presets,[preset]);assert.deepEqual((await call(prefix+'get',{presetId})).preset,preset)
 const mapId=(await call('tileset.save',{name:'Second map',materialPair:'grass-stone',seed:319,grid:Array(12).fill('00000000000000000000')})).assetId
 for(const draft of [scene,{...scene,mapId}]){
  const points=[[100,102],[450,110]]
  const r=await app.call(prefix+'preview',{presetId,scene:draft,points})
  const direct=await app.call('scene.prop_brush.preview',{scene:draft,points,members,...settings})
  assert.deepEqual(r.result,direct.result);assert.equal(r.version,direct.version);assert.equal(r.result.placed,5)
  assert.deepEqual(r.result.scene.props.slice(0,draft.props.length),draft.props)
 }
 const archive=await call('project.export_file')
 const imp=await app.call('project.import_file',{data:archive.data,name:'Reopened'})
 const projectId=imp.result.id
 assert.deepEqual((await app.call(prefix+'get',{projectId,presetId})).result.preset,preset)
 const points=[[100,102],[450,110]]
 const replay=await app.call(prefix+'preview',{projectId,presetId,scene,points})
 const original=await app.call(prefix+'preview',{projectId:'woodland',presetId,scene,points})
 assert.deepEqual(replay.result,original.result)
 const v=(await app.call('workspace.inspect',{projectId:'woodland'})).version
 const update=await app.call(prefix+'save',{projectId:'woodland',presetId,name:'Updated shrubs',members,settings:{...settings,seed:99},expectedVersion:v})
 assert.equal(update.version,v+1);assert.equal(update.result.preset.id,presetId)
 await app.call('history.undo',{projectId:'woodland'})
 assert.deepEqual((await app.call(prefix+'get',{projectId:'woodland',presetId})).result.preset,preset)
})
test('stale, invalid and missing sources fail closed; rename/selection do not stale; explicit repin and undo; malformed archive atomic',async t=>{
 const {app,call,scene,members,layers}=await fixture(t)
 const preset=(await call(prefix+'save',{name:'Test brush',members,settings})).preset,presetId=preset.id
 const points=[[90,100],[350,105]],read=()=>call(prefix+'get',{presetId})
 await call('asset.update',{assetId:members[0].assetId,patch:{name:'Renamed variant'}})
 await call('selection.create_mask',{assetId:members[0].assetId,mode:'rectangle',x:1,y:1,width:3,height:3})
 assert.equal((await read()).preset.status,'ready')
 await call('selection.create_mask',{assetId:members[0].assetId,mode:'clear'})
 await call('draw.stroke',{assetId:members[0].assetId,layerId:layers[0],kind:'pencil',points:[[15,14]],color:'#ffffff'})
 assert.equal((await read()).preset.status,'stale')
 const ver=(await app.call('workspace.inspect')).version
 await assert.rejects(app.call(prefix+'preview',{presetId,scene,points}),/stale/)
 assert.equal((await app.call('workspace.inspect')).version,ver)
 await call(prefix+'save',{presetId,name:preset.name,members,settings})
 assert.equal((await read()).preset.status,'ready')
 await call('history.undo');assert.equal((await read()).preset.status,'stale')
 await call('history.undo');assert.equal((await read()).preset.status,'ready')
 await call('asset.update',{assetId:members[0].assetId,patch:{pivot:[.5,.8]}})
 assert.equal((await read()).preset.status,'stale')
 await call('history.undo');assert.equal((await read()).preset.status,'ready')
 await call('asset.delete',{assetId:members[2].assetId})
 assert.equal((await read()).preset.status,'missing')
 await assert.rejects(app.call(prefix+'preview',{presetId,scene,points}),/missing/)
 const exported=await call('project.export_file'),archive=JSON.parse(Buffer.from(exported.data,'base64'))
 const imp=await app.call('project.import_file',{data:exported.data})
 assert.equal((await app.call(prefix+'get',{projectId:imp.result.id,presetId})).result.preset.status,'missing')
 archive.project.propBrushPresets[0].pins.reverse()
 await assert.rejects(app.call('project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')}),/pins do not match/)
 const origVersion=(await app.call('workspace.inspect',{projectId:'woodland'})).version
 await assert.rejects(app.call(prefix+'save',{projectId:'woodland',name:'Invalid',members:[members[0],members[0]],settings}),/Duplicate/)
 assert.equal((await app.call('workspace.inspect',{projectId:'woodland'})).version,origVersion)
 await app.call(prefix+'delete',{projectId:'woodland',presetId})
 assert.equal((await app.call(prefix+'list',{projectId:'woodland'})).result.total,0)
 await app.call('history.undo',{projectId:'woodland'})
 assert.equal((await app.call(prefix+'get',{projectId:'woodland',presetId})).result.preset.status,'missing')
})
test('list-local memo handles different contracts for same asset and never crosses revisions',async t=>{
 const {call,members,layers}=await fixture(t)
 const first=(await call(prefix+'save',{name:'Original contract',members,settings})).preset
 const alternate=members.map((m,i)=>i?m:{...m,anchor:[15,26],collision:{width:8,height:6}})
 const second=(await call(prefix+'save',{name:'Other contract',members:alternate,settings})).preset
 const list=async()=>{const {presets}=await call(prefix+'list')
  for(const p of presets)assert.deepEqual(p,(await call(prefix+'get',{presetId:p.id})).preset)
  return presets}
 assert.deepEqual(await list(),[first,second])
 await call('draw.stroke',{assetId:members[0].assetId,layerId:layers[0],kind:'pencil',points:[[15,14]],color:'#ffffff'})
 assert.ok((await list()).every(p=>p.status==='stale'))
 await call('history.undo');assert.deepEqual(await list(),[first,second])
 await call('asset.delete',{assetId:members[0].assetId});assert.ok((await list()).every(p=>p.status==='missing'))
 await call('history.undo');assert.deepEqual(await list(),[first,second])
})
test('SDK CLI REST compact lean MCP preset list and preview exact; text-first listing useful',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-preset-parity-')),database=join(dir,'db.sqlite')
 const {app,call,scene,members}=await fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const preset=(await call(prefix+'save',{name:'Foliage preset',members,settings})).preset
 for(let i=0;i<6;i++)await call(prefix+'save',{name:'Preset '+i,members,settings})
 const env={...process.env,SPRITEFORGE_DB:database},c=new Client({name:'preset-qa',version:'1'}),server=await testServer(database)
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  for(const [tool,args] of [[prefix+'list',{}],[prefix+'preview',{presetId:preset.id,scene,points:[[90,100],[350,100]]}]]){
   const sdk=await app.call(tool,args),cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:32_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout)
   const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})})
   assert.equal(rest.status,200)
   const mcp=await c.callTool({name:'system.invoke',arguments:{tool,args}});assert.ok(!mcp.isError)
   for(const r of [JSON.parse(cli.stdout),await rest.json()]){assert.equal(r.version,sdk.version);assert.deepEqual(r.result,sdk.result)}
   const {data,...metadata}=sdk.result
   assert.deepEqual(mcp.structuredContent.result,metadata)
   if(data){const img=mcp.content.filter(v=>v.type==='image');assert.equal(img.length,1);assert.equal(img[0].data,data)}
   else{const text=mcp.content.filter(v=>v.type==='text').map(v=>v.text).join('');assert.ok(text.includes('Foliage preset')&&text.includes('ready')&&text.includes('memberCount'))}
  }
 }finally{await c.close();await server.stop()}
})
