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
import {bitmap,decode,png,set} from '../core/raster.js'
import {fixture,geometry} from '../scripts/reference-region-h-fixture.mjs'
const go=(e,t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
const p64=im=>png(im).toString('base64'),image=s=>decode(Buffer.from(s,'base64'))
const count=im=>im.data.filter((v,i)=>i%4===3&&v===255).length
function assertMask(data,truth){const got=image(data);assert.equal(got.data.length,truth.data.length);for(let i=3;i<got.data.length;i+=4)assert.equal(got.data[i],truth.data[i]);}
function setup(e,f=fixture()){
 const a=go(e,'image.import',{name:'Native crank mechanism',png:p64(f.source)}).result.asset
 const base={assetId:a.id,layerId:a.layers[0].id},selection=go(e,'selection.create_mask',{assetId:a.id,mode:'rectangle',...geometry.roi})
 return {...base,x:geometry.anchor[0],y:geometry.anchor[1],withinSelection:true,expectedVersion:selection.version}
}
function shape(e,args){return go(e,'reference_part.preview',{...args,connectivity:'silhouette'}).result}
test('original multi-tone gear: old color and ROI routes miss or overselect; explicit ROI silhouette exact editable separation, Undo, protected and portable',()=>{
 const e=new Engine(':memory:');try{
  const f=fixture(),a=setup(e,f)
  const global=go(e,'material_regions.preview',{assetId:a.assetId,layerId:a.layerId,mode:'connected'}).result
  assert.equal(global.regions[0].pixels,578)
  const legacy=go(e,'reference_part.preview',a).result;assert.equal(legacy.candidate.pixels,33)
  const capturedROI=go(e,'reference_component.capture_selection',{assetId:a.assetId,layerId:a.layerId,expectedVersion:a.expectedVersion}).result;assert.equal(capturedROI.pixels,325)
  // Protect the unrelated bolt; source ROI still covers it but shape does not.
  go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:5,y:32,width:4,height:3})
  go(e,'protected_regions.save',{assetId:a.assetId,name:'Do not extract loose bolt'})
  const selection=go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',...geometry.roi}),req={...a,expectedVersion:selection.version,connectivity:'silhouette'}
  const review=go(e,'reference_part.preview',req)
  assert.equal(review.version,selection.version);assert.equal(review.result.candidate.pixels,f.counts.gear)
  assert.equal(review.result.candidate.material,'unknown');assert.equal(review.result.candidate.evidence,'none');assert.equal(review.result.candidate.colorFamily,null)
  assertMask(review.result.mask,f.gear)
  const selected=go(e,'reference_part.select',{...req,fingerprint:review.result.fingerprint});assert.equal(selected.version,review.version+1);assert.equal(go(e,'render.preview',{assetId:a.assetId}).result.data,p64(f.source))
  const first=go(e,'reference_component.capture_selection',{assetId:a.assetId,layerId:a.layerId,expectedVersion:selected.version}).result
  assertMask(first.data,f.gear)
  const frameROI=go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:29,y:6,width:19,height:33})
  const frameReq={...req,x:41,y:23,expectedVersion:frameROI.version},frame=go(e,'reference_part.preview',frameReq).result
  assert.equal(frame.status,'candidate');assert.equal(frame.candidate.pixels,f.counts.frame);assertMask(frame.mask,f.frame)
  const secondSel=go(e,'reference_part.select',{...frameReq,fingerprint:frame.fingerprint})
  const second=go(e,'reference_component.capture_selection',{assetId:a.assetId,layerId:a.layerId,expectedVersion:secondSel.version}).result
  assert.equal(first.sourceFingerprint,second.sourceFingerprint);assertMask(second.data,f.frame)
  const args={assetId:a.assetId,layerId:a.layerId,expectedVersion:secondSel.version,parts:[{name:'Gear',mask:first.data,sourceFingerprint:first.sourceFingerprint},{name:'Frame',mask:second.data,sourceFingerprint:second.sourceFingerprint}]}
  const preview=go(e,'reference_component.multi_preview',args)
  assert.equal(preview.result.residualPixels,12);assert.equal(preview.result.selectedPixels,578)
  const saved=go(e,'reference_component.multi_apply',{...args,fingerprint:preview.result.fingerprint})
  assert.equal(saved.version,secondSel.version+1)
  const copy=saved.result.assetId
  assert.equal(go(e,'render.preview',{assetId:copy}).result.data,p64(f.source))
  for(const [i,p]of saved.result.parts.entries())assert.equal(go(e,'render.preview',{assetId:copy,layerId:p.layerId}).result.data,p64([f.gear,f.frame][i]))
  assert.equal(go(e,'render.preview',{assetId:copy,layerId:saved.result.residualLayerId}).result.data,p64(f.bolt))
  // The exact saved protection PNG stays valid on both source and duplicate.
  for(const assetId of [a.assetId,copy])assert.equal(go(e,'protected_regions.list',{assetId}).result.regions.length,1)
  assert.equal(go(e,'protected_regions.preview',{assetId:a.assetId}).result.data,go(e,'protected_regions.preview',{assetId:copy}).result.data)
  const arch=go(e,'project.export_file').result.data,projectId=go(e,'project.import_file',{data:arch}).result.id
  for(const assetId of [a.assetId,copy])assert.equal(go(e,'render.preview',{projectId,assetId}).result.data,p64(f.source))
  for(const [i,p]of saved.result.parts.entries())assert.equal(go(e,'render.preview',{projectId,assetId:copy,layerId:p.layerId}).result.data,p64([f.gear,f.frame][i]))
  assert.equal(go(e,'protected_regions.preview',{projectId,assetId:copy}).result.data,go(e,'protected_regions.preview',{assetId:copy}).result.data)
  go(e,'history.undo');assert.equal(e.call('asset.inspect',{assetId:copy}).ok,false);assert.equal(go(e,'render.preview',{assetId:a.assetId}).result.data,p64(f.source))
 }finally{e.store.db.close()}
})
test('ROI shape never guesses disconnected, protected, partial, broad, or incompatible targets; stale reviews cannot select',()=>{
 const e=new Engine(':memory:');try{
  const a=setup(e),r=shape(e,a)
  assert.equal(r.status,'candidate');assert.equal(r.candidate.pixels,313)
  assert.equal(e.call('reference_part.preview',{...a,connectivity:'silhouette',withinSelection:false}).ok,false)
  for(const incompatible of [{useExamples:true},{additionalAnchors:[[5,5]]},{addColors:['#aaac9c']},{brushCorrections:[{mode:'add',points:[[1,1]]}]}])
    assert.equal(e.call('reference_part.preview',{...a,connectivity:'silhouette',...incompatible}).ok,false)
  const outside=shape(e,{...a,x:41,y:23});assert.equal(outside.reason,'outside-selection')
  // Bolt mark is disconnected and does not change shape; connected negative mark vetoes.
  assert.equal(shape(e,{...a,exclude:geometry.exclude}).candidate.pixels,313)
  assert.equal(shape(e,{...a,exclude:[16,8]}).reason,'excluded-reachable')
  const broad=go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:0,y:0,width:48,height:40})
  assert.equal(shape(e,{...a,expectedVersion:broad.version}).reason,'broad-region')
  assert.equal(e.call('reference_part.select',{...a,expectedVersion:broad.version,connectivity:'silhouette',fingerprint:r.fingerprint}).error.code,'CONFLICT')
  // Protection on a true gear pixel rejects the candidate as a whole.
  go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:16,y:16,width:1,height:1})
  go(e,'protected_regions.save',{assetId:a.assetId,name:'Gear guard'})
  const sel=go(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',...geometry.roi})
  assert.equal(shape(e,{...a,expectedVersion:sel.version}).reason,'protected-boundary')
 }finally{e.store.db.close()}
 const e2=new Engine(':memory:');try{
  const f=fixture();set(f.source,16,8,[207,135,74,128]);const a=setup(e2,f)
  assert.equal(shape(e2,a).reason,'ambiguous-neighbor')
 }finally{e2.store.db.close()}
})
test('explicit silhouette preview has SDK CLI and compact lean MCP exact image/mask/structured parity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-roi-h-')),database=join(dir,'fixture.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'roi-silhouette-h',version:'1'})
 try{
  const a={...setup(e),connectivity:'silhouette'},result=go(e,'reference_part.preview',a).result
  assert.deepEqual((await sdk.call('reference_part.preview',a)).result,result)
  const env={...process.env,SPRITEFORGE_DB:database},cli=spawnSync(process.execPath,['cli.js','reference_part.preview',JSON.stringify(a)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,result)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...args}=a,remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_part.preview',args,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error));const ims=remote.content.filter(c=>c.type==='image')
  assert.deepEqual(ims.map(i=>i.data),[result.data,result.mask]);assert.deepEqual({...remote.structuredContent.result,data:ims[0].data,mask:ims[1].data},result)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
