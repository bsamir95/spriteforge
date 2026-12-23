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

async function setup(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app)
 const create=async(name,points,ink,w,h,anchor,collision)=>{
  const a=(await call('asset.create',{name,width:w,height:h})).asset
  await call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'polygon',filled:true,points,color:ink})
  return {assetId:a.id,anchor,...(collision?{collision}:{})}
 }
 const trees=[] // native authored, separate silhouettes/canvases
 trees.push(await create('Alder broad crown',[[2,25],[3,9],[12,2],[26,4],[30,17],[20,25],[18,34],[14,34],[13,25]],'#58804d',32,36,[16,34],{width:10,height:8}))
 trees.push(await create('Alder tall crown',[[4,23],[5,7],[16,2],[24,8],[23,26],[16,30],[15,42],[12,42],[10,27]],'#79a15a',28,44,[13,42],{width:12,height:8}))
 trees.push(await create('Alder crooked crown',[[3,18],[12,3],[29,7],[30,20],[16,27],[12,34],[9,34],[10,23]],'#3e6548',34,36,[10,34],{width:8,height:8}))
 const stones=[]
 stones.push(await create('Rock flat',[[2,16],[5,7],[20,4],[27,10],[25,18],[10,20]],'#8a8580',30,24,[14,20],{width:20,height:8}))
 stones.push(await create('Rock high',[[2,19],[8,3],[18,3],[25,15],[18,25],[6,23]],'#6b6870',28,28,[13,25],{width:22,height:10}))
 const props=[]
 for(let i=0;i<8;i++)props.push({...trees[0],x:100+i*55,y:120+(i%2)*12})
 for(let i=0;i<6;i++)props.push({...stones[0],x:120+i*62,y:270+(i%2)*12})
 props.push(scene.props[2])
 const draft={...scene,props}
 const families=[{id:'alder',members:trees},{id:'rocks',members:stones}]
 return {app,call,draft,families}
}
test('two explicit native families: deterministic alternative seed, fixed placement, exact anchors/collisions and versioned save/undo',async t=>{
 const {app,call,draft,families}=await setup(t)
 const original=await call('scene.stage.preview',{scene:draft})
 const saved=await call('scene.stage.save',{scene:draft,name:'Original'})
 const before=await app.call('workspace.inspect')
 const args={assetId:saved.assetId,families,seed:42,maxNeighborDistance:95}
 const r=await app.call('scene.prop_variants.preview',args),result=r.result
 assert.equal(r.version,before.version)
 assert.ok(result.beforeSameNeighborPairs>0)
 assert.equal(result.afterSameNeighborPairs,0)
 assert.ok(result.changes.length>5)
 assert.deepEqual((await app.call('scene.prop_variants.preview',args)).result,result)
 const alternate=(await app.call('scene.prop_variants.preview',{...args,seed:43})).result
 assert.notEqual(alternate.data,result.data)
 assert.deepEqual(await call('scene.stage.preview',{scene:result.scene}),{scene:result.scene,width:result.width,height:result.height,tileSize:32,data:result.data,mimeType:'image/png',fileName:'scene-preview.png'})
 for(let i=0;i<draft.props.length;i++){
  const a=draft.props[i],b=result.scene.props[i]
  assert.equal(a.x,b.x);assert.equal(a.y,b.y)
  const member=families.flatMap(f=>f.members).find(m=>m.assetId===b.assetId)
  if(member){assert.deepEqual(b.anchor,member.anchor);assert.deepEqual(b.collision,member.collision)}
  else assert.deepEqual(b,a)
 }
 assert.deepEqual(await call('scene.stage.preview',{assetId:saved.assetId}),original)
 const committed=await app.call('scene.stage.save',{name:'Diversified',scene:result.scene,replaceAssetId:saved.assetId,expectedVersion:r.version})
 assert.equal(committed.version,r.version+1)
 assert.equal((await call('scene.stage.preview',{assetId:saved.assetId})).data,result.data)
 await assert.rejects(app.call('scene.stage.save',{scene:result.scene,replaceAssetId:saved.assetId,expectedVersion:r.version}),/changed this project/i)
 await call('history.undo')
 assert.deepEqual(await call('scene.stage.preview',{assetId:saved.assetId}),original)
 if(process.env.SF_VARIANT_PROOF){
   writeFileSync(process.env.SF_VARIANT_PROOF+'-before.png',Buffer.from(original.data,'base64'))
   writeFileSync(process.env.SF_VARIANT_PROOF+'-after.png',Buffer.from(result.data,'base64'))
 }
 console.log(JSON.stringify({before:result.beforeSameNeighborPairs,after:result.afterSameNeighborPairs,changed:result.changes.length}))
})
test('strict declarations, candidate-specific collision ineligibility and no mutation on bad original',async t=>{
 const {app,call,draft,families}=await setup(t)
 // Edge position where smaller original fits, taller wider alternative does not.
 const scene={...draft,props:[{...families[0].members[0],x:5,y:130},{...families[0].members[0],x:40,y:130}]}
 const start=(await app.call('workspace.inspect')).version
 const r=(await app.call('scene.prop_variants.preview',{scene,families:[families[0]],seed:5,maxNeighborDistance:100})).result
 assert.ok(r.ineligiblePlacements>0)
 assert.equal(r.afterSameNeighborPairs,0)
 for(const bad of [
  {scene:{...scene,props:[{...scene.props[0],anchor:[1,1]}]},families:[families[0]]},
  {scene:{...scene,props:[{...scene.props[0],x:0}]},families:[families[0]]},
  {scene,families:[{...families[0],members:[families[0].members[0],{...families[0].members[1],anchor:[256,256]}]}]},
  {scene,families:[families[0],{id:'duplicate',members:families[0].members}]}
 ]){
  await assert.rejects(app.call('scene.prop_variants.preview',bad))
  assert.equal((await app.call('workspace.inspect')).version,start)
 }
})

test('SDK, CLI, editor REST and compact lean MCP share exact read-only variant plan',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-scene-variants-')),database=join(dir,'db.sqlite')
 const {app,draft,families}=await setup(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const before=(await app.call('workspace.inspect')).version, args={scene:draft,families,seed:42,maxNeighborDistance:95}
 const sdk=await app.call('scene.prop_variants.preview',args)
 const env={...process.env,SPRITEFORGE_DB:database}
 const cli=spawnSync(process.execPath,['cli.js','scene.prop_variants.preview',JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:32_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout)
 const c=new Client({name:'variant-qa',version:'1'}),server=await testServer(database)
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'scene.prop_variants.preview',args})})
  assert.equal(rest.status,200)
  const mcp=await c.callTool({name:'system.invoke',arguments:{tool:'scene.prop_variants.preview',args}})
  assert.ok(!mcp.isError,JSON.stringify(mcp.structuredContent))
  for(const response of [JSON.parse(cli.stdout),await rest.json()]){
    assert.equal(response.version,before);assert.deepEqual(response.result,sdk.result)
  }
  const {data,...metadata}=sdk.result
  assert.equal(mcp.structuredContent.version,before);assert.deepEqual(mcp.structuredContent.result,metadata)
  const images=mcp.content.filter(v=>v.type==='image');assert.equal(images.length,1);assert.equal(images[0].data,data)
  assert.ok(!mcp.content.filter(v=>v.type==='text').some(v=>v.text.includes('iVBORw0KGgo')))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }finally{await c.close();await server.stop()}
})
