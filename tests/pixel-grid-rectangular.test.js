import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,set} from '../core/raster.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from '../core/pixel-grid-refinement.js'
import {fixtures,stretched} from '../scripts/pro-reference-intelligence-h/grid/fixtures.mjs'
const [cottage,plant,mixed]=fixtures(),opt={includeRectangular:true}
test('both authored rectangular inputs opt in only; exact native RGBA and no source changes',()=>{
 for(const {native,source,scale:[x,y]} of [cottage,plant]){
  const bytes=Buffer.from(source.data)
  assert.equal(detectNativePixelGrid(source).status,'abstain')
  const r=detectNativePixelGrid(source,opt)
  assert.equal(r.status,'candidate')
  assert.equal(r.candidates[0].scale,x);assert.equal(r.candidates[0].scaleY,y)
  assert.deepEqual(unzoomExactPixelGrid(source,r.candidates[0]).image,native)
  assert.deepEqual(source.data,bytes)
 }
})
test('rectangular harmonic divisors are never hidden or chosen automatically',()=>{
 const source=stretched(cottage.native,4,6)
 assert.deepEqual(detectNativePixelGrid(source).candidates.map(c=>[c.scale,c.scaleY??c.scale]),[[2,2]])
 const all=detectNativePixelGrid(source,opt)
 assert.equal(all.status,'ambiguous')
 assert.deepEqual(new Set(all.candidates.map(c=>c.scale+'x'+(c.scaleY??c.scale))),new Set(['2x2','4x2','2x3','4x3','2x6','4x6']))
 assert.deepEqual(unzoomExactPixelGrid(source,all.candidates.find(c=>c.scale===4&&c.scaleY===6)).image,cottage.native)
})
test('mixed local sizes, source corruption, clipped blocks and one-axis enlargement refuse rectangular fit',()=>{
 assert.equal(detectNativePixelGrid(mixed.source,opt).status,'abstain')
 const bad=stretched(cottage.native,3,2,[0,0,0,0]);set(bad,7,7,[1,2,3,255])
 assert.equal(detectNativePixelGrid(bad,opt).status,'abstain')
 const exact=stretched(cottage.native,3,2,[0,0,0,0]),clipped=bitmap(exact.w-1,exact.h);blit(clipped,exact,0,0)
 assert.equal(detectNativePixelGrid(clipped,opt).status,'abstain')
 assert.equal(detectNativePixelGrid(stretched(cottage.native,1,3),opt).status,'abstain')
})
test('uniform partial alpha and transparent RGB canonicalization exact; false Y scale does not authorize',()=>{
 const n=structuredClone(plant.native);n.data=Buffer.from(n.data);const i=n.data.findIndex((v,k)=>k%4===3&&v===255);n.data[i]=128
 const source=stretched(n,3,2)
 for(let i=0;i<source.data.length;i+=4)if(!source.data[i+3])source.data.set([11,17,99,0],i)
 const r=detectNativePixelGrid(source,opt);assert.equal(r.evidence.partialAlphaPixels,6);assert.ok(r.evidence.transparentRgbCanonicalized)
 const c=r.candidates[0];assert.deepEqual(unzoomExactPixelGrid(source,c).image,n)
 assert.throws(()=>unzoomExactPixelGrid(source,{...c,scaleY:4}),/no longer/)
 assert.throws(()=>unzoomExactPixelGrid(source,{...c,scaleY:c.scale}),/different explicit/)
})
test('rectangular review, shape/provenance hash guard, no stale write, one Undo',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const old=e.store.load('woodland'),data=png(cottage.source).toString('base64')
 const r=call('pixel_refinement.grid_inspect',{data,includeRectangular:true}),candidate=r.result.candidates[0]
 const args={data,candidate,expectedVersion:r.version},p=call('pixel_refinement.grid_preview',args),save={...args,fingerprint:p.result.fingerprint}
 assert.deepEqual(e.store.load('woodland'),old)
 assert.equal(e.call('pixel_refinement.grid_create_copy',{...save,candidate:{...candidate,crop:{...candidate.crop,y:2}}}).ok,false)
 assert.equal(e.call('pixel_refinement.grid_create_copy',{...save,candidate:{...candidate,scaleY:3}}).ok,false)
 assert.equal(e.call('pixel_refinement.grid_create_copy',{...save,expectedVersion:r.version+1}).error.code,'CONFLICT')
 const saved=call('pixel_refinement.grid_create_copy',save)
 assert.deepEqual(JSON.parse(saved.result.asset.provenance).candidate,candidate)
 assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,p.result.data)
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,old.p)
})
test('actual compact lean MCP, SDK and CLI parity for rectangular review and editable copy',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-grid-rect-')),database=join(dir,'test.sqlite')
 const sdk=studio({database}),client=new Client({name:'rect-grid-qa',version:'1'})
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const data=png(plant.source).toString('base64'),env={...process.env,SPRITEFORGE_DB:database}
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const invoke=async(tool,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})}
  const output=[]
  for(let i=0;i<3;i++){
   const inspected=await sdk.call('pixel_refinement.grid_inspect',{data,includeRectangular:true})
   const args={data,candidate:inspected.result.candidates[0],expectedVersion:inspected.version}
   let p
   if(i===0)p=(await sdk.call('pixel_refinement.grid_preview',args)).result
   if(i===1)p=cli('pixel_refinement.grid_preview',args).result
   if(i===2){const r=await invoke('pixel_refinement.grid_preview',args);assert.ok(!r.isError,JSON.stringify(r.structuredContent));const images=r.content.filter(c=>c.type==='image');assert.equal(images.length,1);p={...r.structuredContent.result,data:images[0].data}}
   assert.deepEqual(decode(Buffer.from(p.data,'base64')),plant.native);output.push(p.data)
   const req={...args,fingerprint:p.fingerprint,name:'Rect parity '+i}
   const saved=i===0?await sdk.call('pixel_refinement.grid_create_copy',req):i===1?cli('pixel_refinement.grid_create_copy',req):(await invoke('pixel_refinement.grid_create_copy',req)).structuredContent
   assert.ok(saved.ok,JSON.stringify(saved.error))
   assert.equal((await sdk.call('render.preview',{assetId:saved.result.assetId})).result.data,p.data)
  }
  assert.ok(output.every(x=>x===output[0]))
 }finally{await client.close();sdk.close()}
})
