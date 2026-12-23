import {studio} from '../sdk.js'
import {bitmap,decode,region,inPolygon} from '../core/raster.js'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
const out=new URL('./fixtures/reference-vision-holdouts/',import.meta.url)
const read=n=>readFileSync(new URL(n,out))
const plans=JSON.parse(read('frozen-proposals.json'))
const mapping=JSON.parse(read('frozen-mapping.json'))
const guards={'sprite-a':[[28,35,2,2]],'sprite-b':[[23,18,1,2],[28,22,1,1],[23,26,1,1],[19,22,1,1]],'sprite-c':[[24,32,3,4]]}
test('frozen blind three-prop proposals: strict refusal then explicit guard subtraction preserves exact source, reports measured semantic errors',async()=>{
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Blind proposal exact grading'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
const report={}
try{
for(const [id,parts] of Object.entries(plans)){
 const truth=JSON.parse(read(id+'.json')),src=decode(read(id+'.png'))
 const {asset}= (await run('image.import',{name:id,png:read(id+'.png').toString('base64')})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const original=(await run('render.preview',{assetId:asset.id})).result.data
 for(const [i,[x,y,width,height]] of guards[id].entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const p=await run('reference_vision.packet',root)
 const req={...root,packetFingerprint:p.result.packetFingerprint,expectedVersion:p.version,parts,omitProtected:true}
 const metrics=(name,raw)=>{
   const labels=mapping[id][name]
   assert.ok(labels, 'Missing explicit mapping '+name)
   const target=truth.owner.map(l=>labels.includes(l))
   let hit=0,fp=0,wanted=0,chosen=0,guardSpill=0
   const spillOwners={}
   for(let i=0;i<target.length;i++){
    if(target[i])wanted++
    if(raw.data[4*i+3]){chosen++;if(target[i])hit++;else{fp++;const key=truth.owner[i]||'transparent';spillOwners[key]=(spillOwners[key]||0)+1;if(key==='guard')guardSpill++}}
   }
   return {name,labels,wanted,chosen,hit,fp,guardSpill,precision:chosen?hit/chosen:null,coverage:wanted?hit/wanted:null,corrections:fp+wanted-hit,spillOwners}
 }
 try{
  await assert.rejects(run('reference_vision.review',{...req,omitProtected:false}),/protection/)
  assert.equal((await run('workspace.inspect')).version,p.version)
  const review=await run('reference_vision.review',req)
  assert.equal(review.version,p.version)

  const sheet=decode(Buffer.from(review.result.data,'base64'))
  const layers=review.result.layout.cells.filter(c=>c.kind==='part')
  const scores=layers.map((c,i)=>metrics(parts[i].name,region(sheet,c.x,c.y,c.width,c.height)))
  const applied=await run('reference_vision.apply',{...req,approved:true,fingerprint:review.result.fingerprint})
  assert.equal(applied.version,p.version+1)
  assert.equal((await run('render.preview',{assetId:applied.result.assetId})).result.data,original)
  await run('history.undo')
  assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
  report[id]={accepted:true,scores,selected:review.result.selectedPixels,residual:review.result.residualPixels,blankClipped:review.result.omittedTransparentPixels,protectedClipped:review.result.omittedProtectedPixels,pixelExactComposite:true}
 }catch(e){
  // Rejected proposal is not accepted. For diagnostics only, estimate each proposed geometry independently.
  report[id]={accepted:false,error:String(e.message),versionUnchanged:(await run('workspace.inspect')).version===p.version}
 }
}
assert.deepEqual(report,JSON.parse(read('omit-protected-scores.json')))
}finally{sdk.close()}
})
