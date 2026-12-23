import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'

const prefix='scene.prop_brush_preset.'
const settings={radius:56,requestedCount:8,minSpacing:19,seed:172,maxNeighborDistance:88,allowedTerrain:['0']}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const gridA=Array.from({length:9},(_,y)=>Array.from({length:11},(_,x)=>x===5?'1':'0').join(''))
 const gridB=Array.from({length:7},(_,y)=>Array.from({length:8},(_,x)=>y===3?'1':'0').join(''))
 const mapId=run('tileset.save',{name:'First map',materialPair:'grass-stone',seed:52,grid:gridA}).result.assetId
 const mapB=run('tileset.save',{name:'Other map',materialPair:'grass-stone',seed:65,grid:gridB}).result.assetId
 const make=(name,w,h,ink,anchor,meta={})=>{
  const a=run('asset.create',{name,width:w,height:h}).result.asset
  run('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'polygon',filled:true,color:ink,points:[[3,h-5],[5,5],[w-8,2],[w-4,h-6]]})
  run('asset.update',{assetId:a.id,patch:{pivot:[anchor[0]/w,anchor[1]/h],anchor:[anchor[0]/w,anchor[1]/h],collision:{x:4,y:h-10,width:10,height:6}}})
  return {assetId:a.id,anchor,...meta,layerId:a.layers[0].id}
 }
 const a=make('Native cedar A',28,36,'#58804d',[14,32],{collision:{width:10,height:8}})
 const b=make('Different native cedar B',36,40,'#79a15a',[16,36],{collisionFootprints:[{dx:-3,dy:0,width:7,height:8},{dx:4,dy:1,width:4,height:6}]})
 const members=[a,b].map(({layerId,...m})=>m)
 const manual={...members[0],x:62,y:120}
 const scene={mapId,spawn:[1,1],blocked:[[3,4],[7,4]],props:[manual]}
 const other={mapId:mapB,spawn:[0,0],blocked:[[4,2]],props:[]}
 const version=()=>run('workspace.inspect').version
 const presets=()=>run(prefix+'list').result.presets
 const save=(patch={})=>run(prefix+'save',{name:'Cedar edge cluster',members,settings,expectedVersion:version(),...patch})
 const inspect=id=>run('asset.inspect',{assetId:id}).result.asset
 return {e,run,scene,other,a,b,members,settings,save,presets,version,inspect}
}
function ready(f){
 const before=f.version(),r=f.save(),all=f.presets()
 assert.equal(r.version,before+1)
 const p=all.find(p=>p.name==='Cedar edge cluster')
 assert.ok(p);assert.equal(p.status,'ready');assert.deepEqual(p.issues,[])
 assert.deepEqual(p.members,f.members);assert.deepEqual(p.settings,settings)
 return p
}
test('named preset create/update/delete and Undo are atomic; invalid anchor, collision, duplicates and settings reject without revision',t=>{
 const f=fixture(t),{e,run,members,save,presets,version}=f
 assert.deepEqual(presets(),[])
 const before=version()
 const bad=[
  {members:[{...members[0],anchor:[256,255]}]},
  {members:[{...members[0],collisionFootprints:[{dx:0,dy:0,width:4,height:6}]}]},
  {members:[members[0],members[0]]},
  {members:[{...members[0],assetId:'missing-asset'}]},
  {settings:{...settings,radius:0}},
  {settings:{...settings,allowedTerrain:['0','0']}}
 ]
 for(const patch of bad){
  assert.equal(e.call(prefix+'save',{name:'Broken',members,settings,expectedVersion:before,...patch}).ok,false)
  assert.equal(version(),before);assert.deepEqual(presets(),[])
 }
 const p=ready(f),v=version()
 assert.deepEqual(run(prefix+'get',{presetId:p.id}).result.preset,p)
 assert.equal(e.call(prefix+'save',{name:'  CEDAR EDGE CLUSTER  ',members,settings,expectedVersion:v}).ok,false)
 assert.equal(e.call(prefix+'save',{name:'Unknown update',presetId:'nonexistent',members,settings,expectedVersion:v}).ok,false)
 assert.equal(version(),v)
 assert.equal(e.call(prefix+'save',{name:'Obsolete',presetId:p.id,members,settings,expectedVersion:v-1}).error.code,'CONFLICT')
 assert.equal(version(),v)
 const edited=save({presetId:p.id,name:'Cedar sparse',settings:{...settings,minSpacing:33}})
 assert.equal(edited.version,v+1);assert.equal(presets().length,1);assert.equal(presets()[0].id,p.id);assert.equal(presets()[0].settings.minSpacing,33)
 run('history.undo');assert.deepEqual(presets(),[p])
 const deleteVersion=version(),deleted=run(prefix+'delete',{presetId:p.id,expectedVersion:deleteVersion})
 assert.equal(deleted.version,deleteVersion+1);assert.deepEqual(presets(),[])
 run('history.undo');assert.deepEqual(presets(),[p])
})
test('selection-only and name edits do not stale, pixel or native metadata edits stale; repin explicit; missing/replaced member cannot replay silently',t=>{
 const f=fixture(t),{e,run,scene,a,b,members,settings,save,presets,version}=f,p=ready(f)
 const req={presetId:p.id,scene,points:[[75,75],[175,245]]}
 const baseline=run(prefix+'preview',req).result
 run('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:8,y:8,width:2,height:2})
 assert.equal(presets()[0].status,'ready')
 assert.deepEqual(run(prefix+'preview',req).result,baseline)
 run('selection.create_mask',{assetId:a.assetId,mode:'clear'})
 run('asset.update',{assetId:a.assetId,patch:{name:'Cedar descriptive rename'}})
 assert.equal(presets()[0].status,'ready')
 run('draw.stroke',{assetId:a.assetId,layerId:a.layerId,kind:'pencil',points:[[9,9]],color:'#342a32'})
 assert.equal(presets()[0].status,'stale')
 let v=version();assert.equal(e.call(prefix+'preview',req).ok,false);assert.equal(version(),v)
 // Portable project imports keep the original stale fingerprint; explicitly
 // refreshing the imported project does not refresh the original project.
 const staleFile=run('project.export_file').result.data,staleProject=run('project.import_file',{data:staleFile}).result.id
 assert.equal(run(prefix+'list',{projectId:staleProject}).result.presets[0].status,'stale')
 assert.equal(e.call(prefix+'preview',{...req,projectId:staleProject}).ok,false)
 const importedVersion=run('workspace.inspect',{projectId:staleProject}).version
 run(prefix+'save',{projectId:staleProject,presetId:p.id,name:p.name,members,settings,expectedVersion:importedVersion})
 assert.equal(run(prefix+'list',{projectId:staleProject}).result.presets[0].status,'ready')
 assert.equal(presets()[0].status,'stale')
 save({presetId:p.id});assert.equal(presets()[0].status,'ready')
 assert.notEqual(run(prefix+'preview',req).result.data,baseline.data)
 run('history.undo');assert.equal(presets()[0].status,'stale')
 run('history.undo');assert.equal(presets()[0].status,'ready')
 run('asset.update',{assetId:b.assetId,patch:{pivot:[.5,.5]}})
 assert.equal(presets()[0].status,'stale');assert.equal(e.call(prefix+'preview',req).ok,false)
 run('history.undo');assert.equal(presets()[0].status,'ready')
 // Member B is not present in the original manual scene. Delete and reuse
 // its ID with a different new raster; readiness must not be inferred by ID.
 run('asset.delete',{assetId:b.assetId})
 assert.equal(presets()[0].status,'missing');assert.deepEqual(presets()[0].issues,[{assetId:b.assetId,reason:'missing'}])
 const missingFile=run('project.export_file').result.data,importedMissing=run('project.import_file',{data:missingFile}).result.id
 assert.equal(run(prefix+'list',{projectId:importedMissing}).result.presets[0].status,'missing')
 assert.equal(e.call(prefix+'preview',{...req,projectId:importedMissing}).ok,false)
 v=version();assert.equal(e.call(prefix+'preview',req).ok,false);assert.equal(version(),v)
 const replacement=run('asset.create',{id:b.assetId,name:'Unrelated replacement',width:36,height:40}).result.asset
 run('draw.stroke',{assetId:b.assetId,layerId:replacement.layers[0].id,kind:'rectangle',filled:true,color:'#8a8580',points:[[8,8],[17,18]]})
 assert.notEqual(presets()[0].status,'ready');assert.equal(e.call(prefix+'preview',req).ok,false)
})
test('cross-scene replay matches direct native brush, remains read-only and survives a portable project round-trip; old projects work without preset field',t=>{
 const f=fixture(t),{run,scene,other,members,version}=f
 const legacy=run('project.export_file').result
 const old=run('project.import_file',{data:legacy.data}).result.id
 assert.deepEqual(run(prefix+'list',{projectId:old}).result.presets,[])
 const p=ready(f)
 const saved=run('scene.stage.save',{scene,name:'Saved manual scene'}).result.assetId
 const original=run('scene.stage.preview',{assetId:saved}).result
 const v=version()
 const savedPreview=run(prefix+'preview',{presetId:p.id,assetId:saved,points:[[70,60],[180,220]]})
 assert.equal(savedPreview.version,v)
 assert.deepEqual(run('scene.stage.preview',{assetId:saved}).result,original)
 for(const [map,points,allowedCells] of [[scene,[[70,60],[180,220]],[[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],[2,5],[3,5],[4,5]]],[other,[[80,70],[180,170]],undefined]]){
  const direct=run('scene.prop_brush.preview',{scene:map,members,...settings,points,...(allowedCells?{allowedCells}:{})}).result
  const replay=run(prefix+'preview',{presetId:p.id,scene:map,points,...(allowedCells?{allowedCells}:{})}).result
  assert.equal(replay.data,direct.data);assert.deepEqual(replay.scene,direct.scene)
  assert.deepEqual(replay.scene.props.slice(0,map.props.length),map.props)
  assert.equal(version(),v)
 }
 const packed=run('project.export_file').result,imported=run('project.import_file',{data:packed.data}).result.id
 const fromPortable=run(prefix+'list',{projectId:imported}).result.presets
 assert.deepEqual(fromPortable,[p])
 const req={presetId:p.id,scene:other,points:[[80,70],[180,170]]}
 assert.deepEqual(run(prefix+'preview',{...req,projectId:imported}).result,run(prefix+'preview',req).result)
})
test('portable preset records are bounded and strict; malformed identities, member pins and settings fail import atomically',t=>{
 const {e,run,presets,version,save,members}=fixture(t)
 const p=ready({version:()=>run('workspace.inspect').version,save,presets,members})
 const packed=run('project.export_file').result.data
 const master=JSON.parse(Buffer.from(packed,'base64').toString('utf8'))
 const row=master.project.propBrushPresets[0]
 assert.equal(row.id,p.id);assert.equal(row.pins.length,row.members.length)
 const variants=[
  rows=>rows.push(structuredClone(row)),
  rows=>rows.push({...structuredClone(row),id:'other-id',name:'CEDAR EDGE CLUSTER'}),
  rows=>rows[0].pins.reverse(),
  rows=>rows[0].pins[0].fingerprint='invalid',
  rows=>rows[0].members.push(structuredClone(rows[0].members[0])),
  rows=>rows[0].settings.allowedTerrain=['0','0'],
  rows=>rows[0].settings.radius=257,
  rows=>rows[0].unexpected='not allowed',
  rows=>{for(let i=0;i<32;i++)rows.push({...structuredClone(row),id:'more'+i,name:'More '+i})}
 ]
 const v=version(),count=run('workspace.inspect').result.projects.length
 for(const mutate of variants){
  const malformed=structuredClone(master);mutate(malformed.project.propBrushPresets)
  const r=e.call('project.import_file',{data:Buffer.from(JSON.stringify(malformed)).toString('base64')})
  assert.equal(r.ok,false,JSON.stringify(r.result))
  assert.equal(version(),v);assert.deepEqual(presets(),[p])
  assert.equal(run('workspace.inspect').result.projects.length,count)
 }
 // Actual save cap: 32 distinct valid names, then a 33rd save cannot mutate.
 for(let i=1;i<32;i++)save({name:'Preset '+i})
 const capVersion=version()
 assert.equal(presets().length,32)
 assert.equal(e.call(prefix+'save',{name:'Exceeds cap',members,settings,expectedVersion:capVersion}).ok,false)
 assert.equal(version(),capVersion);assert.equal(presets().length,32)
})
test('SDK CLI REST and compact MCP preserve exact replay image, no duplicate inline PNG or project writes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'prop-preset-qa-')),database=join(dir,'workspace.sqlite')
 const f=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const {run,other,version}=f,p=ready(f),v=version()
 const req={presetId:p.id,scene:other,points:[[60,70],[160,180]]},want=run(prefix+'preview',req).result
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'prop-preset-adversarial',version:'1'}),server=await testServer(database)
 try{
  assert.deepEqual((await sdk.call(prefix+'preview',req)).result,want)
  const cli=spawnSync(process.execPath,['cli.js',prefix+'preview',JSON.stringify(req)],{encoding:'utf8',env,maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,want)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:prefix+'preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,want)
  const m=await client.callTool({name:'system.invoke',arguments:{tool:prefix+'preview',args:req}})
  assert.ok(!m.isError,JSON.stringify(m.structuredContent));assert.equal(m.structuredContent.version,v)
  const images=m.content.filter(c=>c.type==='image');assert.deepEqual(images.map(c=>c.data),[want.data])
  assert.ok(!('data' in m.structuredContent.result))
  assert.deepEqual({...m.structuredContent.result,data:images[0].data},want)
  const list=await client.callTool({name:'system.invoke',arguments:{tool:prefix+'list',args:{}}})
  assert.deepEqual(list.structuredContent.result,run(prefix+'list').result)
  assert.equal(version(),v)
 }finally{await client.close();await server.stop();sdk.close()}
})

test('maximum 32 presets with shared eight 256px native images are bounded and read-only',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const members=[]
 // A deliberately expensive maximum-size raster rather than an empty
 // screenshot. Each of 32 named presets shares all eight native assets.
 for(let i=0;i<8;i++){
  const a=run('asset.create',{name:'Large native member '+i,width:256,height:256}).result.asset
  run('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'rectangle',filled:true,color:'#58804d',points:[[2,2],[253,253]]})
  members.push({assetId:a.id,anchor:[128,254]})
 }
 for(let i=0;i<32;i++)run(prefix+'save',{name:'Shared '+i,members,settings,expectedVersion:run('workspace.inspect').version})
 const version=run('workspace.inspect').version,start=performance.now(),all=run(prefix+'list'),elapsed=performance.now()-start
 assert.equal(all.version,version);assert.equal(all.result.total,32);assert.ok(all.result.presets.every(p=>p.status==='ready'&&p.members.length===8))
 assert.ok(elapsed<20000,'maximum list work is bounded: '+elapsed)
 assert.equal(run('workspace.inspect').version,version)
 console.log('maximum preset list ms',Math.round(elapsed),'members',32*8)
})
