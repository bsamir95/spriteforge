import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {studio} from '../sdk.js'
import {bitmap,decode,get,png,resize,set} from '../core/raster.js'
import {fixture} from '../scripts/python-detail-preservation/pilot.js'
import {buildDetailPacket,pythonDetailEvidence,validateDetailEvidence,reviewMajority,prepareDetailCopy} from '../scripts/python-detail-preservation/detail-recovery.js'
const python=process.env.SPRITEFORGE_TEST_PYTHON,enabled=Boolean(python)&&spawnSync(python,['--version']).status===0
const opted={skip:enabled?false:'set SPRITEFORGE_TEST_PYTHON to opt into optional Python tests'}
async function setup(app,kind='oak'){
 const f=fixture(kind)
 await app.call('style.update',{patch:{locked:true,palette:f.palette}})
 const r=await reviewMajority(app,{sourcePng:f.sourcePng,scale:5}),baselineAssetId=await r.createMajority()
 return {f,r,input:{sourcePng:f.sourcePng,scale:5,baselineAssetId,marks:f.marks,python}}
}
const render=async(app,assetId)=>decode(Buffer.from((await app.call('render.preview',{assetId})).result.data,'base64'))
test('3 original native assets with controlled corruption: explicit surviving detail recovered exactly, noise not promoted; one Undo and portable exact',opted,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const kind of ['oak','rock','copper']){
  const {f,r,input}=await setup(app,kind),before=Buffer.from(f.sourcePng)
  assert.notDeepEqual(r.majority.data,f.truth.data);assert.notDeepEqual(f.nearest.data,f.truth.data)
  const p=await prepareDetailCopy(app,input)
  assert.deepEqual(p.edits.map(e=>e.slice(4)),[[14,11],[14,11]])
  const candidate=await p.commit()
  assert.deepEqual(candidate.after.data,f.truth.data)
  assert.deepEqual(await render(app,input.baselineAssetId),r.majority)
  assert.deepEqual(f.sourcePng,before)
  const archive=(await app.call('editable_asset.export',{assetId:candidate.assetId})).result.data
  await app.call('history.undo')
  await assert.rejects(()=>app.call('asset.inspect',{assetId:candidate.assetId}))
  assert.deepEqual(await render(app,input.baselineAssetId),r.majority)
  const preview=await app.call('editable_asset.preview',{data:archive})
  const copy=(await app.call('editable_asset.restore',{data:archive,expectedVersion:preview.version,fingerprint:preview.result.fingerprint})).result.assetId
  assert.deepEqual((await render(app,copy)).data,f.truth.data)
 }
})
test('reject stale, fabricated, source-coordinate, duplicate, unsupported single noise and transparent/partial cells',opted,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {f,r,input}=await setup(app)
 const packet=buildDetailPacket(r.source,r.majority,r.candidate,f.palette,f.marks)
 const proposal=pythonDetailEvidence(packet,python)
 assert.equal(validateDetailEvidence(packet,proposal).length,2)
 assert.throws(()=>validateDetailEvidence(packet,{...proposal,reviewSha256:'0'.repeat(64)}))
 assert.throws(()=>validateDetailEvidence(packet,{...proposal,edits:proposal.edits.map(e=>[...e.slice(0,5),999])}))
 assert.throws(()=>pythonDetailEvidence(buildDetailPacket(r.source,r.majority,r.candidate,f.palette,[[0,0,'#28483dff']]),python),/outside crop/)
 assert.throws(()=>pythonDetailEvidence(buildDetailPacket(r.source,r.majority,r.candidate,f.palette,[f.marks[0],f.marks[0]]),python),/duplicate cell/)
 const noise=f.noise
 assert.throws(()=>pythonDetailEvidence(buildDetailPacket(r.source,r.majority,r.candidate,f.palette,[[noise.x*5+2,noise.y*5+2,noise.noise]]),python),/not an opaque strict majority/)
 const partial={...r.source,data:Buffer.from(r.source.data)}
 const [sx,sy]=f.marks[0];set(partial,sx-1,sy,[0,0,0,127])
 assert.throws(()=>pythonDetailEvidence(buildDetailPacket(partial,r.majority,r.candidate,f.palette,f.marks),python),/opaque strict majority/)
 // A different controlled input that still yields the same majority is not
 // the source attached to this editable draft, so provenance rejects it.
 const modified={...r.source,data:Buffer.from(r.source.data)}
 const [mx,my]=f.marks[0]
 // Explicit extra wrong color on one surviving minority sample (13/25 or 15/25 still majority).
 set(modified,mx,my-1,[88,128,77,255])
 await assert.rejects(()=>prepareDetailCopy(app,{...input,sourcePng:png(modified)}),/Expected values to be strictly equal|No single reviewed/)
 const p=await prepareDetailCopy(app,input)
 await app.call('asset.update',{assetId:input.baselineAssetId,patch:{description:'changed after review'}})
 await assert.rejects(p.commit,/changed this project|version|conflict/i)
})
test('ambiguous harmonic and no-majority inputs abstain via existing grid; protected, hidden, occupied majority cannot be used',opted,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const f=fixture('oak')
 await assert.rejects(()=>reviewMajority(app,{sourcePng:png(resize(f.native,f.native.w*5,f.native.h*5)),scale:5}),/No single reviewed/)
 const ambiguous=resize(f.native,f.native.w*6,f.native.h*6);set(ambiguous,46*6+1,23*6+1,[88,128,77,255])
 await assert.rejects(()=>reviewMajority(app,{sourcePng:png(ambiguous),scale:6}),/No single reviewed/)
 const tie=resize(f.native,f.native.w*4,f.native.h*4)
 for(let i=0;i<8;i++)set(tie,46*4+i%4,23*4+Math.floor(i/4),[88,128,77,255])
 await assert.rejects(()=>reviewMajority(app,{sourcePng:png(tie),scale:4}),/No single reviewed/)
 const {input}=await setup(app)
 const a=(await app.call('asset.inspect',{assetId:input.baselineAssetId})).result.asset
 await app.call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:44,y:18,width:1,height:1})
 const protectedId=(await app.call('protected_regions.save',{assetId:a.id,name:'Protected target'})).result.regionId
 await app.call('selection.create_mask',{assetId:a.id,mode:'clear'})
 await assert.rejects(()=>prepareDetailCopy(app,input),/Protected raster/)
 await app.call('protected_regions.remove',{assetId:a.id,regionId:protectedId})
 await app.call('layer.update',{assetId:a.id,layerId:a.layers[0].id,patch:{visible:false}})
 await assert.rejects(()=>prepareDetailCopy(app,input),/Hidden, occupied/)
 await app.call('layer.update',{assetId:a.id,layerId:a.layers[0].id,patch:{visible:true}})
 await app.call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'pencil',color:'#28483d',points:[[44,18]]})
 await assert.rejects(()=>prepareDetailCopy(app,input),/baseline differs/)
})
