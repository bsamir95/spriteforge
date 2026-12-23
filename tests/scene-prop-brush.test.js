import assert from 'node:assert/strict'
import test from 'node:test'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
const d2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
function boxes(p){
 const f=p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])
 return f.map(({dx,dy,width,height})=>({l:p.x+dx-width/2,r:p.x+dx+width/2,t:p.y+dy-height/2,b:p.y+dy+height/2}))
}
const overlap=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t
async function setup(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app)
 const members=[]
 for(const [i,ink,foot] of [[0,'#58804d',{width:26,height:10}],[1,'#79a15a',{width:22,height:12}],[2,'#3e6548',null]]){
  const a=(await call('asset.create',{name:'Native brush shrub '+i,width:32,height:32})).asset
  await call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'polygon',filled:true,
    points:[[2,18],[4,8],[12,3],[26,5+i],[29,17],[22,26],[9,27]],color:ink})
  members.push({assetId:a.id,anchor:[16,27],...(foot?{collisionFootprints:[{...foot,dx:0,dy:-2}]}:{})})
 }
 return {app,call,scene,members}
}
test('polyline brush is deterministic, respects exact cells/spacing, colliders and fixed prior scene; save only after review',async t=>{
 const {app,call,scene,members}=await setup(t)
 const saved=await call('scene.stage.save',{scene,name:'Before brush'})
 const before=await app.call('workspace.inspect'),initial=await call('scene.stage.preview',{assetId:saved.assetId})
 // Path occupies rows 5 and 6 and one lower spur. Explicitly prevent
 // ground contacts and collision crossing those cells; canopy can overhang.
 const args={assetId:saved.assetId,members,points:[[38,120],[240,200],[510,120]],
   radius:80,requestedCount:16,minSpacing:38,seed:42,allowedTerrain:['0']}
 const res=await app.call('scene.prop_brush.preview',args),r=res.result
 assert.equal(res.version,before.version);assert.equal(r.placed,16);assert.equal(r.unplaced,0)
 assert.equal(r.scene.props.length,scene.props.length+16)
 assert.deepEqual(r.scene.props.slice(0,scene.props.length),scene.props)
 assert.equal(r.scene.mapId,scene.mapId);assert.deepEqual(r.scene.spawn,scene.spawn);assert.deepEqual(r.scene.blocked,scene.blocked)
 assert.deepEqual((await app.call('scene.prop_brush.preview',args)).result,r)
 assert.notEqual((await app.call('scene.prop_brush.preview',{...args,seed:43})).result.data,r.data)
 const grid=(await call('asset.inspect',{assetId:scene.mapId})).asset.grid
 for(let i=scene.props.length;i<r.scene.props.length;i++){
  const p=r.scene.props[i],mem=members.find(m=>m.assetId===p.assetId);assert.deepEqual(p.anchor,mem.anchor)
  const checkCell=(x,y)=>{assert.equal(grid[y][x],'0');assert.ok(!scene.blocked.some(c=>c[0]===x&&c[1]===y));assert.notDeepEqual([x,y],scene.spawn)}
  checkCell(Math.floor(p.x/32),Math.floor(p.y/32))
  assert.ok(p.x-p.anchor[0]+2>=0&&p.y-p.anchor[1]+3>=0&&p.x-p.anchor[0]+30<=r.width&&p.y-p.anchor[1]+28<=r.height)
  for(const b of boxes(p)){
   for(let y=Math.floor(b.t/32);y<Math.ceil(b.b/32);y++)for(let x=Math.floor(b.l/32);x<Math.ceil(b.r/32);x++)checkCell(x,y)
   assert.ok(!r.scene.props.slice(0,i).flatMap(boxes).some(a=>overlap(a,b)))
  }
  assert.ok(r.scene.props.slice(0,i).every(q=>d2(p,q)>=args.minSpacing**2))
 }
 const second=await app.call('scene.prop_brush.preview',{scene:r.scene,members,points:[[100,310],[500,310]],radius:35,requestedCount:4,minSpacing:32,allowedTerrain:['0'],seed:7})
 assert.equal(second.result.placed,4);assert.deepEqual(second.result.scene.props.slice(0,r.scene.props.length),r.scene.props)
 assert.deepEqual(await call('scene.stage.preview',{assetId:saved.assetId}),initial)
 const update=await app.call('scene.stage.save',{scene:r.scene,replaceAssetId:saved.assetId,expectedVersion:res.version})
 assert.equal(update.version,res.version+1);assert.equal((await call('scene.stage.preview',{assetId:saved.assetId})).data,r.data)
 await assert.rejects(app.call('scene.stage.save',{scene:r.scene,replaceAssetId:saved.assetId,expectedVersion:res.version}),/changed this project/)
 await call('history.undo');assert.deepEqual(await call('scene.stage.preview',{assetId:saved.assetId}),initial)
 if(process.env.SF_BRUSH_PROOF){writeFileSync(process.env.SF_BRUSH_PROOF+'-before.png',Buffer.from(initial.data,'base64'));writeFileSync(process.env.SF_BRUSH_PROOF+'-after.png',Buffer.from(r.data,'base64'))}
 console.log(JSON.stringify({placed:r.placed,attempts:r.attempts,rejected:r.rejected,memberRejected:r.memberRejected,usage:r.usage}))
})
test('brush rejects invalid contracts; reports partial capacity and blocked/terrain/spawn exhaustion',async t=>{
 const {app,scene,members}=await setup(t)
 const base={scene,members,points:[[48,176]],radius:1,requestedCount:8,minSpacing:20,seed:2}
 const version=(await app.call('workspace.inspect')).version
 const noSpawn=(await app.call('scene.prop_brush.preview',base)).result
 assert.equal(noSpawn.placed,0);assert.ok(noSpawn.rejected.spawnCell>0);assert.equal(noSpawn.unplaced,8)
 const noPath=(await app.call('scene.prop_brush.preview',{...base,points:[[320,176]],allowedTerrain:['0']})).result
 assert.equal(noPath.placed,0);assert.ok(noPath.rejected.terrainCell>0)
 const noBlock=(await app.call('scene.prop_brush.preview',{...base,points:[[496,144]]})).result
 assert.equal(noBlock.placed,0);assert.ok(noBlock.rejected.blockedCell>0)
 const many={...scene,props:Array.from({length:31},(_,i)=>({...members[2],x:20+i*19,y:90}))}
 const full=(await app.call('scene.prop_brush.preview',{...base,scene:many,points:[[300,300]],radius:20,requestedCount:8})).result
 assert.equal(full.placed,1);assert.equal(full.capacityLimited,7);assert.equal(full.scene.props.length,32)
 for(const patch of [{members:[members[0],members[0]]},{points:[[640,4]]},{members:[{...members[0],anchor:[256,256]}]},{allowedCells:[[31,31]]}]){
  await assert.rejects(app.call('scene.prop_brush.preview',{...base,...patch}))
  assert.equal((await app.call('workspace.inspect')).version,version)
 }
})
test('SDK, CLI, editor REST and compact lean MCP have exact read-only brush parity',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-prop-brush-')),database=join(dir,'db.sqlite')
 const {app,scene,members}=await setup(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const args={scene,members,points:[[90,100],[350,100]],radius:40,requestedCount:6,minSpacing:32,seed:42,allowedTerrain:['0']}
 const version=(await app.call('workspace.inspect')).version,sdk=await app.call('scene.prop_brush.preview',args)
 const env={...process.env,SPRITEFORGE_DB:database}
 const cli=spawnSync(process.execPath,['cli.js','scene.prop_brush.preview',JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:32_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout)
 const c=new Client({name:'brush-qa',version:'1'}),server=await testServer(database)
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'scene.prop_brush.preview',args})})
  assert.equal(rest.status,200)
  const mcp=await c.callTool({name:'system.invoke',arguments:{tool:'scene.prop_brush.preview',args}})
  assert.ok(!mcp.isError)
  for(const result of [JSON.parse(cli.stdout),await rest.json()]){assert.equal(result.version,version);assert.deepEqual(result.result,sdk.result)}
  const {data,...metadata}=sdk.result
  assert.equal(mcp.structuredContent.version,version);assert.deepEqual(mcp.structuredContent.result,metadata)
  const images=mcp.content.filter(v=>v.type==='image');assert.equal(images.length,1);assert.equal(images[0].data,data)
  assert.ok(!mcp.content.filter(v=>v.type==='text').some(v=>v.text.includes('iVBORw0KGgo')))
  assert.equal((await app.call('workspace.inspect')).version,version)
 }finally{await c.close();await server.stop()}
})
