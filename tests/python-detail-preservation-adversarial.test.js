import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { studio } from '../sdk.js'
import { decode, get, png, set } from '../core/raster.js'
import { fixture } from '../scripts/python-detail-preservation/pilot.js'
import { buildDetailPacket, pythonDetailEvidence, reviewMajority, prepareDetailCopy } from '../scripts/python-detail-preservation/detail-recovery.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
const opted={skip:!(python&&spawnSync(python,['--version']).status===0)}
const inspect=async(app,assetId)=>(await app.call('asset.inspect',{assetId})).result.asset

test('reviewed minority rescue is bound to exact source and reviewed color even if changed source has same majority',opted,async()=>{
 const app=studio({database:':memory:'})
 try{
  const f=fixture('oak')
  await app.call('style.update',{patch:{locked:true,palette:f.palette}})
  const r=await reviewMajority(app,{sourcePng:f.sourcePng,scale:5})
  const baselineAssetId=await r.createMajority()
  const before=await inspect(app,baselineAssetId)
  const version=(await app.call('workspace.inspect')).version
  const mutated=decode(f.sourcePng)
  // Change one of the 11 surviving true pixels in the first reviewed block.
  // Dominant 14/25 vote remains dominant. The exact reviewed coordinate stays intact.
  const [sx,sy]=f.marks[0],changeX=sx-1
  const dominate=get(r.majority,Math.floor((sx-r.candidate.crop.x)/5),Math.floor((sy-r.candidate.crop.y)/5))
  assert.notDeepEqual(get(mutated,changeX,sy),dominate)
  set(mutated,changeX,sy,dominate)
  const changedPng=png(mutated)
  const changed=await reviewMajority(app,{sourcePng:changedPng,scale:5})
  assert.equal(changed.majority.data.equals(r.majority.data),true)
  assert.notEqual(changed.sourceSha256,r.sourceSha256)
  await assert.rejects(()=>prepareDetailCopy(app,{sourcePng:changedPng,scale:5,baselineAssetId,marks:f.marks,python}))

  const [x,y,color]=f.marks[0]
  const wrong=f.palette.find(c=>c+'ff'!==color)+'ff'
  const wrongPacket=buildDetailPacket(r.source,r.majority,r.candidate,f.palette,[[x,y,wrong]])
  assert.throws(()=>pythonDetailEvidence(wrongPacket,python),/unreviewed|alpha|palette/)
  assert.throws(()=>pythonDetailEvidence(buildDetailPacket(r.source,r.majority,r.candidate,f.palette.filter(c=>c!==color.slice(0,7)),f.marks),python),/palette/)
  assert.throws(()=>pythonDetailEvidence(buildDetailPacket(r.source,r.majority,r.candidate,f.palette,[...f.marks,...f.marks,f.marks[0]]),python),/invalid marks/)
  assert.equal((await app.call('workspace.inspect')).version,version)
  assert.deepEqual(await inspect(app,baselineAssetId),before)

  const reviewed=await prepareDetailCopy(app,{sourcePng:f.sourcePng,scale:5,baselineAssetId,marks:f.marks,python})
  assert.equal((await app.call('workspace.inspect')).version,version)
  const copy=await reviewed.commit()
  assert.equal((await app.call('workspace.inspect')).version,version+1)
  assert.deepEqual(await inspect(app,baselineAssetId),before)
  assert.equal(copy.after.data.equals(f.truth.data),true)
  await app.call('history.undo')
  assert.deepEqual(await inspect(app,baselineAssetId),before)
  await assert.rejects(()=>inspect(app,copy.assetId))
 }finally{app.close()}
})
