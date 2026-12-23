import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {studio} from '../sdk.js'
import {decode,region} from '../core/raster.js'
const dir=new URL('./fixtures/reference-blind2/',import.meta.url)
const read=n=>readFileSync(new URL(n,dir))
const plans=JSON.parse(read('frozen-proposals.json')),v2=JSON.parse(read('frozen-proposals-v2.json')),mapping=JSON.parse(read('mapping.json')),v3=JSON.parse(read('frozen-proposals-v3.json'))
async function setup(t,id){
 const sdk=studio({database:':memory:'});t.after(()=>sdk.close())
 const p=(await sdk.call('project.create',{name:'Independent frozen contour regression'})).result.id
 const run=(tool,args={})=>sdk.call(tool,{projectId:p,...args})
 const truth=JSON.parse(read(id+'.json')),original=decode(read(id+'.png'))
 const {asset}=(await run('image.import',{name:id,png:read(id+'.png').toString('base64')})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const before=(await run('render.preview',{assetId:asset.id})).result.data
 for(const [i,[x,y,width,height]] of truth.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 async function request(parts,refineContours){
  const p=await run('reference_vision.packet',root)
  return {...root,packetFingerprint:p.result.packetFingerprint,expectedVersion:p.version,parts,omitProtected:true,...(refineContours?{refineContours:true}:{})}
 }
 async function evaluate(req,expected){
  const rev=await run('reference_vision.review',req)
  assert.equal(rev.version,req.expectedVersion)
  assert.equal((await run('workspace.inspect')).version,req.expectedVersion)
  const sheet=decode(Buffer.from(rev.result.data,'base64')),cells=rev.result.layout.cells.filter(c=>c.kind==='part')
  let totals={tp:0,fp:0,fn:0,guardSpill:0,ignoredSpill:0}
  const metrics=cells.map((cell,j)=>{
   const labels=mapping[id][req.parts[j].name],r=region(sheet,cell.x,cell.y,cell.width,cell.height)
   let tp=0,fp=0,fn=0
   for(let i=0;i<56*56;i++){
    const target=labels.includes(truth.owner[i]),selected=!!r.data[i*4+3]
    if(selected&&target)tp++;else if(selected){fp++;if(truth.owner[i]==='guard')totals.guardSpill++;if(truth.owner[i]==='ignored')totals.ignoredSpill++}else if(target)fn++
   }
   totals.tp+=tp;totals.fp+=fp;totals.fn+=fn
   return {name:req.parts[j].name,tp,fp,fn,bounds:rev.result.parts[j].bounds}
  })
  assert.deepEqual(totals,expected.totals)
  assert.deepEqual(metrics.map(m=>[m.tp,m.fp,m.fn]),expected.parts)
  for(const m of metrics){assert.ok(m.bounds.x>=0&&m.bounds.y>=0&&m.bounds.w>0&&m.bounds.h>0&&m.bounds.x+m.bounds.w<=56&&m.bounds.y+m.bounds.h<=56)}
  assert.equal(rev.result.selectedPixels,totals.tp+totals.fp)
  assert.equal(rev.result.residualPixels,truth.owner.filter(Boolean).length-rev.result.selectedPixels)
  const applied=await run('reference_vision.apply',{...req,approved:true,fingerprint:rev.result.fingerprint})
  assert.equal(applied.version,rev.version+1)
  assert.equal((await run('render.preview',{assetId:applied.result.assetId})).result.data,before)
  assert.equal((await run('render.preview',{assetId:asset.id})).result.data,before)
  const residual=decode(Buffer.from((await run('render.preview',{assetId:applied.result.assetId,layerId:applied.result.residualLayerId})).result.data,'base64'))
  for(let i=0;i<56*56;i++)if(truth.owner[i]==='guard')assert.deepEqual(residual.data.subarray(i*4,i*4+4),original.data.subarray(i*4,i*4+4))
  for(const [i,part] of applied.result.parts.entries()){
    const c=cells[i],contact=region(sheet,c.x,c.y,c.width,c.height)
    const native=decode(Buffer.from((await run('render.preview',{assetId:applied.result.assetId,layerId:part.layerId})).result.data,'base64'))
    assert.deepEqual(native.data,contact.data)
  }
  await run('history.undo')
  await assert.rejects(run('asset.inspect',{assetId:applied.result.assetId}))
  assert.equal((await run('render.preview',{assetId:asset.id})).result.data,before)
  return totals
 }
 return {run,request,evaluate}
}
test('D blind first pass contour improvement and V2 explicit geometry remain independently verifiable',async t=>{
 const {request,evaluate}=await setup(t,'holdout-d')
 await evaluate(await request(plans['holdout-d'],false),{totals:{tp:634,fp:0,fn:422,guardSpill:0,ignoredSpill:0},parts:[[392,0,150],[86,0,89],[108,0,128],[48,0,55]]})
 await evaluate(await request(plans['holdout-d'],true),{totals:{tp:644,fp:0,fn:412,guardSpill:0,ignoredSpill:0},parts:[[394,0,148],[86,0,89],[116,0,120],[48,0,55]]})
 await evaluate(await request(v2['holdout-d'],true),{totals:{tp:906,fp:8,fn:150,guardSpill:0,ignoredSpill:0},parts:[[484,0,58],[145,8,30],[220,0,16],[57,0,46]]})
})
test('E blind first pass has no contour gain; V2 exact native overlap rejects atomically',async t=>{
 const {request,evaluate,run}=await setup(t,'holdout-e')
 const expected={totals:{tp:612,fp:3,fn:856,guardSpill:0,ignoredSpill:3},parts:[[239,3,110],[101,0,403],[152,0,160],[81,0,73],[39,0,110]]}
 await evaluate(await request(plans['holdout-e'],false),expected)
 await evaluate(await request(plans['holdout-e'],true),expected)
 const req=await request(v2['holdout-e'],true)
 await assert.rejects(run('reference_vision.review',req),error=>{
   const message=String(error.message),start=message.indexOf('{'),end=message.lastIndexOf('}')
   assert.match(message,/Selected part regions overlap/)
   assert.deepEqual(JSON.parse(message.slice(start,end+1)),{uniquePixels:3,pairs:[{
    parts:['Glass dome and reflected light','Top cap and side trim'],count:3,first:[33,13],bounds:{x:33,y:13,width:10,height:17},
    runs:[{y:13,x:33,width:2},{y:29,x:42,width:1}],omittedRuns:0
   }]})
   return true
 })
 assert.equal((await run('workspace.inspect')).version,req.expectedVersion)
 // One blind repair used only the three tool-reported overlap pixels. No truth tuning.
 const prior=v2['holdout-e'],repaired=v3['holdout-e']
 assert.deepEqual(repaired.map((part,i)=>({...part,geometry:part.geometry.slice(0,prior[i].geometry.length)})),prior)
 assert.deepEqual(repaired.flatMap((part,i)=>part.geometry.slice(prior[i].geometry.length)),[
  {op:'subtract',shape:'rect',x:33,y:13,width:2,height:1},{op:'subtract',shape:'rect',x:42,y:29,width:1,height:1}
 ])
 await evaluate(await request(repaired,true),{totals:{tp:788,fp:44,fn:680,guardSpill:0,ignoredSpill:3},parts:[[259,18,90],[129,2,375],[236,0,76],[101,0,53],[63,24,86]]})
})
