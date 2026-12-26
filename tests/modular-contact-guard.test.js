import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'

function fixture(t,database=':memory:',afterClose=()=>{}){
 const e=new Engine(database);t.after(()=>{e.store.db.close();afterClose()})
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>run('workspace.inspect').version
 const create=(name,x0,y0,x1,y1,kind)=>{
  const a=run('asset.create',{name,width:12,height:12}).result.asset,layerId=a.layers[0].id
  run('draw.stroke',{assetId:a.id,layerId,kind:'polygon',filled:true,color:kind==='trunk'?'#73513c':'#58734b',points:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]})
  run('modular_component.register',{assetId:a.id,definition:{kind,sockets:[{name:'joint',point:[4,4],accepts:[kind==='trunk'?'branch':'trunk']}]},expectedVersion:ver()})
  return {sourceAssetId:a.id,layerIds:[layerId]}
 }
 const parent=create('Trunk',3,4,5,8,'trunk')
 const touching=create('Touching branch',3,0,5,3,'branch')
 const overlap=create('Overlapping branch',3,0,5,4,'branch')
 const gap=create('Floating branch',3,0,5,2,'branch')
 const sibling=create('Irrelevant connector',3,3,5,3,'branch')
 const remote=create('Far away branch',3,0,5,1,'branch')
 const attached=(part)=>({...part,attachment:{parentPart:0,parentSocket:'joint',socket:'joint'}})
 const recipe=(part,extra=[])=>({name:'Test branch connection',width:24,height:24,pivot:[9,14],
  parts:[{...parent,x:5,y:5},...extra,attached(part)],contactGuard:{radius:2,minPixels:2}})
 return {e,run,ver,parent,touching,overlap,gap,sibling,remote,recipe}
}
test('guard checks actual local selected parent/branch raster; edge and overlap accepted, one-pixel gap and unrelated sibling bridge rejected',t=>{
 const {e,run,ver,parent,touching,overlap,gap,sibling,remote,recipe}=fixture(t)
 const sources=[parent,touching,overlap,gap,sibling,remote].map(p=>run('asset.inspect',{assetId:p.sourceAssetId}).result.asset)
 const preview=(r)=>run('modular_assembly.preview',{recipe:r,expectedVersion:ver()}).result
 const first=preview(recipe(touching));assert.deepEqual(first.metrics.attachmentContacts,[{partIndex:1,parentPart:0,target:[9,9],contactPixels:3,parentPixels:3,childPixels:3,overlapPixels:0,minPixels:2,radius:2}])
 assert.equal(preview(recipe(overlap)).metrics.attachmentContacts[0].overlapPixels,3)
 const fail=(r,message)=>{const version=ver(),x=e.call('modular_assembly.preview',{recipe:r,expectedVersion:version});assert.equal(x.ok,false);assert.match(x.error.message,message);assert.equal(ver(),version)}
 fail(recipe(gap),/contact too small/)
 fail(recipe(gap,[{...sibling,x:5,y:5}]),/contact too small/)
 fail(recipe(remote),/contact too small/)
 fail({...recipe(touching),contactGuard:{radius:2,minPixels:4}},/contact too small/)
 fail({...recipe(touching),parts:[recipe(touching).parts[0]]},/at least one named attachment/)
 // Legacy unguarded recipe remains valid, including intentional floating layers.
 const unguarded=recipe(gap);delete unguarded.contactGuard
 assert.equal(preview(unguarded).metrics.attachmentContacts,undefined)
 const original=recipe(touching);const {result:save}=run('modular_assembly.apply',{recipe:original,expectedVersion:ver(),fingerprint:first.fingerprint})
 assert.equal(run('render.preview',{assetId:save.assetId}).result.data,first.data)
 assert.deepEqual(save.recipe.contactGuard,{radius:2,minPixels:2})
 for(const old of sources)assert.deepEqual(run('asset.inspect',{assetId:old.id}).result.asset,old)
 run('history.undo');assert.equal(e.call('asset.inspect',{assetId:save.assetId}).ok,false)
 const fresh=preview(original);assert.equal(fresh.data,first.data)
 // New fingerprints include the guard and original checked source identities.
 const v=ver();const changed={...original,contactGuard:{radius:3,minPixels:2}}
 assert.equal(e.call('modular_assembly.apply',{recipe:changed,expectedVersion:v,fingerprint:fresh.fingerprint}).error.code,'CONFLICT')
 assert.equal(ver(),v)
 run('layer.update',{assetId:touching.sourceAssetId,layerId:touching.layerIds[0],patch:{opacity:.49}})
 fail(original,/contact too small/)
 const unrelated=run('layer.create',{assetId:overlap.sourceAssetId,name:'Decoration'}).result.layerId
 run('draw.set_pixel',{assetId:overlap.sourceAssetId,layerId:unrelated,x:10,y:10,color:'#58734b'})
 fail(recipe({...overlap,layerIds:[unrelated]}),/contact too small/)
})
test('SDK, CLI, REST and compact/lean MCP preserve guarded recipe data and exact contact raster preview',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-contact-guard-')),database=join(dir,'art.sqlite')
 // Windows cannot remove an open SQLite database. Close the fixture engine
 // first, in the same cleanup hook, after the other transports have stopped.
 const {run,ver,touching,recipe}=fixture(t,database,()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const req={recipe:recipe(touching),expectedVersion:ver()},expected=run('modular_assembly.preview',req).result
 const sdk=studio({database}),server=await testServer(database),client=new Client({name:'contact-guard-parity',version:'1'})
 try{
  assert.deepEqual((await sdk.call('modular_assembly.preview',req)).result,expected)
  const cli=spawnSync(process.execPath,['cli.js','modular_assembly.preview',JSON.stringify(req)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database},maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'modular_assembly.preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const r=await client.callTool({name:'system.invoke',arguments:{tool:'modular_assembly.preview',expectedVersion:req.expectedVersion,args:{recipe:req.recipe}}})
  assert.ok(r.structuredContent.ok,JSON.stringify(r.structuredContent));const image=r.content.filter(x=>x.type==='image');assert.equal(image.length,1);assert.deepEqual({...r.structuredContent.result,data:image[0].data},expected)
 }finally{await client.close();await server.stop();sdk.close()}
})
