import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { decode, get, color } from '../core/raster.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const base='#927454',joint='#694936',light='#bf9b68',other='#597b68',palette=[base,joint,light,other]
const image=data=>decode(Buffer.from(data,'base64'))
const pixel=(x,y,rgba)=>({x,y,color:rgba})
async function fixture(t){
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const full=(tool,args={})=>app.call(tool,args),call=async(tool,args={})=>(await full(tool,args)).result
 await call('style.update',{patch:{locked:false,palette}})
 const {assetId,asset}=await call('asset.create',{name:'Material panel',width:24,height:14})
 const layerId=asset.layers[0].id,ref={assetId,layerId}
 await call('draw.stroke',{...ref,kind:'rectangle',filled:true,points:[[1,1],[22,12]],color:base})
 const src=await call('asset.create',{name:'Authored sparse chip stamp',width:5,height:4})
 const sourceAssetId=src.assetId,sourceLayerId=src.asset.layers[0].id
 for(const [x,y,c] of [[0,0,light],[2,0,joint],[1,1,light]])await call('draw.set_pixel',{assetId:sourceAssetId,layerId:sourceLayerId,x,y,color:c})
 const select=async()=>call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:22,height:12})
 await select()
 const recipe={...ref,baseColors:[base],sourceAssetId,sourceLayerId,sourceRect:{x:0,y:0,width:3,height:2},points:[[6,5]],rotation:90,margin:0}
 const read=async(id=assetId)=>image((await call('render.preview',{assetId:id})).data)
 const version=async()=>(await full('workspace.inspect')).version
 const preview=args=>full('material_brush.preview',{...recipe,...args})
 const apply=(q,args={})=>full('material_brush.apply',{...recipe,...args,fingerprint:q.result.fingerprint,expectedVersion:q.version})
 return {app,call,full,ref,sourceAssetId,sourceLayerId,recipe,read,version,select,preview,apply}
}

test('exact integer stamp rotation, protected/material/upper-layer isolation and preview/apply/undo parity',async t=>{
 const f=await fixture(t),{call,ref,sourceAssetId,sourceLayerId,read,preview,apply,version}=f
 // Rotation 90: source (0,0)->(1,0), (2,0)->(1,2), (1,1)->(0,1).
 // A 2x3 rotated stamp at center (6,5) gives (6,4),(6,6),(5,5).
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:6,y:6,width:1,height:1})
 await call('protected_regions.save',{assetId:ref.assetId,name:'Do not touch'})
 await f.select()
 const {layerId:upper}=await call('layer.create',{assetId:ref.assetId,name:'Cover'})
 await call('draw.set_pixel',{assetId:ref.assetId,layerId:upper,x:5,y:5,color:base})
 await call('layer.update',{assetId:ref.assetId,layerId:upper,patch:{opacity:.5}})
 const before=await read(),sourceBefore=await read(sourceAssetId),v=await version()
 const p=await preview()
 assert.equal(p.version,v);assert.equal(await version(),v)
 assert.deepEqual(image(p.result.before).data,before.data)
 assert.deepEqual((await read()).data,before.data)
 const after=image(p.result.after),mask=image(p.result.changedMask)
 assert.equal(p.result.metrics.changedPixels,1)
 assert.equal(p.result.metrics.protectedHits,1)
 assert.equal(p.result.metrics.coveredMaterialPixels,1)
 assert.deepEqual(get(after,6,4),color(light))
 assert.deepEqual(get(after,6,6),color(base))
 assert.deepEqual(get(after,5,5),color(base))
 assert.equal(get(mask,6,4)[3],255)
 assert.equal(get(mask,6,6)[3],0)
 const saved=await apply(p)
 assert.equal(saved.version,v+1)
 assert.deepEqual((await read()).data,after.data)
 assert.deepEqual((await read(sourceAssetId)).data,sourceBefore.data)
 await call('history.undo');assert.deepEqual((await read()).data,before.data)
 await call('history.redo');assert.deepEqual((await read()).data,after.data)
 assert.deepEqual((await read(sourceAssetId)).data,sourceBefore.data)
})

test('selection, native margin, opaque eligibility and unrelated colors preserve exact silhouette/holes',async t=>{
 const f=await fixture(t),{call,ref,preview,read}=f
 // Target interior patch contains another material, a transparent hole, a
 // half-alpha pixel and a protected region, all along the proposed path.
 await call('draw.set_pixel',{...ref,x:8,y:5,color:other})
 await call('draw.stroke',{...ref,kind:'eraser',points:[[11,5]]})
 await call('canvas.write_region',{...ref,x:14,y:5,width:1,height:1,rgba:Buffer.from([...color(base).slice(0,3),128]).toString('base64')})
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:17,y:5,width:1,height:1})
 await call('protected_regions.save',{assetId:ref.assetId,name:'Keep grain'})
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:3,y:3,width:17,height:7})
 const q={points:[[1,5],[22,5]],spacing:1,rotation:0,margin:1}
 const p=await preview(q),b=await read(),a=image(p.result.after),m=image(p.result.changedMask)
 assert.ok(p.result.changed&&p.result.metrics.contourHits>0&&p.result.metrics.outOfMaterialHits>0)
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){
   const orig=get(b,x,y),now=get(a,x,y)
   assert.equal(now[3],orig[3])
   const changed=orig.some((v,k)=>v!==now[k])
   assert.equal(get(m,x,y)[3],changed?255:0)
   if(changed){
     assert.deepEqual(orig,color(base))
     assert.ok(x>=4&&x<=18&&y>=4&&y<=8)
     assert.ok(![[8,5],[11,5],[14,5],[17,5]].some(([u,v])=>Math.abs(x-u)+Math.abs(y-v)<=1))
   }
 }
 const p2=await preview({...q,margin:0})
 assert.ok(p2.result.metrics.changedPixels>=p.result.metrics.changedPixels)
})

test('seeded reflection is repeatable without resizing and same-layer source is snapshotted',async t=>{
 const f=await fixture(t),{call,ref,preview,apply,read,recipe}=f
 const args={points:[[4,5],[20,5]],spacing:4,rotation:0,variation:'mirror-xy',seed:21}
 const a=await preview(args),b=await preview(args),c=await preview({...args,seed:22})
 assert.deepEqual(a.result.after,b.result.after);assert.equal(a.result.fingerprint,b.result.fingerprint)
 assert.notEqual(a.result.after,c.result.after);assert.equal(a.result.metrics.sourceWidth,3);assert.equal(a.result.metrics.sourceHeight,2)
 // A separate texture crop on the target layer can be read without
 // flattening/importing. Explicit selection keeps the source patch intact.
 await call('selection.create_mask',{assetId:ref.assetId,mode:'clear'})
 await call('draw.set_pixel',{...ref,x:0,y:0,color:light})
 await call('draw.set_pixel',{...ref,x:1,y:0,color:joint})
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:9,y:4,width:8,height:5})
 const same={sourceAssetId:ref.assetId,sourceLayerId:ref.layerId,sourceRect:{x:0,y:0,width:2,height:1},
   rotation:0,variation:'fixed',points:[[12,6]],spacing:6,margin:0}
 const p=await preview(same),old=await read()
 await apply(p,same)
 const actual=await read()
 assert.deepEqual(get(actual,0,0),get(old,0,0))
 assert.deepEqual(get(actual,1,0),get(old,1,0))
 assert.deepEqual(get(actual,11,6),color(light))
 assert.deepEqual(get(actual,12,6),color(joint))
})

test('strict source alpha/palette, validation, stale review and no-op commits are atomic',async t=>{
 const f=await fixture(t),{call,ref,sourceAssetId,sourceLayerId,preview,apply,read,version}=f
 await call('style.update',{patch:{locked:true,palette}})
 const b=await read(),v=await version()
 for(const args of [
  {baseColors:[base,base.toUpperCase()]},
  {baseColors:['#010203']},
  {points:[[24,4]]},
  {sourceRect:{x:4,y:0,width:2,height:1}},
  {sourceRect:{x:4,y:3,width:1,height:1}},
 ]){
  await assert.rejects(()=>preview(args));assert.equal(await version(),v);assert.deepEqual((await read()).data,b.data)
 }
 const q=await preview()
 await assert.rejects(()=>apply(q,{seed:1}),/changed; preview again/)
 assert.equal(await version(),v)
 const no=await preview({baseColors:[other]})
 assert.equal(no.result.changed,false)
 await assert.rejects(()=>apply(no,{baseColors:[other]}),/No selected/)
 assert.equal(await version(),v)
 await call('draw.set_pixel',{assetId:sourceAssetId,layerId:sourceLayerId,x:1,y:0,color:other})
 await assert.rejects(()=>apply(q))
 await call('canvas.write_region',{assetId:sourceAssetId,layerId:sourceLayerId,x:1,y:0,width:1,height:1,rgba:Buffer.from([...color(base).slice(0,3),128]).toString('base64')})
 await assert.rejects(()=>preview(),/fully opaque or transparent/)
 await call('canvas.write_region',{assetId:sourceAssetId,layerId:sourceLayerId,x:1,y:0,width:1,height:1,rgba:Buffer.from(color('#010203')).toString('base64')})
 await assert.rejects(()=>preview(),/locked project palette/)
 assert.deepEqual((await read()).data,b.data)
})

test('actual SDK, CLI and compact-lean MCP share exact native preview and reviewed commit',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'sf-material-brush-'))
 const database=join(dir,'studio.sqlite'),app=studio({database})
 let appClosed=false,client; t.after(async()=>{try{await client?.close()}finally{if(!appClosed)app.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}})
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 await call('style.update',{patch:{locked:true,palette}})
 const dst=await call('asset.create',{name:'Cross-transport stone material',width:12,height:10})
 const src=await call('asset.create',{name:'Authored chip',width:3,height:3})
 const recipe={assetId:dst.assetId,layerId:dst.asset.layers[0].id,baseColors:[base],
  sourceAssetId:src.assetId,sourceLayerId:src.asset.layers[0].id,sourceRect:{x:0,y:0,width:3,height:3},
  points:[[4,4],[8,4]],spacing:4,rotation:0,variation:'fixed',margin:1}
 await call('draw.stroke',{assetId:recipe.assetId,kind:'rectangle',filled:true,points:[[1,1],[10,8]],color:base})
 await call('draw.set_pixel',{assetId:recipe.sourceAssetId,x:1,y:1,color:light})
 await call('draw.set_pixel',{assetId:recipe.sourceAssetId,x:2,y:2,color:joint})
 await call('selection.create_mask',{assetId:recipe.assetId,mode:'rectangle',x:1,y:1,width:10,height:8})
 const q=await app.call('material_brush.preview',recipe),sourceBefore=(await call('render.preview',{assetId:recipe.sourceAssetId})).data
 app.close();appClosed=true
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env:{...process.env,SPRITEFORGE_DB:database},encoding:'utf8'}));assert.ok(r.ok,r.error?.message);return r}
 const qcli=cli('material_brush.preview',recipe)
 assert.equal(qcli.version,q.version);assert.equal(qcli.result.after,q.result.after);assert.equal(qcli.result.changedMask,q.result.changedMask);assert.equal(qcli.result.fingerprint,q.result.fingerprint)
 client=new Client({name:'material-brush-transport-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:database}}))
 const invoke=async(tool,params)=>{const {expectedVersion,...args}=params;const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const mp=await invoke('material_brush.preview',recipe)
 const payload=mp.structuredContent.result,imgs=mp.content.filter(c=>c.type==='image')
 assert.equal(payload.fingerprint,q.result.fingerprint)
 assert.equal(payload.before??imgs[0]?.data,q.result.before)
 assert.equal(payload.after??imgs[1]?.data,q.result.after)
 assert.equal(payload.changedMask??imgs[2]?.data,q.result.changedMask)
 const done=await invoke('material_brush.apply',{...recipe,fingerprint:payload.fingerprint,expectedVersion:mp.structuredContent.version})
 assert.equal(done.structuredContent.version,q.version+1)
 const actual=cli('render.preview',{assetId:recipe.assetId}).result.data
 assert.deepEqual(image(actual).data,image(q.result.after).data)
 assert.equal(cli('render.preview',{assetId:recipe.sourceAssetId}).result.data,sourceBefore)
})
