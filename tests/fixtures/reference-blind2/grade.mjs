// Independent truth review. Usage: node grade.mjs <checkout> <proposal.json> <output-dir> baseline|refined
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [repo,proposalsPath,output,method='baseline']=process.argv.slice(2)
const {studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js')))
const {decode,region}=await import(pathToFileURL(join(resolve(repo),'core/raster.js')))
const fixture=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,fixture))
const plans=JSON.parse(readFileSync(proposalsPath)),mappings=JSON.parse(read('mapping.json'))
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Second blind proposals audit'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
mkdirSync(output,{recursive:true})
const report={}
try{
for(const [id,parts] of Object.entries(plans)){
 const truth=JSON.parse(read(id+'.json')),src=decode(read(id+'.png'))
 const {asset}= (await run('image.import',{name:id,png:read(id+'.png').toString('base64')})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const original=(await run('render.preview',{assetId:asset.id})).result.data
 for(const [i,[x,y,width,height]] of truth.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const p=await run('reference_vision.packet',root)
 const req={...root,packetFingerprint:p.result.packetFingerprint,expectedVersion:p.version,parts,omitProtected:true,...(method==='refined'?{refineContours:true}:{})}
 function score(name,raw){
  const labels=mappings[id][name]
  assert.ok(labels, 'Missing frozen mapping: '+name)
  const target=truth.owner.map(l=>labels.includes(l))
  let hit=0,fp=0,wanted=0,chosen=0,guardSpill=0,ignoredSpill=0
  const spillOwners={}
  for(let i=0;i<target.length;i++){
   if(target[i])wanted++
   if(raw.data[4*i+3]){chosen++;if(target[i])hit++;else{
    fp++;const key=truth.owner[i]||'transparent';spillOwners[key]=(spillOwners[key]||0)+1
    if(key==='guard')guardSpill++;if(key==='ignored')ignoredSpill++
   }}
  }
  const fn=wanted-hit
  return {name,labels,wanted,chosen,hit,fp,fn,guardSpill,ignoredSpill,precision:chosen?hit/chosen:null,recall:wanted?hit/wanted:null,f1:2*hit/(2*hit+fp+fn),corrections:fp+fn,spillOwners}
 }
 try{
  const review=await run('reference_vision.review',req)
  assert.equal(review.version,p.version)
  const contact=Buffer.from(review.result.data,'base64')
  writeFileSync(join(output,id+'-'+method+'-review.png'),contact)
  const sheet=decode(contact)
  const layers=review.result.layout.cells.filter(c=>c.kind==='part')
  const scores=layers.map((c,i)=>score(parts[i].name,region(sheet,c.x,c.y,c.width,c.height)))
  const applied=await run('reference_vision.apply',{...req,approved:true,fingerprint:review.result.fingerprint})
  assert.equal(applied.version,p.version+1)
  const actual=(await run('render.preview',{assetId:applied.result.assetId})).result.data
  assert.equal(actual,original)
  const residue=decode(Buffer.from((await run('render.preview',{assetId:applied.result.assetId,layerId:applied.result.residualLayerId})).result.data,'base64'))
  let protectedUnchanged=true,ignoredUnchanged=true
  for(let i=0;i<56*56;i++){
   if(truth.owner[i]==='guard'&&!residue.data.subarray(i*4,i*4+4).equals(src.data.subarray(i*4,i*4+4)))protectedUnchanged=false
   if(truth.owner[i]==='ignored'&&!residue.data.subarray(i*4,i*4+4).equals(src.data.subarray(i*4,i*4+4)))ignoredUnchanged=false
  }
  const originalStayed=(await run('render.preview',{assetId:asset.id})).result.data===original
  assert.equal(originalStayed,true);assert.equal(protectedUnchanged,true)
  await run('history.undo')
  await assert.rejects(run('asset.inspect',{assetId:applied.result.assetId}))
  assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
  report[id]={accepted:true,scores,selected:review.result.selectedPixels,residual:review.result.residualPixels,blankClipped:review.result.omittedTransparentPixels,protectedClipped:review.result.omittedProtectedPixels,pixelExactComposite:true,protectedUnchanged,ignoredUnchanged,originalStayed,undo:true,reviewMetadata:Object.fromEntries(Object.entries(review.result).filter(([k])=>k!=='data'))}
 }catch(e){report[id]={accepted:false,error:String(e.message),versionUnchanged:(await run('workspace.inspect')).version===p.version}}
}
writeFileSync(join(output,method+'-scores.json'),JSON.stringify(report,null,2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([id,r])=>[id,{accepted:r.accepted,error:r.error,scores:r.scores,selected:r.selected,residual:r.residual,protectedClipped:r.protectedClipped,protectedUnchanged:r.protectedUnchanged,ignoredUnchanged:r.ignoredUnchanged}])),null,2))
}finally{sdk.close()}
