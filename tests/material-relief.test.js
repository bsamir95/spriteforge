import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { color,decode,get } from '../core/raster.js'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
const ramp=['#443c3b','#69584e','#917d6e','#b8a088','#dfc79f'],base=ramp[2],other='#486a65',palette=[...ramp,other]
const decode64=data=>decode(Buffer.from(data,'base64'))
const guideBytes=(w,h,fn)=>{
 const out=Buffer.alloc(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const v=fn(x,y),at=(y*w+x)*4
   if(v!==null)out.set([v,v,v,255],at)
 }
 return out.toString('base64')
}
async function fixture(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 await call('style.update',{patch:{locked:true,palette}})
 const target=await call('asset.create',{name:'Native carved stone',width:12,height:10})
 const assetId=target.assetId,layerId=target.asset.layers[0].id,ref={assetId,layerId}
 await call('draw.stroke',{...ref,kind:'rectangle',filled:true,points:[[1,1],[10,8]],color:base})
 const guide=await call('asset.create',{name:'Authored height guide',width:12,height:10})
 const guideAssetId=guide.assetId,guideLayerId=guide.asset.layers[0].id
 const height=async(fn)=>call('canvas.write_region',{assetId:guideAssetId,layerId:guideLayerId,x:0,y:0,width:12,height:10,rgba:guideBytes(12,10,fn)})
 await height((x,y)=>x*20)
 const select=async()=>call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:10,height:8})
 await select()
 const recipe={...ref,guideAssetId,guideLayerId,baseColors:[base],ramp,light:'left',depth:8,maxSteps:2,threshold:8}
 const preview=args=>app.call('material_relief.preview',{...recipe,...args})
 const apply=(q,args={})=>app.call('material_relief.apply',{...recipe,...args,fingerprint:q.result.fingerprint,expectedVersion:q.version})
 const read=async(id=assetId)=>decode64((await call('render.preview',{assetId:id})).data)
 const version=async()=>(await app.call('workspace.inspect')).version
 return {app,call,ref,recipe,preview,apply,read,height,select,version,guideAssetId,guideLayerId}
}

test('explicit native slope gives opposite physically quantized directional relief, flat edges unchanged and exact preview/apply',async t=>{
 const f=await fixture(t),{preview,apply,read,call,guideAssetId,version}=f
 const old=await read(),guideOld=await read(guideAssetId),v=await version()
 const left=await preview(),right=await preview({light:'right'})
 assert.equal(left.version,v);assert.equal(await version(),v)
 assert.deepEqual(decode64(left.result.before).data,old.data)
 assert.deepEqual((await read()).data,old.data)
 const a=decode64(left.result.after),b=decode64(right.result.after),m=decode64(left.result.changedMask)
 // Independent slope: dx=(40/510)*8=0.62745, left-facing normal.
 // N dot L=(1+dx)/sqrt(2*(1+dx²))≈0.974 vs flat≈0.707.
 // normalized light response >0.54, so maxSteps=2 gives +2 indices.
 assert.deepEqual(get(a,5,4),color(ramp[4]))
 assert.deepEqual(get(b,5,4),color(ramp[0]))
 // At x=1 and x=10 one opposite sample belongs to background. No
 // invented boundary normal; constant-y guide means those pixels stay flat.
 assert.deepEqual(get(a,1,4),color(base))
 assert.deepEqual(get(a,10,4),color(base))
 assert.equal(left.result.metrics.lightenedPixels,64)
 assert.equal(right.result.metrics.darkenedPixels,64)
 assert.equal(left.result.metrics.changedPixels,64)
 for(let i=0;i<a.data.length;i+=4){
   assert.equal(a.data[i+3],old.data[i+3])
   assert.equal(m.data[i+3],a.data.readUInt32BE(i)!==old.data.readUInt32BE(i)?255:0)
 }
 const done=await apply(left)
 assert.equal(done.version,v+1)
 assert.deepEqual((await read()).data,a.data)
 assert.deepEqual((await read(guideAssetId)).data,guideOld.data)
 await call('history.undo')
 assert.deepEqual((await read()).data,old.data)
 await call('history.redo')
 assert.deepEqual((await read()).data,a.data)
})
test('flat or unresolved guide slopes make no invented texture, selection boundaries and radius holes are respected',async t=>{
 const f=await fixture(t),{height,preview,apply,read,call,ref,version}=f
 await height(()=>128)
 const original=await read(),v=await version(),flat=await preview()
 assert.equal(flat.result.changed,false);assert.equal(flat.result.metrics.flatPixels,80)
 assert.deepEqual(decode64(flat.result.after).data,original.data)
 await assert.rejects(()=>apply(flat),/No selected/)
 assert.equal(await version(),v)
 // Radius=2 must not leap through a transparent guide pixel at x=4.
 await height((x,y)=>x===4?null:x*20)
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:5,y:3,width:3,height:3})
 const q=await preview({radius:2,maxSteps:1})
 const after=decode64(q.result.after)
 assert.deepEqual(get(after,5,4),color(base))
 assert.deepEqual(get(after,6,4),color(base))
 assert.deepEqual(get(after,7,4),color(ramp[3]),'sample across selection edge is valid geometry, not a fake boundary')
 for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++)
  if(x<5||x>7||y<3||y>5)assert.deepEqual(get(after,x,y),get(original,x,y))
})
test('exact target material, protection, upper cover and partial alpha remain unchanged',async t=>{
 const f=await fixture(t),{call,ref,preview,read,select}=f
 await call('draw.set_pixel',{...ref,x:3,y:5,color:other})
 await call('canvas.write_region',{...ref,x:4,y:5,width:1,height:1,rgba:Buffer.from([...color(base).slice(0,3),128]).toString('base64')})
 await call('draw.stroke',{...ref,kind:'eraser',points:[[6,5]]})
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:7,y:5,width:1,height:1})
 await call('protected_regions.save',{assetId:ref.assetId,name:'Keep stone mark'})
 await select()
 const top=await call('layer.create',{assetId:ref.assetId,name:'Covering layer'})
 await call('draw.set_pixel',{assetId:ref.assetId,layerId:top.layerId,x:8,y:5,color:base})
 await call('layer.update',{assetId:ref.assetId,layerId:top.layerId,patch:{opacity:.5}})
 const before=await read(),q=await preview({maxSteps:1}),after=decode64(q.result.after),mask=decode64(q.result.changedMask)
 assert.ok(q.result.metrics.changedPixels>0)
 assert.equal(q.result.metrics.protectedPixels,1)
 assert.equal(q.result.metrics.coveredPixels,1)
 for(const x of [3,4,6,7,8]){
  assert.deepEqual(get(after,x,5),get(before,x,5))
  assert.equal(get(mask,x,5)[3],0)
 }
 for(let i=0;i<before.data.length;i+=4){
  assert.equal(before.data[i+3],after.data[i+3])
  if(before.data.readUInt32BE(i)!==after.data.readUInt32BE(i)){
    assert.deepEqual([...before.data.subarray(i,i+4)],color(base))
    const key=after.data.readUIntBE(i,3).toString(16).padStart(6,'0')
    assert.ok(ramp.includes('#'+key))
  }
 }
})
test('strict guide geometry, ordered project ramps, canonical lighting and stale review are atomic',async t=>{
 const f=await fixture(t),{call,app,ref,recipe,preview,apply,read,version,guideAssetId,guideLayerId}=f
 const v=await version(),before=await read()
 for(const args of [
  {ramp:[ramp[4],ramp[2],ramp[0]]},{baseColors:[other]},{ramp:[ramp[0],ramp[1],ramp[2],'#ffffff']},
  {lightSource:'project'},{ramp:undefined,projectMaterial:'wood'},
  {guideAssetId:ref.assetId,guideLayerId:ref.layerId},
 ])await assert.rejects(()=>preview(args))
 assert.equal(await version(),v);assert.deepEqual((await read()).data,before.data)
 const q=await preview()
 await assert.rejects(()=>apply(q,{light:'right'}),/changed; preview again/)
 assert.equal(await version(),v)
 await call('canvas.write_region',{assetId:guideAssetId,layerId:guideLayerId,x:2,y:2,width:1,height:1,rgba:Buffer.from([127,120,127,255]).toString('base64')})
 await assert.rejects(()=>preview(),/grayscale/)
 await call('canvas.write_region',{assetId:guideAssetId,layerId:guideLayerId,x:2,y:2,width:1,height:1,rgba:Buffer.from([127,127,127,128]).toString('base64')})
 await assert.rejects(()=>preview(),/fully opaque/)
 await f.height((x,y)=>x*20)
 const small=await call('asset.create',{name:'Wrong-size guide',width:8,height:8})
 await assert.rejects(()=>preview({guideAssetId:small.assetId,guideLayerId:small.asset.layers[0].id}),/exact target canvas/)
 await call('style.update',{patch:{lighting:'Upper right',materials:{stone:ramp.slice(0,4)}}})
 const fromProject=await preview({ramp:undefined,projectMaterial:'stone',lightSource:'project',light:undefined})
 assert.equal(fromProject.result.effectiveLight,'top-right')
 assert.deepEqual(fromProject.result.resolvedRamp,ramp.slice(0,4))
 await call('style.update',{patch:{lighting:'dramatic diffuse'}})
 await assert.rejects(()=>preview({ramp:undefined,projectMaterial:'stone',lightSource:'project',light:undefined}),/Unsupported project light/)
 assert.deepEqual((await read()).data,before.data)
})
test('same-asset authored hidden guide stays editable and unchanged, visible guide is rejected',async t=>{
 const f=await fixture(t),{call,ref,recipe,preview,apply,read,version}=f
 const g=await call('layer.create',{assetId:ref.assetId,name:'Height data'})
 await call('canvas.write_region',{assetId:ref.assetId,layerId:g.layerId,x:0,y:0,width:12,height:10,rgba:guideBytes(12,10,x=>x*20)})
 const args={guideAssetId:ref.assetId,guideLayerId:g.layerId}
 await assert.rejects(()=>preview(args),/Hide/)
 await call('layer.update',{assetId:ref.assetId,layerId:g.layerId,patch:{visible:false}})
 const before=await call('asset.inspect',{assetId:ref.assetId}),q=await preview(args)
 assert.ok(q.result.changed)
 const v=await version(),done=await apply(q,args)
 assert.equal(done.version,v+1)
 const after=await call('asset.inspect',{assetId:ref.assetId})
 assert.deepEqual(after.asset.layers.find(l=>l.id===g.layerId),before.asset.layers.find(l=>l.id===g.layerId))
 assert.deepEqual((await read()).data,decode64(q.result.after).data)
})
test('SDK, CLI and compact-lean MCP share exact native relief preview and reviewed commit',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'sf-relief-'))
 const database=join(dir,'studio.sqlite'),f=await fixture(t,database),{app,recipe,preview,read,guideAssetId}=f
 let client; t.after(async()=>{try{await client?.close()}finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}})
 const q=await preview(),guideBefore=await read(guideAssetId)
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database}}));assert.ok(r.ok,r.error?.message);return r}
 const cp=cli('material_relief.preview',recipe)
 assert.equal(cp.version,q.version);assert.equal(cp.result.after,q.result.after);assert.equal(cp.result.fingerprint,q.result.fingerprint)
 client=new Client({name:'material-relief-transport-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:database}}))
 const invoke=async(tool,params)=>{const {expectedVersion,...args}=params;const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const mp=await invoke('material_relief.preview',recipe),p=mp.structuredContent.result,images=mp.content.filter(c=>c.type==='image')
 assert.equal(p.fingerprint,q.result.fingerprint)
 for(const [i,k] of ['before','after','changedMask'].entries())assert.equal(p[k]??images[i]?.data,q.result[k])
 const done=await invoke('material_relief.apply',{...recipe,fingerprint:p.fingerprint,expectedVersion:mp.structuredContent.version})
 assert.equal(done.structuredContent.version,q.version+1)
 assert.deepEqual(decode64(cli('render.preview',{assetId:recipe.assetId}).result.data).data,decode64(q.result.after).data)
 assert.deepEqual((await read(guideAssetId)).data,guideBefore.data)
})
