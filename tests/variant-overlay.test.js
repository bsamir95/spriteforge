import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { digest } from '../core/store.js'
import { decode } from '../core/raster.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

function fixture(t) {
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const {assetId:source,asset}=call('asset.create',{name:'Tree',width:16,height:16}).result,l=asset.layers[0].id
 const [bark,snow]=e.store.load('woodland').p.style.palette.slice(0,2)
 call('draw.stroke',{assetId:source,layerId:l,kind:'rectangle',filled:true,points:[[3,3],[10,13]],color:bark})
 call('timeline.frame',{assetId:source,index:0,action:'duplicate'})
 call('draw.stroke',{assetId:source,layerId:l,frame:1,points:[[11,6],[12,6]],color:bark})
 call('timeline.frame',{assetId:source,index:1,action:'update',duration:160,tag:'Wind',event:'gust'})
 const donor=call('asset.duplicate',{assetId:source,name:'Reviewed snow'}).result.assetId
 const layer=call('layer.create',{assetId:donor,name:'Snow'}).result.layerId
 call('draw.stroke',{assetId:donor,layerId:layer,frame:0,points:[[4,3],[6,3]],color:snow})
 call('draw.stroke',{assetId:donor,layerId:layer,frame:1,points:[[10,6],[12,6]],color:snow})
 const recipe={version:1,variants:[{sourceAssetId:source,donorAssetId:donor,donorLayerId:layer,name:'Snow copy',layerName:'Snow',frameMap:[0,1]}]}
 return {e,call,source,donor,layer,recipe,snow,state:()=>e.store.load('woodland').p}
}
test('reviewed per-frame overlay copies preserve source layers, timing, source and donor, and native export/reopen/undo',t=>{
 const f=fixture(t),{e,call,source,donor,recipe,state}=f,before=state()
 const p=call('workflow.variant_overlay_preview',{recipe});assert.deepEqual(state(),before)
 const im=decode(Buffer.from(p.result.data,'base64'));assert.deepEqual([im.w,im.h],[32,34])
 assert.equal(p.result.items[0].frames.length,2)
 assert.notEqual(p.result.items[0].frames[0].overlaySha256,p.result.items[0].frames[1].overlaySha256)
 const c=call('workflow.variant_overlay_commit',{recipe,expectedVersion:p.version,previewToken:p.result.previewToken}),id=c.result.assetIds[0],a=state().assets[id]
 assert.deepEqual(a.layers.slice(0,-1),before.assets[source].layers)
 for(let i=0;i<2;i++){
  assert.equal(a.frames[i].duration,before.assets[source].frames[i].duration)
  assert.equal(a.frames[i].event,before.assets[source].frames[i].event)
  assert.equal(digest(e.store.render(a,i).data),p.result.items[0].frames[i].afterSha256)
  assert.deepEqual(e.store.render(a,i).data,e.store.render(before.assets[donor],i).data)
 }
 assert.deepEqual(state().assets[source],before.assets[source]);assert.deepEqual(state().assets[donor],before.assets[donor])
 const archive=call('project.export_file',{assetIds:[id]}).result.data
 const pid=call('project.import_file',{data:archive}).result.id
 for(let i=0;i<2;i++)assert.deepEqual(e.store.render(e.store.load(pid).p.assets[id],i).data,e.store.render(a,i).data)
 call('history.undo');assert.deepEqual(state().assets,before.assets)
})
test('reject mismatched moving-frame mapping, palette, incompatible silhouette, stale preview, no partial writes',t=>{
 const f=fixture(t),{e,call,source,donor,layer,recipe,state,snow}=f,before=state()
 const fail=(tool,args,pattern)=>{const r=e.call(tool,args);assert.equal(r.ok,false);assert.match(r.error.message,pattern)}
 const bad=structuredClone(recipe);bad.variants[0].frameMap=[0,0]
 fail('workflow.variant_overlay_preview',{recipe:bad},/underlying artwork differs/)
 assert.deepEqual(state(),before)
 const p=call('workflow.variant_overlay_preview',{recipe})
 call('draw.stroke',{assetId:donor,layerId:layer,frame:0,points:[[1,1],[1,2]],color:snow})
 fail('workflow.variant_overlay_commit',{recipe,expectedVersion:p.version,previewToken:p.result.previewToken},/changed this project/)
 fail('workflow.variant_overlay_preview',{recipe},/silhouette limit/)
 const grow=structuredClone(recipe);grow.variants[0].allowOnePixelGrowth=true
 fail('workflow.variant_overlay_preview',{recipe:grow},/silhouette limit/)
 call('timeline.cel',{assetId:donor,layerId:layer,index:0,op:'clear'})
 call('draw.stroke',{assetId:donor,layerId:layer,frame:0,points:[[3,2],[4,2]],color:snow})
 const pv=call('workflow.variant_overlay_preview',{recipe:grow});assert.equal(pv.result.items[0].frames[0].addedPixels,2)
 const snapshot=state(), two=structuredClone(grow);two.variants.push({...bad.variants[0],name:'Bad',allowOnePixelGrowth:true})
 fail('workflow.variant_overlay_preview',{recipe:two},/underlying artwork differs/);assert.deepEqual(state(),snapshot)
 fail('workflow.variant_overlay_commit',{recipe:grow,expectedVersion:pv.version,previewToken:'0'.repeat(64)},/changed; refresh preview/);assert.deepEqual(state(),snapshot)
 call('draw.stroke',{assetId:donor,layerId:layer,frame:0,points:[[5,5],[6,5]],color:'#123456'})
 fail('workflow.variant_overlay_preview',{recipe:grow},/outside the project palette/)
})
test('batch failure identifies its row and proposed name, preserves guard and version; two reviewed entries commit and undo atomically',t=>{
 const {e,call,recipe,state,source,donor}=fixture(t),sourceBefore=state(),version=e.store.load('woodland').row.version
 const first=recipe.variants[0],bad={...first,name:'Wrong mapped pose',frameMap:[0,0]},last={...first,name:'Second snow copy'}
 const rejected=e.call('workflow.variant_overlay_preview',{recipe:{version:1,variants:[first,bad,last]},expectedVersion:version})
 assert.equal(rejected.ok,false);assert.equal(rejected.error.code,'INVALID_ARGUMENT')
 assert.match(rejected.error.message,/^Variant 2 \[Wrong mapped pose ← Tree\]\nDonor underlying artwork differs/)
 assert.deepEqual(state(),sourceBefore);assert.equal(e.store.load('woodland').row.version,version)
 const good={version:1,variants:[first,last]},p=call('workflow.variant_overlay_preview',{recipe:good,expectedVersion:version})
 assert.equal(p.result.items.length,2);assert.equal(p.version,version)
 const c=call('workflow.variant_overlay_commit',{recipe:good,expectedVersion:p.version,previewToken:p.result.previewToken})
 assert.equal(c.version,version+1);assert.equal(c.result.assetIds.length,2)
 for(const [i,id] of c.result.assetIds.entries())for(let f=0;f<2;f++)
   assert.equal(digest(e.store.render(state().assets[id],f).data),p.result.items[i].frames[f].afterSha256)
 assert.deepEqual(state().assets[source],sourceBefore.assets[source]);assert.deepEqual(state().assets[donor],sourceBefore.assets[donor])
 call('history.undo');assert.deepEqual(state().assets,sourceBefore.assets)
})

test('compact MCP discovery preserves native contact-sheet image once',async()=>{
 const client=new Client({name:'overlay-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 try{
  const res=await client.callTool({name:'system.search',arguments:{query:'seasonal overlay copy'}})
  assert.deepEqual(res.structuredContent.result.tools.map(t=>t.name),['workflow.variant_overlay_preview','workflow.variant_overlay_commit'])
  const call=async(tool,input)=>{const {expectedVersion,...args}=input;const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent.ok,JSON.stringify(r.structuredContent.error));return r}
  const p=(await call('style.get',{})).structuredContent.result.style.palette
  const a=(await call('asset.create',{name:'Base',width:8,height:8})).structuredContent.result.assetId
  await call('draw.stroke',{assetId:a,kind:'rectangle',filled:true,points:[[2,2],[5,5]],color:p[0]})
  const donor=(await call('asset.duplicate',{assetId:a})).structuredContent.result.assetId
  const layer=(await call('layer.create',{assetId:donor,name:'Snow'})).structuredContent.result.layerId
  await call('draw.stroke',{assetId:donor,layerId:layer,points:[[2,2],[4,2]],color:p[1]})
  const recipe={version:1,variants:[{sourceAssetId:a,donorAssetId:donor,donorLayerId:layer,name:'Variant',layerName:'Snow',frameMap:[0]}]}
  const preview=await call('workflow.variant_overlay_preview',{recipe})
  assert.equal(preview.content.filter(x=>x.type==='image').length,1)
  assert.equal(preview.structuredContent.result.data,undefined)
  const c=await call('workflow.variant_overlay_commit',{recipe,expectedVersion:preview.structuredContent.version,previewToken:preview.structuredContent.result.previewToken})
  assert.equal(c.structuredContent.result.assetIds.length,1)
 }finally{await client.close()}
})

test('already authored hidden overlay becomes visible on a new copy with no donor duplicate, preserving every native cel',t=>{
 const {e,call,source,donor,layer,state,recipe}=fixture(t)
 // The donor has an authored animated overlay; use that original asset directly.
 call('layer.update',{assetId:donor,layerId:layer,patch:{visible:false}})
 const before=state(),v={version:1,variants:[{...recipe.variants[0],sourceAssetId:donor,donorAssetId:donor}]}
 const authored={...before.assets[donor],layers:before.assets[donor].layers.map(l=>l.id===layer?{...l,visible:true}:l)}
 // Preserve later hidden layers and frame cels; no second visible copy of the overlay.
 const valid=call('workflow.variant_overlay_preview',{recipe:v})
 const out=call('workflow.variant_overlay_commit',{recipe:v,expectedVersion:valid.version,previewToken:valid.result.previewToken}).result.assetIds[0]
 const a=state().assets[out];assert.equal(a.layers.length,before.assets[donor].layers.length);assert.deepEqual(a.frames,before.assets[donor].frames)
 assert.equal(a.layers.find(l=>l.id===layer).visible,true)
 for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(a,i).data,e.store.render(authored,i).data)
 assert.deepEqual(state().assets[donor],before.assets[donor]);assert.deepEqual(state().assets[source],before.assets[source])
 call('history.undo');assert.deepEqual(state().assets,before.assets)
 const invalid=structuredClone(v);invalid.variants[0].frameMap=[1,0]
 assert.match(e.call('workflow.variant_overlay_preview',{recipe:invalid}).error.message,/authored frame order/)
 call('layer.update',{assetId:donor,layerId:layer,patch:{visible:true}})
 assert.match(e.call('workflow.variant_overlay_preview',{recipe:v}).error.message,/hidden authored layer/)
 call('layer.update',{assetId:donor,layerId:layer,patch:{visible:false}})
 call('layer.update',{assetId:donor,layerId:layer,patch:{index:0}})
 assert.match(e.call('workflow.variant_overlay_preview',{recipe:v}).error.message,/topmost/)
})
