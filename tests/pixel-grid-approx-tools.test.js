import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
// This import permits focused standalone tests before core/index registration.
import '../core/pixel-grid-approx-tools.js'
import {studio} from '../sdk.js'
import {bitmap,set,color,decode,png} from '../core/raster.js'
import {digest} from '../core/store.js'
const prefix='pixel_refinement.approx_grid_'
const lines=['..aa.....','.abca....','aabbca...','a.scca..d','aaabbc.dd','.abbddddd','...dd.d..']
const colors={a:'#724d32',b:'#778a59',c:'#e1ad62',d:'#4a6c79',s:'#4a6c7980'}
function fixture(k=5){
 const native=bitmap(9,7),scaled=bitmap(9*k+3,7*k+5)
 for(let y=0;y<native.h;y++)for(let x=0;x<native.w;x++)if(lines[y][x]!=='.')set(native,x,y,color(colors[lines[y][x]]))
 for(let y=0;y<native.h*k;y++)for(let x=0;x<native.w*k;x++){
   const offset=(Math.floor(y/k)*native.w+Math.floor(x/k))*4
   scaled.data.set(native.data.subarray(offset,offset+4),((y+2)*scaled.w+x+1)*4)
 }
 set(scaled,2*k+2,3*k+3,[74,108,121,127])
 set(scaled,2*k+2,2*k+3,[115,78,51,255])
 return {native,scaled,data:png(scaled).toString('base64')}
}
test('approximate inspect and review are read-only, explicitly acknowledged copy is one Undo, exact provenance survives reopen',t=>{
 const engine=new Engine(':memory:');t.after(()=>engine.store.db.close())
 const call=(tool,o={})=>{const r=engine.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const {native,scaled,data}=fixture(),v=call('workspace.inspect').version,old=engine.store.load('woodland').p
 const inspect=call(prefix+'inspect',{data})
 assert.equal(inspect.result.status,'candidate')
 assert.equal(inspect.result.sourceSha256,digest(Buffer.from(data,'base64')))
 const candidate=inspect.result.candidates[0]
 const args={data,candidate,expectedVersion:v}
 assert.equal(engine.call(prefix+'preview',{data,candidate}).ok,false)
 const preview=call(prefix+'preview',args).result
 assert.equal(preview.loss.changedPixels,2)
 assert.equal(preview.loss.alphaChangedPixels,1)
 assert.equal(preview.lossy,true);assert.equal(preview.canonicalReconstructionExact,false)
 assert.deepEqual(decode(Buffer.from(preview.data,'base64')),native)
 assert.equal(preview.outputSha256,digest(native.data))
 assert.equal(call('workspace.inspect').version,v)
 const minimal={scale:candidate.scale,phaseX:candidate.phaseX,phaseY:candidate.phaseY,crop:candidate.crop}
 assert.equal(call(prefix+'preview',{...args,candidate:minimal}).result.fingerprint,preview.fingerprint)
 assert.equal(engine.call(prefix+'preview',{...args,candidate:{...candidate,loss:{...candidate.loss,changedPixels:0}}}).ok,false)
 const req={...args,fingerprint:preview.fingerprint,name:'Reviewed lossy fixture'}
 assert.equal(engine.call(prefix+'create_copy',req).ok,false)
 assert.equal(engine.call(prefix+'create_copy',{...req,acknowledgeLoss:false}).ok,false)
 assert.equal(engine.call(prefix+'create_copy',{...req,acknowledgeLoss:true,fingerprint:'0'.repeat(64)}).ok,false)
 const changed=bitmap(scaled.w,scaled.h);changed.data.set(scaled.data);set(changed,2,3,[1,2,3,0])
 // Encoded source byte identity is also covered, even when alpha=0 canonicalizes.
 const changedData=png(changed).toString('base64')
 assert.notEqual(changedData,data)
 assert.equal(engine.call(prefix+'create_copy',{...req,acknowledgeLoss:true,data:changedData}).ok,false)
 assert.equal(call('workspace.inspect').version,v)
 assert.deepEqual(engine.store.load('woodland').p,old)
 const saved=call(prefix+'create_copy',{...req,acknowledgeLoss:true}),assetId=saved.result.assetId
 assert.equal(saved.version,v+1);assert.equal(saved.result.asset.pixelScale,1)
 assert.equal(saved.result.asset.layers.length,1);assert.equal(saved.result.asset.status,'Draft')
 assert.equal(call('render.preview',{assetId}).result.data,preview.data)
 const prov=JSON.parse(saved.result.asset.provenance)
 assert.equal(prov.sourceSha256,preview.sourceSha256);assert.deepEqual(prov.loss,preview.loss)
 assert.equal(engine.call(prefix+'create_copy',{...req,acknowledgeLoss:true}).error.code,'CONFLICT')
 call('history.undo');assert.deepEqual(engine.store.load('woodland').p,old)
 call('history.redo');assert.equal(call('render.preview',{assetId}).result.data,preview.data)
 const project=call('project.export_file').result.data,opened=call('project.import_file',{data:project}).result.id
 assert.equal(call('render.preview',{projectId:opened,assetId}).result.data,preview.data)
 const archive=call('editable_asset.export',{assetId}).result.data
 assert.equal(call('editable_asset.preview',{data:archive}).result.data,preview.data)
})
test('locked project palette is reported never snapped; canonical input and actual JPEG orientation',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const {native,data}=fixture()
 call('style.update',{patch:{palette:['#000000'],locked:true}})
 const inspect=call(prefix+'inspect',{data}),candidate=inspect.result.candidates[0]
 const preview=call(prefix+'preview',{data,candidate,expectedVersion:inspect.version}).result
 assert.equal(preview.paletteLocked,true);assert.ok(preview.outsideProjectPalettePixels>0)
 assert.deepEqual(decode(Buffer.from(preview.data,'base64')),native)
 assert.match(e.call(prefix+'inspect',{data:'AB=='}).error.message,/canonical/)
 const jpeg=readFileSync(new URL('./fixtures/reference-potion-oriented.jpg',import.meta.url)).toString('base64')
 const j=call(prefix+'inspect',{data:jpeg}).result
 assert.equal(j.inputFormat,'jpeg');assert.equal(j.inputOrientation,6);assert.equal(j.status,'abstain')
})
test('SDK, CLI and compact lean MCP review exact same lossy PNG and editable copy',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-approx-grid-api-')),database=join(dir,'test.sqlite')
 const sdk=studio({database}),client=new Client({name:'approx-grid-qa',version:'1'})
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const {data}=fixture(),env={...process.env,SPRITEFORGE_DB:database}
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const invoke=async(tool,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})}
  const outputs=[]
  for(let i=0;i<3;i++){
   const inspected=await sdk.call(prefix+'inspect',{data})
   assert.ok(inspected.ok,inspected.error?.message)
   const args={data,candidate:inspected.result.candidates[0],expectedVersion:inspected.version}
   let p
   if(i===0)p=(await sdk.call(prefix+'preview',args)).result
   if(i===1)p=cli(prefix+'preview',args).result
   if(i===2){const r=await invoke(prefix+'preview',args);assert.ok(!r.isError,JSON.stringify(r.structuredContent));const images=r.content.filter(c=>c.type==='image');assert.equal(images.length,1);p={...r.structuredContent.result,data:images[0].data}}
   outputs.push({data:p.data,loss:p.loss})
   const req={...args,fingerprint:p.fingerprint,name:'Approx parity '+i,acknowledgeLoss:true}
   const done=i===0?await sdk.call(prefix+'create_copy',req):i===1?cli(prefix+'create_copy',req):(await invoke(prefix+'create_copy',req)).structuredContent
   assert.ok(done.ok,JSON.stringify(done.error))
   assert.equal((await sdk.call('render.preview',{assetId:done.result.assetId})).result.data,p.data)
  }
  assert.ok(outputs.every(p=>p.data===outputs[0].data&&JSON.stringify(p.loss)===JSON.stringify(outputs[0].loss)))
 }finally{await client.close();sdk.close()}
})
