import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,set,color,decode,png} from '../core/raster.js'
import {digest} from '../core/store.js'
const lines=['..aa.....','.abca....','aabbca...','a.bcca..d','aaabbc.dd','.abbddddd','...dd.d..']
const colors={a:'#724d32',b:'#778a59',c:'#e1ad62',d:'#4a6c7980'}
function fixture(k=4){
 const native=bitmap(9,7),scaled=bitmap(9*k+3,7*k+5)
 for(let y=0;y<native.h;y++)for(let x=0;x<native.w;x++)if(lines[y][x]!=='.')set(native,x,y,color(colors[lines[y][x]]))
 for(let y=0;y<native.h*k;y++)for(let x=0;x<native.w*k;x++){
   const offset=(Math.floor(y/k)*native.w+Math.floor(x/k))*4
   scaled.data.set(native.data.subarray(offset,offset+4),((y+2)*scaled.w+x+1)*4)
 }
 return {native,scaled,data:png(scaled).toString('base64')}
}
test('reviewed exact grid public copy is editable, atomic, source unchanged, and survives portable reopen',t=>{
 const engine=new Engine(':memory:');t.after(()=>engine.store.db.close())
 const call=(tool,o={})=>{const r=engine.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const {native,scaled,data}=fixture(),v=ver(),old=engine.store.load('woodland').p
 const review=call('pixel_refinement.grid_inspect',{data})
 assert.equal(review.result.status,'ambiguous');assert.deepEqual(review.result.candidates.map(c=>c.scale),[4,2])
 assert.equal(ver(),v);assert.deepEqual(engine.store.load('woodland').p,old)
 const candidate=review.result.candidates[0]
 assert.equal(engine.call('pixel_refinement.grid_preview',{data,expectedVersion:v}).ok,false)
 const p=call('pixel_refinement.grid_preview',{data,candidate,expectedVersion:v})
 assert.equal(p.result.canonicalReconstructionExact,true)
 assert.deepEqual(decode(Buffer.from(p.result.data,'base64')),native)
 assert.equal(p.result.outputSha256,digest(native.data));assert.equal(p.result.sourceSha256,digest(Buffer.from(data,'base64')))
 assert.equal(ver(),v);assert.deepEqual(engine.store.load('woodland').p,old)
 const a={data,candidate,expectedVersion:v,fingerprint:p.result.fingerprint,name:'Recovered fixture'}
 const fail=engine.call('pixel_refinement.grid_create_copy',{...a,candidate:{...candidate,crop:{...candidate.crop,x:candidate.crop.x+1}}})
 assert.equal(fail.ok,false)
 assert.equal(engine.call('pixel_refinement.grid_create_copy',{...a,fingerprint:'0'.repeat(64)}).ok,false)
 const originalBytes=Buffer.from(data,'base64')
 // New bytes with a corrupted native block must not authorize the reviewed output.
 set(scaled,2,3,[1,2,3,255])
 assert.equal(engine.call('pixel_refinement.grid_create_copy',{...a,data:png(scaled).toString('base64')}).ok,false)
 assert.equal(ver(),v);assert.deepEqual(engine.store.load('woodland').p,old)
 const saved=call('pixel_refinement.grid_create_copy',a),assetId=saved.result.assetId
 assert.equal(saved.version,v+1);assert.equal(saved.result.asset.pixelScale,1)
 assert.equal(saved.result.asset.layers.length,1)
 assert.equal(call('render.preview',{assetId}).result.data,p.result.data)
 assert.equal(JSON.parse(saved.result.asset.provenance).sourceSha256,digest(originalBytes))
 assert.equal(engine.call('pixel_refinement.grid_create_copy',a).error.code,'CONFLICT')
 call('history.undo');assert.deepEqual(engine.store.load('woodland').p,old)
 call('history.redo');assert.equal(call('render.preview',{assetId}).result.data,p.result.data)
 const project=call('project.export_file').result.data,opened=call('project.import_file',{data:project}).result.id
 assert.equal(call('render.preview',{projectId:opened,assetId}).result.data,p.result.data)
 const archive=call('editable_asset.export',{assetId}).result.data
 assert.equal(call('editable_asset.preview',{data:archive}).result.data,p.result.data)
})
test('JPEG abstention, explicit crop tampering, locked palette diagnostics and canonical data encoding',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const jpeg=readFileSync(new URL('./fixtures/reference-potion-oriented.jpg',import.meta.url)).toString('base64')
 const r=call('pixel_refinement.grid_inspect',{data:jpeg})
 assert.equal(r.result.status,'abstain');assert.equal(r.result.inputFormat,'jpeg');assert.equal(r.result.inputOrientation,6)
 const {data,native}=fixture(3)
 call('style.update',{patch:{palette:['#000000'],locked:true}})
 const inspect=call('pixel_refinement.grid_inspect',{data})
 const candidate=inspect.result.candidates[0]
 const p=call('pixel_refinement.grid_preview',{data,candidate,expectedVersion:inspect.version})
 assert.equal(p.result.paletteLocked,true);assert.ok(p.result.outsideProjectPalettePixels>0)
 assert.deepEqual(decode(Buffer.from(p.result.data,'base64')),native)
 assert.match(e.call('pixel_refinement.grid_inspect',{data:'AB=='}).error.message,/canonical/)
})
test('actual SDK, CLI and compact lean MCP produce identical recovered PNG and reviewed create copy',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-grid-api-')),database=join(dir,'test.sqlite')
 const sdk=studio({database}),client=new Client({name:'grid-refinement-qa',version:'1'})
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const {data}=fixture(3),env={...process.env,SPRITEFORGE_DB:database}
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const invoke=async(tool,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})}
  const outputs=[]
  for(let i=0;i<3;i++){
   const inspected=(await sdk.call('pixel_refinement.grid_inspect',{data}))
   const args={data,candidate:inspected.result.candidates[0],expectedVersion:inspected.version}
   let p
   if(i===0)p=(await sdk.call('pixel_refinement.grid_preview',args)).result
   if(i===1)p=cli('pixel_refinement.grid_preview',args).result
   if(i===2){const r=await invoke('pixel_refinement.grid_preview',args);assert.ok(!r.isError,JSON.stringify(r.structuredContent));const images=r.content.filter(c=>c.type==='image');assert.equal(images.length,1);p={...r.structuredContent.result,data:images[0].data}}
   outputs.push(p.data)
   const req={...args,fingerprint:p.fingerprint,name:'Parity '+i}
   const done=i===0?await sdk.call('pixel_refinement.grid_create_copy',req):i===1?cli('pixel_refinement.grid_create_copy',req):(await invoke('pixel_refinement.grid_create_copy',req)).structuredContent
   assert.ok(done.ok,JSON.stringify(done.error))
   assert.equal((await sdk.call('render.preview',{assetId:done.result.assetId})).result.data,p.data)
  }
  assert.ok(outputs.every(p=>p===outputs[0]))
 }finally{await client.close();sdk.close()}
})

