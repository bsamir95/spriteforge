import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {decode,get} from '../core/raster.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
const colors=['#342a32','#694936','#58804d','#79a15a','#8a8580']
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 run('style.update',{patch:{palette:colors,locked:true}})
 const create=(name,role)=>{
  const a=run('asset.create',{name,width:40,height:40}).result.asset
  const draw=(layerId,color,points)=>run('draw.stroke',{assetId:a.id,layerId,kind:'polygon',filled:true,color,points})
  if(role==='source'){
   draw(a.layers[0].id,colors[2],[[6,9],[14,6],[19,13],[17,19],[7,18]])
   const l=run('layer.create',{assetId:a.id,name:'Leaf highlights'}).result.layerId
   draw(l,colors[3],[[9,9],[14,8],[16,13],[12,14]])
   run('layer.update',{assetId:a.id,layerId:l,patch:{opacity:.8}})
   return {id:a.id,ids:[a.layers[0].id,l]}
  }
  draw(a.layers[0].id,colors[1],[[17,19],[22,19],[24,34],[16,34]])
  run('asset.update',{assetId:a.id,patch:{pivot:[.5,.85],collision:{x:16,y:28,width:8,height:6}}})
  const l=run('layer.create',{assetId:a.id,name:'Old crown'}).result.layerId
  draw(l,colors[0],[[12,6],[24,5],[28,15],[22,22],[14,19]])
  // Guard an authentic opaque trunk corner.
  run('selection.create_mask',{assetId:a.id,mode:'rectangle',x:17,y:28,width:1,height:1})
  run('protected_regions.save',{assetId:a.id,name:'Trunk guard'})
  run('selection.create_mask',{assetId:a.id,mode:'clear'})
  return {id:a.id,ids:[a.layers[0].id,l]}
 }
 const source=create('Source branch','source'),target=create('Target trunk','target')
 const args={assetId:target.id,sourceAssetId:source.id,layerIds:source.ids.slice().reverse(),dx:10,dy:1,insertIndex:1,name:'Layer group draft'}
 return {e,run,source,target,args}
}
test('ordered native layer group reused cross-asset exactly, source and target never modified, guard and undo enforced',t=>{
 const {e,run,source,target,args}=fixture(t)
 const inspect=id=>run('asset.inspect',{assetId:id}).result.asset,originalSource=inspect(source.id),originalTarget=inspect(target.id)
 const version=run('workspace.inspect').version,req={...args,expectedVersion:version}
 const preview=run('component_assembly.preview',req);assert.equal(preview.version,version)
 assert.equal(preview.result.metrics.copiedLayers,2);assert.equal(preview.result.metrics.layerCount,4)
 assert.deepEqual(preview.result.placements.map(l=>l.sourceLayerId),source.ids)
 assert.ok(preview.result.metrics.changedPixels>0)
 assert.deepEqual(inspect(source.id),originalSource);assert.deepEqual(inspect(target.id),originalTarget)
 assert.equal(e.call('component_assembly.preview',{...req,dx:35}).ok,false)
 assert.match(e.call('component_assembly.preview',{...req,dx:35}).error.message,/leave the destination canvas/)
 const guard=e.call('component_assembly.preview',{...req,dx:10,dy:16,insertIndex:2})
 assert.equal(guard.ok,false);assert.match(guard.error.message,/protected/)
 assert.equal(e.call('component_assembly.preview',{...req,layerIds:[source.ids[0],source.ids[0]]}).ok,false)
 assert.equal(e.call('component_assembly.apply',{...req,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 assert.equal(e.call('component_assembly.apply',{...req,fingerprint:preview.result.fingerprint,dx:11}).error.code,'CONFLICT')
 assert.equal(run('workspace.inspect').version,version)
 const saved=run('component_assembly.apply',{...req,fingerprint:preview.result.fingerprint})
 assert.equal(saved.version,version+1);const a=saved.result.asset
 assert.deepEqual(a.pivot,originalTarget.pivot);assert.deepEqual(a.collision,originalTarget.collision)
 assert.deepEqual(a.references,[target.id,source.id])
 assert.equal(run('render.preview',{assetId:a.id}).result.data,preview.result.after)
 assert.deepEqual(inspect(source.id),originalSource);assert.deepEqual(inspect(target.id),originalTarget)
 const raw=e.store.load('woodland').p.assets
 for(const [i,m] of saved.result.placements.entries()){
  assert.equal(raw[a.id].layers.find(l=>l.id===m.layerId).pixels,raw[source.id].layers.find(l=>l.id===source.ids[i]).pixels)
  assert.equal(raw[a.id].layers.find(l=>l.id===m.layerId).opacity,raw[source.id].layers.find(l=>l.id===source.ids[i]).opacity)
 }
 const before=decode(Buffer.from(preview.result.before,'base64')),after=decode(Buffer.from(preview.result.after,'base64'))
 assert.deepEqual(get(before,17,28),get(after,17,28))
 run('history.undo')
 assert.equal(e.call('asset.inspect',{assetId:a.id}).ok,false)
 assert.deepEqual(inspect(source.id),originalSource);assert.deepEqual(inspect(target.id),originalTarget)
})
test('rejects locked palette mismatch, masked source, non-native dimensions and stale preview before any draft write',t=>{
 const {e,run,source,target,args}=fixture(t)
 let version=run('workspace.inspect').version,req={...args,expectedVersion:version}
 const v=run('component_assembly.preview',req).result
 run('style.update',{patch:{palette:[colors[0],colors[1]],locked:true}})
 assert.equal(e.call('component_assembly.apply',{...req,fingerprint:v.fingerprint}).error.code,'CONFLICT')
 version=run('workspace.inspect').version
 assert.match(e.call('component_assembly.preview',{...req,expectedVersion:version}).error.message,/locked project palette/)
 run('style.update',{patch:{palette:colors,locked:true}})
 run('selection.create_mask',{assetId:source.id,mode:'rectangle',x:3,y:3,width:20,height:20})
 run('layer.mask',{assetId:source.id,layerId:source.ids[0]})
 version=run('workspace.inspect').version
 assert.match(e.call('component_assembly.preview',{...req,expectedVersion:version}).error.message,/no layer masks/)
 run('layer.mask',{assetId:source.id,layerId:source.ids[0],clear:true})
 run('asset.update',{assetId:source.id,patch:{perspective:'Isometric'}})
 version=run('workspace.inspect').version
 assert.match(e.call('component_assembly.preview',{...req,expectedVersion:version}).error.message,/perspective/)
 run('asset.update',{assetId:source.id,patch:{perspective:run('asset.inspect',{assetId:target.id}).result.asset.perspective}})
 const different=run('asset.create',{name:'Different size',width:30,height:40}).result.asset
 version=run('workspace.inspect').version
 assert.match(e.call('component_assembly.preview',{...req,assetId:different.id,expectedVersion:version}).error.message,/native canvas dimensions/)
 assert.equal(run('workspace.inspect').version,version)
})
test('SDK CLI REST compact MCP previews exact same native before/after; all apply results retain exact preview PNG',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-assembly-')),database=join(dir,'pixels.sqlite')
 const {run,args}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'component-assembly-test',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const cli=(tool,params)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(params)],{encoding:'utf8',env,maxBuffer:16_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const rest=async(tool,params)=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args:params})});assert.equal(r.status,200);return r.json()}
  const mcp=async(tool,params)=>{const {expectedVersion,...args}=params,r=await client.callTool({name:'system.invoke',arguments:{tool,expectedVersion,args}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r}
  const req={...args,expectedVersion:run('workspace.inspect').version},want=run('component_assembly.preview',req).result
  assert.deepEqual((await sdk.call('component_assembly.preview',req)).result,want)
  assert.deepEqual(cli('component_assembly.preview',req).result,want)
  assert.deepEqual((await rest('component_assembly.preview',req)).result,want)
  const m=await mcp('component_assembly.preview',req),images=m.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(c=>c.data),[want.before,want.after])
  assert.deepEqual({...m.structuredContent.result,before:images[0].data,after:images[1].data},want)
  for(const execute of [p=>sdk.call('component_assembly.apply',p),p=>cli('component_assembly.apply',p),p=>rest('component_assembly.apply',p),async p=>(await mcp('component_assembly.apply',p)).structuredContent]){
   const r={...args,expectedVersion:run('workspace.inspect').version},review=run('component_assembly.preview',r).result
   const saved=await execute({...r,fingerprint:review.fingerprint});assert.ok(saved.ok,JSON.stringify(saved.error))
   assert.equal(run('render.preview',{assetId:saved.result.assetId}).result.data,want.after)
  }
 }finally{await client.close();await server.stop();sdk.close()}
})
