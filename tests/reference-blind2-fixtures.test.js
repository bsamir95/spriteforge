import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { decode } from '../core/raster.js'
const root=new URL('./fixtures/reference-blind2/',import.meta.url)
const load=name=>readFileSync(new URL(name,root))
for(const id of ['holdout-d','holdout-e']){
 test(id+' frozen native SDK source, exclusive visible ownership, and protected pixel truth',()=>{
  const truth=JSON.parse(load(id+'.json')), png=load(id+'.png'), raster=decode(png)
  assert.equal(createHash('sha256').update(png).digest('hex'),truth.sha256)
  assert.deepEqual([raster.w,raster.h],[56,56])
  const labels=Object.keys(truth.counts)
  const masks=Object.fromEntries(labels.map(label=>[label,decode(load(id+'-'+label+'.png'))]))
  const counts=Object.fromEntries(labels.map(l=>[l,0]))
  const protectedSet=new Set()
  for(const [x,y,w,h] of truth.guards)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)protectedSet.add(j*56+i)
  assert.equal(protectedSet.size,truth.counts.guard)
  for(let i=0;i<56*56;i++){
   const actual=labels.filter(l=>masks[l].data[i*4+3]>0)
   if(!raster.data[i*4+3])assert.deepEqual(actual,[])
   else{assert.deepEqual(actual,[truth.owner[i]]);counts[truth.owner[i]]++}
   assert.equal(protectedSet.has(i),truth.owner[i]==='guard')
  }
  assert.deepEqual(counts,truth.counts)
 })
}

import { studio } from '../sdk.js'
import { region } from '../core/raster.js'
const frozen=JSON.parse(load('frozen-proposals.json'))
const mapping=JSON.parse(load('mapping.json'))
for(const [id,parts] of Object.entries(frozen))test(id+' frozen blind proposals: default contour mode exact guarded separation',async t=>{
 const sdk=studio({database:':memory:'})
 t.after(()=>sdk.close())
 const projectId=(await sdk.call('project.create',{name:'Frozen blind proposal fixture'})).result.id
 const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
 const truth=JSON.parse(load(id+'.json'))
 const {asset}= (await run('image.import',{name:id,png:load(id+'.png').toString('base64')})).result
 let root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const before=(await run('render.preview',{assetId:asset.id})).result.data
 for(const [i,[x,y,width,height]] of truth.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const packet=await run('reference_vision.packet',root)
 const req={...root,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,parts,omitProtected:true}
 const review=await run('reference_vision.review',req)
 assert.equal(review.version,packet.version)
 const sheet=decode(Buffer.from(review.result.data,'base64'))
 const cells=review.result.layout.cells.filter(c=>c.kind==='part')
 let hit=0,fp=0,guard=0,ignored=0
 for(const [i,c] of cells.entries()){
  const rendered=region(sheet,c.x,c.y,c.width,c.height)
  const labels=mapping[id][parts[i].name]
  for(let at=0;at<56*56;at++)if(rendered.data[at*4+3]){
   if(labels.includes(truth.owner[at]))hit++
   else{fp++;if(truth.owner[at]==='guard')guard++;if(truth.owner[at]==='ignored')ignored++}
  }
 }
 // Baseline was frozen before optional contour development, not a semantic acceptance criterion.
 assert.deepEqual({hit,fp,guard,ignored},id==='holdout-d'?{hit:634,fp:0,guard:0,ignored:0}:{hit:612,fp:3,guard:0,ignored:3})
 const added=await run('reference_vision.apply',{...req,approved:true,fingerprint:review.result.fingerprint})
 assert.equal(added.version,packet.version+1)
 assert.equal((await run('render.preview',{assetId:added.result.assetId})).result.data,before)
 assert.equal((await run('render.preview',{assetId:asset.id})).result.data,before)
 await run('history.undo')
 await assert.rejects(run('asset.inspect',{assetId:added.result.assetId}))
})
