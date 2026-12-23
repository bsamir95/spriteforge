import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {bitmap,blit,decode,get} from '../core/raster.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'

const palette=['#513e30','#96654d','#bf8c61','#738b58']
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 run('style.update',{patch:{palette,locked:true}})
 const make=(name,w,h,color,vertical=false)=>{
  const a=run('asset.create',{name,width:w,height:h}).result.asset
  const layerId=a.layers[0].id
  run('draw.stroke',{assetId:a.id,layerId,color,kind:'polygon',filled:true,points:[[0,0],[w-1,0],[w-1,h-1],[0,h-1]]})
  run('modular_component.register',{assetId:a.id,definition:{kind:'authored material',sockets:[
    {name:'in',point:[0,0],accepts:['authored material']},
    {name:'out',point:vertical?[0,h]:[w,0],accepts:['authored material']}]}})
  return {sourceAssetId:a.id,layerIds:[layerId]}
 }
 const start=make('Start',5,4,palette[0]),repeat=make('Repeat',8,4,palette[1]),end=make('End',3,4,palette[2]),mark=make('Mark',3,2,palette[3])
 const vertical=make('Vertical module',2,3,palette[3],true)
 const recipeFor=count=>({name:'Native span '+count,width:5+count*8+3,height:18,pivot:[8,16],collision:{x:0,y:0,width:5+count*8+3,height:4},count,tracks:[
    {origin:[0,0],step:[8,0],start:{...start,outSocket:'out'},repeat:{...repeat,inSocket:'in',outSocket:'out'},end:{...end,inSocket:'in'}},
    {origin:[0,7],step:[8,0],count:1,repeat:{...repeat,inSocket:'in',outSocket:'out'}},
    {origin:[10,8],step:[0,3],count:2,repeat:{...vertical,inSocket:'in',outSocket:'out'}}],
    overlays:[{...mark,x:3,y:2}]})
 return {e,run,start,repeat,end,mark,vertical,recipeFor}
}
test('native cap/repeat/cap rows use adjustable counts, overrides, vertical columns and one-off overlays without resizing art',t=>{
 const {e,run,recipeFor,start,repeat,end}=fixture(t)
 const inspect=()=>run('workspace.inspect').version
 const originals=[start,repeat,end].map(m=>run('asset.inspect',{assetId:m.sourceAssetId}).result.asset)
 for(const count of [1,2,4]){
  const recipe=recipeFor(count),version=inspect()
  const p=run('modular_span.preview',{recipe,expectedVersion:version}).result
  assert.equal(inspect(),version);assert.equal(p.metrics.partCount,count+6)
  const expanded=run('modular_assembly.preview',{recipe:p.expandedRecipe,expectedVersion:version}).result
  assert.equal(expanded.data,p.data)
  assert.deepEqual(p.tracks[0].repeatIndices,Array.from({length:count},(_,i)=>i+1))
  assert.deepEqual(p.tracks.map(t=>t.count),[count,1,2])
  assert.deepEqual(p.partPlacements.slice(0,count+2).map(m=>m.origin),[[0,0],...Array.from({length:count},(_,i)=>[5+i*8,0]),[5+count*8,0]])
  const im=decode(Buffer.from(p.data,'base64'));assert.deepEqual([im.w,im.h],[recipe.width,recipe.height])
  for(let x=0;x<im.w;x++)assert.deepEqual(get(im,x,0),x<5?[81,62,48,255]:x<5+count*8?[150,101,77,255]:[191,140,97,255])
  // Every translated source layer can be reconstructed independently.
  const exact=bitmap(im.w,im.h),assets=e.store.load('woodland').p.assets
  for(const placement of p.placements){
   const a=assets[placement.sourceAssetId],l=a.layers.find(l=>l.id===placement.sourceLayerId)
   blit(exact,e.store.pixels(a,l.pixels),placement.x,placement.y,l.opacity)
  }
  assert.deepEqual(exact,im)
  const reviewed=run('modular_span.preview',{recipe:p.recipe,expectedVersion:version}).result
  assert.deepEqual(reviewed,p)
  const save=run('modular_span.apply',{recipe:p.recipe,expectedVersion:version,fingerprint:p.fingerprint})
  assert.equal(save.version,version+1)
  const saved=save.result.asset
  assert.equal(saved.layers.length,count+6)
  assert.deepEqual(saved.collision,recipe.collision)
  assert.equal(run('render.preview',{assetId:saved.id}).result.data,p.data)
  assert.deepEqual(saved.pivot,[8/recipe.width,16/recipe.height])
  const zip=run('editable_asset.export',{assetId:saved.id}).result
  assert.equal(run('editable_asset.preview',{data:zip.data}).result.data,p.data)
  const portable=run('project.export_file').result
  const imported=run('project.import_file',{data:portable.data}).result.id
  const replay=run('modular_span.preview',{recipe:p.recipe,projectId:imported,expectedVersion:run('workspace.inspect',{projectId:imported}).version}).result
  assert.equal(replay.data,p.data)
  run('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:saved.id}).ok,false)
  for(const a of originals)assert.deepEqual(run('asset.inspect',{assetId:a.id}).result.asset,a)
 }
})
test('span rejects false native step, invalid connectors, compatibility, overflow, stale previews and part/layer budget; 24 single-layer parts allowed',t=>{
 const {e,run,recipeFor,repeat}=fixture(t)
 const ver=()=>run('workspace.inspect').version
 const recipe=recipeFor(2),preview=run('modular_span.preview',{recipe,expectedVersion:ver()}).result
 const reject=(r,pattern)=>{
  const v=ver(),res=e.call('modular_span.preview',{recipe:r,expectedVersion:v})
  assert.equal(res.ok,false);assert.match(res.error.message,pattern);assert.equal(ver(),v)
 }
 const tr=recipe.tracks[0]
 reject({...recipe,tracks:[{...tr,step:[0,0]}]},/step must not be zero/)
 reject({...recipe,tracks:[{...tr,step:[7,0]}]},/socket delta/)
 reject({...recipe,tracks:[{...tr,repeat:{...tr.repeat,outSocket:'unknown'}}]},/socket does not exist/)
 reject({...recipe,width:16,collision:undefined},/leave the output canvas/)
 reject({...recipe,count:12,tracks:[tr,tr]},/24 parts/)
 reject({...recipe,count:8,tracks:[{...tr,repeat:{...tr.repeat,layerIds:[...tr.repeat.layerIds,...tr.repeat.layerIds,...tr.repeat.layerIds,...tr.repeat.layerIds]}}]},/24 layers/)
 const wide={...recipe,width:192,height:16,count:12,collision:undefined,overlays:undefined,tracks:[
  {origin:[0,0],step:[8,0],repeat:{...repeat,inSocket:'in',outSocket:'out'}},
  {origin:[0,6],step:[8,0],repeat:{...repeat,inSocket:'in',outSocket:'out'}}]}
 const v=ver(),p=run('modular_span.preview',{recipe:wide,expectedVersion:v}).result
 assert.equal(p.metrics.partCount,24);assert.equal(p.metrics.layerCount,24)
 assert.equal(inspectNoClip(p),true)
 assert.equal(e.call('modular_span.apply',{recipe,expectedVersion:ver(),fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 run('modular_component.register',{assetId:repeat.sourceAssetId,definition:{kind:'authored material',sockets:[
    {name:'in',point:[0,0],accepts:['authored material']},{name:'out',point:[8,0],accepts:['unrelated material']}]}})
 reject(recipe,/compatibility/)
 assert.equal(e.call('modular_span.apply',{recipe,expectedVersion:preview.reviewedVersion,fingerprint:preview.fingerprint}).error.code,'CONFLICT')
})
function inspectNoClip(p){return p.placements.every(m=>m.destinationBounds.x>=0&&m.destinationBounds.y>=0&&m.destinationBounds.x+m.destinationBounds.w<=p.recipe.width&&m.destinationBounds.y+m.destinationBounds.h<=p.recipe.height)}
test('span SDK CLI REST and compact lean MCP share native PNG and reviewed expansion',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-span-')),database=join(dir,'pieces.sqlite')
 const {run,recipeFor}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'span-test',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const recipe=recipeFor(2),req={recipe,expectedVersion:run('workspace.inspect').version},want=run('modular_span.preview',req).result
  assert.deepEqual((await sdk.call('modular_span.preview',req)).result,want)
  const cli=spawnSync(process.execPath,['cli.js','modular_span.preview',JSON.stringify(req)],{encoding:'utf8',env,maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,want)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'modular_span.preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,want)
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'modular_span.preview',expectedVersion:req.expectedVersion,args:{recipe}}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent))
  const images=remote.content.filter(b=>b.type==='image');assert.equal(images.length,1);assert.equal(images[0].data,want.data)
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data},want)
  const out=await client.callTool({name:'system.invoke',arguments:{tool:'modular_span.apply',expectedVersion:req.expectedVersion,args:{recipe,fingerprint:want.fingerprint}}})
  assert.ok(out.structuredContent?.ok,JSON.stringify(out.structuredContent))
  assert.equal(run('render.preview',{assetId:out.structuredContent.result.assetId}).result.data,want.data)
 }finally{await client.close();await server.stop();sdk.close()}
})
