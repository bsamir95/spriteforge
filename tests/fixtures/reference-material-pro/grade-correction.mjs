import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [repo,out]=process.argv.slice(2),{studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js'))),{decode,region}=await import(pathToFileURL(join(resolve(repo),'core/raster.js')))
const dir=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,dir))
const truth=JSON.parse(read('material-f.json')),original=JSON.parse(read('material-f-proposal.json')),v2=JSON.parse(read('material-f-proposal-v2.json')),bound=JSON.parse(read('material-f-correction-bound.json')),evidence=JSON.parse(read('material-f-correction-evidence.json'))
assert.equal(bound.packetFingerprint,evidence.packetFingerprint)
assert.equal(bound.reviewFingerprint,evidence.reviewFingerprint)
assert.deepEqual(bound.parts,v2.parts)
assert.deepEqual(v2.parts.slice(0,3),original.parts.slice(0,3))
assert.deepEqual(v2.parts[3],{...original.parts[3],geometry:[{op:'add',shape:'rect',x:7,y:25,width:2,height:4}]})
mkdirSync(out,{recursive:true})
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Replay bound correction in independent QA'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
try{
 const source=read('material-f.png'),src=decode(source),{asset}=(await run('image.import',{name:'material-f',png:source.toString('base64')})).result
 const ref={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const before=(await run('render.preview',{assetId:asset.id})).result.data
 for(const [i,[x,y,width,height]] of truth.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const packet=await run('reference_vision.packet',ref)
 const req={...ref,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,...original}
 const initial=await run('reference_vision.review',req)
 const correction=await run('reference_vision.correction_packet',{...req,fingerprint:initial.result.fingerprint})
 assert.equal(correction.version,initial.version)
 // Original bound response has exact public stamps; replay uses a freshly regenerated packet
 // in another isolated project and never reuses stale project IDs or fingerprint.
 const revisedReq={...req,parts:bound.parts}
 const reviewed=await run('reference_vision.review',revisedReq)
 assert.equal(reviewed.version,correction.version)
 const data=Buffer.from(reviewed.result.data,'base64'),sheet=decode(data),cells=reviewed.result.layout.cells.filter(c=>c.kind==='part')
 writeFileSync(join(out,'material-f-corrected-review.png'),data)
 const scores=cells.map((c,j)=>{
  const r=region(sheet,c.x,c.y,c.width,c.height),hint=bound.parts[j].materialHint,owners={}
  for(let i=0;i<56*56;i++)if(r.data[4*i+3])owners[truth.owner[i]]=(owners[truth.owner[i]]||0)+1
  const selected=Object.values(owners).reduce((a,b)=>a+b,0)
  return {hint,selected,correct:owners[hint]??0,wrong:selected-(owners[hint]??0),owners}
 })
 const applied=await run('reference_vision.apply',{...revisedReq,fingerprint:reviewed.result.fingerprint,approved:true})
 assert.equal(applied.version,reviewed.version+1)
 assert.equal((await run('render.preview',{assetId:applied.result.assetId})).result.data,before)
 assert.equal((await run('render.preview',{assetId:asset.id})).result.data,before)
 const residual=decode(Buffer.from((await run('render.preview',{assetId:applied.result.assetId,layerId:applied.result.residualLayerId})).result.data,'base64'))
 for(let i=0;i<56*56;i++)if(truth.owner[i]==='guard')assert.deepEqual(residual.data.subarray(i*4,i*4+4),src.data.subarray(i*4,i*4+4))
 await run('history.undo');await assert.rejects(run('asset.inspect',{assetId:applied.result.assetId}))
 const report={originalResponseFingerprintsVerified:true,replayedWithFreshPacket:true,modelGeometryOperations:1,humanOperations:0,scores,selected:reviewed.result.selectedPixels,residual:reviewed.result.residualPixels,protectedClipped:reviewed.result.omittedProtectedPixels,sourceUnchanged:true,compositeExact:true,undo:true}
 writeFileSync(join(out,'material-f-corrected-scores.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}finally{sdk.close()}
