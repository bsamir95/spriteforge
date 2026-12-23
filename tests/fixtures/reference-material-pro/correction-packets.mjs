import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [repo,out]=process.argv.slice(2),{studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js')))
const dir=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,dir))
mkdirSync(out,{recursive:true})
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Blind material correction evidence'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
try{
 for(const id of ['material-f','material-g']){
  const truth=JSON.parse(read(id+'.json')),plan=JSON.parse(read(id+'-proposal.json'))
  const source=read(id+'.png'),{asset}=(await run('image.import',{name:id,png:source.toString('base64')})).result
  const ref={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
  const initial=(await run('render.preview',{assetId:asset.id})).result.data
  for(const [i,[x,y,width,height]] of truth.guards.entries()){
   await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
   await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
  }
  await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
  const packet=await run('reference_vision.packet',ref)
  const req={...ref,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,...plan}
  const review=await run('reference_vision.review',req)
  const correction=await run('reference_vision.correction_packet',{...req,fingerprint:review.result.fingerprint})
  assert.equal(correction.version,review.version)
  assert.equal((await run('render.preview',{assetId:asset.id})).result.data,initial)
  const {data,...meta}=correction.result
  writeFileSync(join(out,id+'-correction.png'),Buffer.from(data,'base64'))
  writeFileSync(join(out,id+'-correction.json'),JSON.stringify(meta,null,2))
 }
}finally{sdk.close()}
