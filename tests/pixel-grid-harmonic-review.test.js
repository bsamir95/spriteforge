import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {decode,png,bitmap,get,set} from '../core/raster.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from '../core/pixel-grid-refinement.js'
import {detectApproximatePixelGrid,unzoomApproximatePixelGrid} from '../core/pixel-grid-approx.js'
import {fixtures,harmonicFixture} from '../scripts/reference-06-readiness/harmonic-grid-fixtures.js'
const prefix='pixel_refinement.approx_grid_'
test('four diverse original native shapes: default exact-first unchanged, explicit reviewed coarser harmonic recovers known original RGBA',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const spec of fixtures){
  const {a,sourceData,native,input,data}=await harmonicFixture(app,spec)
  const exact=detectNativePixelGrid(input)
  assert.deepEqual(exact.candidates.map(c=>c.scale),[2],spec.name)
  const lossless=unzoomExactPixelGrid(input,exact.candidates[0])
  assert.ok(lossless.canonicalReconstructionExact)
  assert.equal(lossless.image.w,native.w*2)
  assert.equal(detectApproximatePixelGrid(input).reason,'exact-grid-available')
  const old=await app.call(prefix+'inspect',{data})
  assert.equal(old.result.reason,'exact-grid-available');assert.deepEqual(old.result.candidates,[])
  const inspected=await app.call(prefix+'inspect',{data,includeExactAlternatives:true})
  assert.equal(inspected.version,old.version)
  assert.equal(inspected.result.status,'ambiguous')
  assert.equal(inspected.result.reason,'exact-and-approximate-grid-scales')
  assert.deepEqual(inspected.result.exactGridScales,[2])
  const [candidate]=inspected.result.candidates
  assert.equal(candidate.scale,4);assert.deepEqual(candidate.exactAlternativeScales,[2])
  assert.equal(candidate.loss.changedPixels,4);assert.equal(candidate.loss.alphaChangedPixels,0)
  const args={data,candidate,expectedVersion:inspected.version,includeExactAlternatives:true}
  await assert.rejects(()=>app.call(prefix+'preview',{...args,includeExactAlternatives:false}),/no longer/)
  await assert.rejects(()=>app.call(prefix+'preview',{...args,candidate:{...candidate,exactAlternativeScales:[3]}}),/no longer/)
  const pv=await app.call(prefix+'preview',args)
  assert.deepEqual(decode(Buffer.from(pv.result.data,'base64')),native)
  assert.equal(pv.result.loss.changedPixels,4);assert.equal(pv.result.lossy,true)
  assert.equal((await app.call('workspace.inspect')).version,old.version)
  await assert.rejects(()=>app.call(prefix+'create_copy',{...args,fingerprint:pv.result.fingerprint,name:'No explicit loss'}))
  // Same canonical RGBA but different source bytes still stale.
  const tampered=bitmap(input.w,input.h);tampered.data.set(input.data);set(tampered,0,0,[20,30,40,0])
  await assert.rejects(()=>app.call(prefix+'create_copy',{...args,data:png(tampered).toString('base64'),fingerprint:pv.result.fingerprint,acknowledgeLoss:true}),/changed/)
  const made=await app.call(prefix+'create_copy',{...args,fingerprint:pv.result.fingerprint,acknowledgeLoss:true})
  assert.equal(made.version,old.version+1);const id=made.result.assetId
  assert.equal((await app.call('render.preview',{assetId:id})).result.data,pv.result.data)
  assert.equal((await app.call('render.preview',{assetId:a})).result.data,sourceData)
  const provenance=JSON.parse(made.result.asset.provenance)
  assert.deepEqual(provenance.candidate.exactAlternativeScales,[2])
  const archive=await app.call('editable_asset.export',{assetId:id})
  await app.call('history.undo');await assert.rejects(()=>app.call('asset.inspect',{assetId:id}))
  assert.equal((await app.call('editable_asset.preview',{data:archive.result.data})).result.data,pv.result.data)
 }
})
test('exact source remains abstained, unresolved 2×2-vote tie refuses lossy alternate',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const clean=await harmonicFixture(app,fixtures[1],{corrupt:false})
 assert.equal(detectApproximatePixelGrid(clean.input,{includeExactAlternatives:true}).reason,'exact-grid-available')
 const tie=await harmonicFixture(app,fixtures[3],{tie:true})
 const r=detectApproximatePixelGrid(tie.input,{includeExactAlternatives:true})
 assert.equal(r.status,'abstain');assert.deepEqual(r.candidates,[])
})
test('opt-in harmonic inspect/preview agree through actual SDK, CLI and compact lean MCP',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {spawnSync}=await import('node:child_process')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-harmonic-grid-')),database=join(dir,'test.sqlite')
 const app=studio({database}),client=new Client({name:'harmonic-grid-review-qa',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 try{
  const {data,native}=await harmonicFixture(app,fixtures[2]),inspectArgs={data,includeExactAlternatives:true}
  const i=await app.call(prefix+'inspect',inspectArgs)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  // JSON for native images can exceed Windows' process command-line length.
  // Exercise the existing bounded stdin transport with the identical payload.
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,'-'],{input:JSON.stringify(args),encoding:'utf8',env,maxBuffer:4e6});assert.ifError(r.error);assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const mcp=async(tool,args)=>{const {expectedVersion,...rest}=args;const m=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}});assert.ok(!m.isError,JSON.stringify(m.structuredContent));return m}
  assert.deepEqual(cli(prefix+'inspect',inspectArgs).result,i.result)
  assert.deepEqual((await mcp(prefix+'inspect',inspectArgs)).structuredContent.result,i.result)
  const req={...inspectArgs,candidate:i.result.candidates[0],expectedVersion:i.version}
  const p=(await app.call(prefix+'preview',req)).result,cp=cli(prefix+'preview',req).result,mp=await mcp(prefix+'preview',req)
  assert.deepEqual(cp,p)
  assert.deepEqual(mp.structuredContent.result.loss,p.loss)
  assert.deepEqual(mp.structuredContent.result.candidate,p.candidate)
  assert.equal(mp.structuredContent.result.fingerprint,p.fingerprint)
  assert.equal(mp.content.find(c=>c.type==='image').data,p.data)
  assert.deepEqual(decode(Buffer.from(p.data,'base64')),native)
 }finally{await client.close();app.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})
