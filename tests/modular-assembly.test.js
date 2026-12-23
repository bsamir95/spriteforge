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

const colors=['#694936','#b77552','#58804d','#79a15a']
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 run('style.update',{patch:{palette:colors,locked:true}})
 const source=(name,w,h,ink)=>{
  const a=run('asset.create',{name,width:w,height:h}).result.asset
  const layerId=a.layers[0].id
  run('draw.stroke',{assetId:a.id,layerId,kind:'polygon',filled:true,color:ink,points:[[0,0],[w-1,0],[w-1,h-1],[0,h-1]]})
  return {id:a.id,layerIds:[layerId]}
 }
 const wall=source('Wall',12,10,colors[0]),roof=source('Roof',8,6,colors[1]),door=source('Door',4,6,colors[2])
 const trim=run('layer.create',{assetId:door.id,name:'Trim'}).result.layerId
 run('draw.stroke',{assetId:door.id,layerId:trim,color:colors[3],points:[[0,0],[3,0]]})
 door.layerIds.push(trim)
 const recipe={name:'Native modular cottage',width:32,height:32,pivot:[16,24],collision:{x:10,y:14,width:12,height:10},
   parts:[{sourceAssetId:wall.id,layerIds:wall.layerIds,x:10,y:14},
   {sourceAssetId:roof.id,layerIds:roof.layerIds,x:16,y:14,sourceAnchor:[4,6]},
   {sourceAssetId:door.id,layerIds:[...door.layerIds].reverse(),x:14,y:18}]}
 return {e,run,wall,roof,door,recipe}
}
test('multi-size edited native sources compose ordered pixel layers, reviewed metadata, independent saved output, replay, archive and Undo',t=>{
 const {e,run,wall,roof,door,recipe}=fixture(t)
 const original=[wall,roof,door].map(m=>run('asset.inspect',{assetId:m.id}).result.asset)
 const version=run('workspace.inspect').version,req={recipe,expectedVersion:version}
 const preview=run('modular_assembly.preview',req).result
 assert.equal(run('workspace.inspect').version,version)
 assert.equal(preview.metrics.layerCount,4);assert.equal(preview.metrics.partCount,3)
 assert.deepEqual(preview.recipe.parts[2].layerIds,door.layerIds)
 assert.deepEqual(run('modular_assembly.preview',{recipe:preview.recipe,expectedVersion:version}).result,preview)
 const expected=bitmap(32,32)
 for(const p of preview.recipe.parts){
   const a=e.store.load('woodland').p.assets[p.sourceAssetId]
   for(const layerId of p.layerIds){
    const l=a.layers.find(l=>l.id===layerId),im=e.store.pixels(a,l.pixels)
    blit(expected,im,p.x-p.sourceAnchor[0]+l.x,p.y-p.sourceAnchor[1]+l.y,l.opacity)
   }
 }
 const image=decode(Buffer.from(preview.data,'base64'));assert.deepEqual(image,expected)
 assert.deepEqual(get(image,15,18),[121,161,90,255])
 const saved=run('modular_assembly.apply',{...req,fingerprint:preview.fingerprint})
 assert.equal(saved.version,version+1);const a=saved.result.asset
 assert.deepEqual(a.pivot,[.5,.75]);assert.deepEqual(a.anchor,a.pivot);assert.deepEqual(a.collision,recipe.collision)
 assert.equal(a.layers.length,4);assert.equal(new Set(a.layers.map(l=>l.id)).size,4)
 for(const src of original){assert.deepEqual(run('asset.inspect',{assetId:src.id}).result.asset,src);assert.ok(!a.layers.some(l=>src.layers.some(m=>m.id===l.id)))}
 assert.deepEqual(a.references,original.map(src=>src.id))
 assert.equal(run('render.preview',{assetId:a.id}).result.data,preview.data)
 const zip=run('editable_asset.export',{assetId:a.id}).result
 const rendered=run('editable_asset.preview',{data:zip.data}).result
 assert.equal(rendered.data,preview.data)
 const project=run('project.export_file').result
 const reopened=run('project.import_file',{data:project.data}).result.id
 assert.equal(run('render.preview',{projectId:reopened,assetId:a.id}).result.data,preview.data)
 // Undo the original project's single save and replay the reviewed native recipe.
 run('history.undo')
 assert.equal(e.call('asset.inspect',{assetId:a.id}).ok,false)
 const replay=run('modular_assembly.preview',{recipe:preview.recipe,expectedVersion:run('workspace.inspect').version}).result
 assert.equal(replay.data,preview.data)
 const copy=run('modular_assembly.apply',{recipe:replay.recipe,expectedVersion:replay.reviewedVersion,fingerprint:replay.fingerprint}).result.asset
 assert.equal(run('render.preview',{assetId:copy.id}).result.data,preview.data)
 run('draw.stroke',{assetId:wall.id,layerId:wall.layerIds[0],color:colors[3],points:[[1,1]]})
 assert.equal(run('render.preview',{assetId:copy.id}).result.data,preview.data,'Saved independent copy remains unchanged')
})
test('rejects stale fingerprint, clipping, source anchor, duplicate layers, invalid native metadata, hidden/empty layer and palette without revisions',t=>{
 const {e,run,wall,roof,door,recipe}=fixture(t)
 const ver=()=>run('workspace.inspect').version
 const preview=run('modular_assembly.preview',{recipe,expectedVersion:ver()}).result
 const reject=(r,pattern)=>{
  const v=ver(),res=e.call('modular_assembly.preview',{recipe:r,expectedVersion:v})
  assert.equal(res.ok,false);assert.match(res.error.message,pattern);assert.equal(ver(),v)
 }
 const part={...recipe.parts[0]}
 reject({...recipe,parts:[{...part,x:-1}]},/leave the output canvas/)
 reject({...recipe,parts:[{...part,sourceAnchor:[13,0]}]},/Source anchor/)
 reject({...recipe,pivot:[33,24]},/pivot/)
 reject({...recipe,collision:{x:31,y:31,width:2,height:2}},/Collision/)
 reject({...recipe,parts:[{...part,layerIds:[part.layerIds[0],part.layerIds[0]]}]},/only once/)
 const v=ver();assert.equal(e.call('modular_assembly.apply',{recipe,expectedVersion:v,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 assert.equal(ver(),v)
 run('asset.update',{assetId:roof.id,patch:{perspective:'Isometric'}})
 reject(recipe,/native pixel\/world scale and perspective/)
 assert.equal(e.call('modular_assembly.apply',{recipe,expectedVersion:preview.reviewedVersion,fingerprint:preview.fingerprint}).error.code,'CONFLICT')
 run('asset.update',{assetId:roof.id,patch:{perspective:run('asset.inspect',{assetId:wall.id}).result.asset.perspective}})
 run('layer.update',{assetId:wall.id,layerId:wall.layerIds[0],patch:{visible:false}})
 reject(recipe,/visible source layers/)
 run('layer.update',{assetId:wall.id,layerId:wall.layerIds[0],patch:{visible:true}})
 const empty=run('layer.create',{assetId:wall.id,name:'Empty module layer'}).result.layerId
 reject({...recipe,parts:[{...part,layerIds:[empty]}]},/nonempty/)
 run('layer.update',{assetId:wall.id,layerId:wall.layerIds[0],patch:{x:1}})
 reject({...recipe,parts:[part]},/already clipped/)
 run('layer.update',{assetId:wall.id,layerId:wall.layerIds[0],patch:{x:0}})
 run('style.update',{patch:{palette:[colors[0]],locked:true}})
 reject(recipe,/locked project palette/)
 run('style.update',{patch:{palette:colors,locked:true}})
 // Exact raw palette membership isn't enough if fractional opacity blends
 // two palette colors; locked composite must also stay in that palette.
 run('layer.update',{assetId:door.id,layerId:door.layerIds[1],patch:{opacity:0.5}})
 reject(recipe,/locked project palette/)
 reject({...recipe,parts:Array.from({length:12},()=>({...recipe.parts[2],layerIds:[door.layerIds[0],door.layerIds[1],wall.layerIds[0]]}))},/24 layers/)
})
test('SDK, CLI, REST and compact/lean MCP return same one PNG and reviewed modular recipe',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-module-')),database=join(dir,'pixels.sqlite')
 const {run,recipe}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'modular-assembly-test',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const req={recipe,expectedVersion:run('workspace.inspect').version},want=run('modular_assembly.preview',req).result
  assert.deepEqual((await sdk.call('modular_assembly.preview',req)).result,want)
  const cli=spawnSync(process.execPath,['cli.js','modular_assembly.preview',JSON.stringify(req)],{encoding:'utf8',env,maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,want)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'modular_assembly.preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,want)
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'modular_assembly.preview',expectedVersion:req.expectedVersion,args:{recipe}}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent));const images=remote.content.filter(b=>b.type==='image')
  assert.equal(images.length,1);assert.equal(images[0].data,want.data)
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data},want)
  const out=await client.callTool({name:'system.invoke',arguments:{tool:'modular_assembly.apply',expectedVersion:req.expectedVersion,args:{recipe,fingerprint:want.fingerprint}}})
  assert.ok(out.structuredContent?.ok,JSON.stringify(out.structuredContent))
  assert.equal(run('render.preview',{assetId:out.structuredContent.result.assetId}).result.data,want.data)
 }finally{await client.close();await server.stop();sdk.close()}
})
test('custom registered component sockets align exact native points, require mutual kind compatibility and survive project and editable asset transfer',t=>{
 const {e,run,wall,roof,door,recipe}=fixture(t)
 const define=(m,kind,sockets)=>run('modular_component.register',{assetId:m.id,definition:{kind,sockets},expectedVersion:run('workspace.inspect').version})
 const original=run('render.preview',{assetId:wall.id}).result.data
 define(wall,'custom-masonry',[{name:'top',point:[6,0],accepts:['custom-roof']},{name:'entrance',point:[6,4],accepts:['custom-door']}])
 define(roof,'custom-roof',[{name:'base',point:[4,6],accepts:['custom-masonry']}])
 define(door,'custom-door',[{name:'head',point:[2,0],accepts:['custom-masonry']}])
 assert.equal(run('render.preview',{assetId:wall.id}).result.data,original)
 const attachRecipe={...recipe,parts:[
  recipe.parts[0],
  {sourceAssetId:roof.id,layerIds:roof.layerIds,attachment:{parentPart:0,parentSocket:'top',socket:'base'}},
  {sourceAssetId:door.id,layerIds:door.layerIds,attachment:{parentPart:0,parentSocket:'entrance',socket:'head'}},
 ]}
 const ver=()=>run('workspace.inspect').version
 const preview=run('modular_assembly.preview',{recipe:attachRecipe,expectedVersion:ver()}).result
 assert.deepEqual(preview.partPlacements.map(p=>p.origin),[[10,14],[12,8],[14,18]])
 assert.deepEqual(preview.partPlacements[1].target,[16,14])
 assert.equal(preview.data,run('modular_assembly.preview',{recipe,expectedVersion:ver()}).result.data)
 const saved=run('modular_assembly.apply',{recipe:preview.recipe,expectedVersion:ver(),fingerprint:preview.fingerprint}).result
 assert.equal(run('render.preview',{assetId:saved.assetId}).result.data,preview.data)
 const exported=run('editable_asset.export',{assetId:wall.id}).result
 const packagePreview=run('editable_asset.preview',{data:exported.data})
 assert.deepEqual(packagePreview.result.metadata.modularComponent,run('asset.inspect',{assetId:wall.id}).result.asset.modularComponent)
 const restored=run('editable_asset.restore',{data:exported.data,fingerprint:packagePreview.result.fingerprint,expectedVersion:packagePreview.version}).result.asset
 assert.deepEqual(restored.modularComponent,packagePreview.result.metadata.modularComponent)
 const portable=run('project.export_file').result
 const imported=run('project.import_file',{data:portable.data}).result.id
 const reopened=run('modular_assembly.preview',{projectId:imported,recipe:attachRecipe,expectedVersion:run('workspace.inspect',{projectId:imported}).version}).result
 assert.equal(reopened.data,preview.data)
 const badReg=(def,pattern)=>{
  const v=ver(),res=e.call('modular_component.register',{assetId:roof.id,definition:def,expectedVersion:v})
  assert.equal(res.ok,false);assert.match(res.error.message,pattern);assert.equal(ver(),v)
 }
 badReg({kind:'custom-roof',sockets:[{name:'base',point:[9,6],accepts:['custom-masonry']}]},/outside the native source/)
 badReg({kind:'custom-roof',sockets:[{name:'base',point:[4,6],accepts:['custom-masonry','custom-masonry']}]},/Duplicate accepted/)
 const badPlan=(part,pattern)=>{
  const v=ver(),res=e.call('modular_assembly.preview',{recipe:{...attachRecipe,parts:[attachRecipe.parts[0],part]},expectedVersion:v})
  assert.equal(res.ok,false);assert.match(res.error.message,pattern);assert.equal(ver(),v)
 }
 badPlan({...attachRecipe.parts[1],attachment:{parentPart:1,parentSocket:'top',socket:'base'}},/earlier part/)
 badPlan({...attachRecipe.parts[1],attachment:{parentPart:0,parentSocket:'not-real',socket:'base'}},/does not exist/)
 badPlan({...attachRecipe.parts[1],attachment:{parentPart:0,parentSocket:'entrance',socket:'base'}},/compatibility/)
 define(roof,'custom-roof',[{name:'base',point:[4,6],accepts:['unrelated']}])
 badPlan(attachRecipe.parts[1],/compatibility/)
 run('modular_component.register',{assetId:roof.id,definition:null})
 badPlan(attachRecipe.parts[1],/registered custom/)
 assert.equal(run('modular_assembly.preview',{recipe,expectedVersion:ver()}).result.data,preview.data,'Unregistered manual source still works')
})
