import {studio} from '../../../sdk.js'
import {decode,region} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const input=new URL('.',import.meta.url),out=process.argv[2],read=n=>readFileSync(new URL(n,input))
mkdirSync(out,{recursive:true})
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Blind material hints comparator'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args}),report={}
try{
 for(const id of ['material-f','material-g']){
  const truth=JSON.parse(read(id+'.json')),source=decode(read(id+'.png'))
  const plan=JSON.parse(read(id+'-proposal.json'))
  const {asset}=(await run('image.import',{name:id,png:read(id+'.png').toString('base64')})).result
  const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
  const before=(await run('render.preview',{assetId:asset.id})).result.data
  for(const [i,[x,y,width,height]] of truth.guards.entries()){
   await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
   await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
  }
  await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
  const packet=await run('reference_vision.packet',root)
  const req={...root,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,...plan}
  try{
   const review=await run('reference_vision.review',req),contact=Buffer.from(review.result.data,'base64'),sheet=decode(contact)
   assert.equal(review.version,packet.version)
   writeFileSync(join(out,id+'-vision-review.png'),contact)
   const cells=review.result.layout.cells.filter(c=>c.kind==='part'),scores=[]
   for(const [j,c] of cells.entries()){
    const raw=region(sheet,c.x,c.y,c.width,c.height),hint=plan.parts[j].materialHint,owners={}
    for(let i=0;i<56*56;i++)if(raw.data[i*4+3])owners[truth.owner[i]]=(owners[truth.owner[i]]||0)+1
    const selected=Object.values(owners).reduce((x,y)=>x+y,0)
    scores.push({name:plan.parts[j].name,hint,selected,correct:hint==='unknown'?null:owners[hint]??0,wrong:hint==='unknown'?null:selected-(owners[hint]??0),owners})
   }
   const act=await run('reference_vision.apply',{...req,fingerprint:review.result.fingerprint,approved:true})
   assert.equal((await run('render.preview',{assetId:act.result.assetId})).result.data,before)
   assert.equal((await run('render.preview',{assetId:asset.id})).result.data,before)
   await run('history.undo');await assert.rejects(run('asset.inspect',{assetId:act.result.assetId}))
   report[id]={accepted:true,scores,selected:review.result.selectedPixels,residual:review.result.residualPixels,protectedClipped:review.result.omittedProtectedPixels,exactComposite:true,undo:true}
  }catch(e){report[id]={accepted:false,error:String(e.message),versionUnchanged:(await run('workspace.inspect')).version===packet.version}}
 }
 writeFileSync(join(out,'vision-scores.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}finally{sdk.close()}
