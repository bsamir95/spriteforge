// Reproduce frozen training and heldout predictions; no test truth in the training API.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [repo,output,method='legacy',...ids]=process.argv.slice(2)
const {studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js')))
const {decode,png,bitmap,set,get,region}=await import(pathToFileURL(join(resolve(repo),'core/raster.js')))
const fixture=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,fixture))
const training=JSON.parse(read('training/reviewed-training.json'))
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'Frozen material holdout'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args}),materials=['wood','glass','metal'],report={}
mkdirSync(output,{recursive:true})
async function rectangle(assetId,[x,y,width,height],combine='replace'){return run('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height,combine})}
try {
 let examples=0
 for(const entry of training){
  const {asset}=(await run('image.import',{name:'Training '+entry.origin,png:read('training/'+entry.source).toString('base64')})).result
  const ref={assetId:asset.id,layerId:asset.layers[0].id}
  for(const sample of entry.samples){
   for(const [i,r] of sample.rectangles.entries())await rectangle(asset.id,r,i?'add':'replace')
   const version=(await run('workspace.inspect')).version
   const args={...ref,material:sample.material,confirmed:true,expectedVersion:version,...(method==='legacy'?{}:{descriptor:'appearance-v2'})}
   const result=await run('material_samples.add',args)
   assert.equal(result.result.example.pixels,sample.pixels)
   examples++
  }
  await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 }
 assert.equal(examples,18)
 function score(truth,predicted){
  const counts={tp:0,fp:0,fn:0,unknownSupported:0,unknownOther:0,wrongSupported:0,wrongOther:0,guardSpill:0,ignoredSpill:0,stoneSpill:0}
  const byMaterial=Object.fromEntries(materials.map(m=>[m,{truth:0,tp:0,fp:0,fn:0}]))
  const confusion={}
  for(let i=0;i<truth.owner.length;i++){
   const actual=truth.owner[i];if(!actual)continue
   const proposed=predicted[i]??'unknown',supported=materials.includes(actual)
   if(supported)byMaterial[actual].truth++
   if(!confusion[actual])confusion[actual]={}
   confusion[actual][proposed]=(confusion[actual][proposed]||0)+1
   if(proposed==='unknown'){
    if(supported){counts.unknownSupported++;counts.fn++;byMaterial[actual].fn++}else counts.unknownOther++
   }else if(proposed===actual&&supported){counts.tp++;byMaterial[actual].tp++}
   else{
    counts.fp++;if(byMaterial[proposed])byMaterial[proposed].fp++
    if(supported){counts.wrongSupported++;counts.fn++;byMaterial[actual].fn++}else counts.wrongOther++
    if(actual==='guard')counts.guardSpill++;if(actual==='ignored')counts.ignoredSpill++;if(actual==='stone')counts.stoneSpill++
   }
  }
  const {tp,fp,fn}=counts
  return {...counts,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,coverage:(tp+fp)/truth.owner.filter(Boolean).length,byMaterial,confusion}
 }
 for(const id of ids.length?ids:['material-f','material-g']){
  const truth=JSON.parse(read(id+'.json')),src=decode(read(id+'.png'))
  const {asset}=(await run('image.import',{name:'Heldout '+id,png:read(id+'.png').toString('base64')})).result
  const ref={assetId:asset.id,layerId:asset.layers[0].id}
  const initial=(await run('render.preview',{assetId:asset.id})).result.data
  for(const [i,r] of truth.guards.entries()){
   await rectangle(asset.id,r);await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
  }
  await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
  const predicted=Array(56*56).fill(null),details=[]
  if(method==='legacy'||method==='legacy-same-v2'){
   const args={...ref,mode:'color-family',useExamples:true}
   const review=await run('material_regions.preview',args)
   writeFileSync(join(output,id+'-'+method+'-preview.png'),Buffer.from(review.result.data,'base64'))
   const before=(await run('workspace.inspect')).version;assert.equal(before,review.version)
   for(const item of review.result.regions){
    if(!materials.includes(item.material)){details.push({id:item.id,pixels:item.pixels,material:item.material,evidence:item.evidence});continue}
    const r=await run('material_regions.preview',args)
    const applied=await run('material_regions.select',{...args,regionId:item.id,fingerprint:r.result.fingerprint,expectedVersion:r.version})
    const selected=decode(Buffer.from((await run('render.preview',{assetId:asset.id,selection:true})).result.data,'base64'))
    for(let i=0;i<predicted.length;i++)if(selected.data[4*i+3]){assert.equal(predicted[i],null);predicted[i]=item.material}
    details.push({id:item.id,pixels:item.pixels,material:item.material,evidence:item.evidence})
   }
   assert.equal((await run('render.preview',{assetId:asset.id})).result.data,initial)
  }else if(method==='classify-legacy'||method==='classify-v2'||method==='classify-v2-local'){
   const args={...ref,mode:'color-family',useExamples:false}
   const review=await run('material_regions.preview',args)
   for(const item of review.result.regions){
    const r=await run('material_regions.preview',args)
    await run('material_regions.select',{...args,regionId:item.id,fingerprint:r.result.fingerprint,expectedVersion:r.version})
    const selected=decode(Buffer.from((await run('render.preview',{assetId:asset.id,selection:true})).result.data,'base64'))
    let classified
    try{classified=(await run('material_samples.classify',{...ref,descriptor:method==='classify-v2'?'appearance-v2':method==='classify-v2-local'?'appearance-v2-local':'legacy'})).result}
    catch(e){details.push({id:item.id,pixels:item.pixels,material:'unknown',reason:String(e.message)});continue}
    if(materials.includes(classified.material))for(let i=0;i<predicted.length;i++)if(selected.data[4*i+3]){assert.equal(predicted[i],null);predicted[i]=classified.material}
    details.push({id:item.id,pixels:item.pixels,material:classified.material,evidence:classified.evidence})
   }
   assert.equal((await run('render.preview',{assetId:asset.id})).result.data,initial)
  }else if(method==='proposal-v2'||method==='proposal-local'){
   const eligible=await run('reference_material.eligibility',ref)
   const req={...ref,materials,expectedVersion:eligible.version,...(method==='proposal-local'?{method:'local-prototypes'}:{})}
   const review=await run('reference_material.preview',req)
   assert.equal(review.version,eligible.version)
   const data=Buffer.from(review.result.data,'base64');writeFileSync(join(output,id+'-'+method+'-preview.png'),data)
   const sheet=decode(data),cells=review.result.layout.cells.filter(c=>c.kind==='part')
   for(const [i,c] of cells.entries()){
    const group=review.result.groups[i],image=region(sheet,c.x,c.y,c.width,c.height)
    for(let j=0;j<predicted.length;j++)if(image.data[j*4+3]){assert.equal(predicted[j],null);predicted[j]=group.material}
   }
   let applied=false,guardPreserved=true,undo=false
   if(review.result.canApply){
    const commit=await run('reference_material.apply',{...req,fingerprint:review.result.fingerprint,approved:true})
    assert.equal(commit.version,review.version+1)
    assert.equal((await run('render.preview',{assetId:commit.result.assetId})).result.data,initial)
    const residual=decode(Buffer.from((await run('render.preview',{assetId:commit.result.assetId,layerId:commit.result.residualLayerId})).result.data,'base64'))
    for(let j=0;j<predicted.length;j++)if(truth.owner[j]==='guard'&&!residual.data.subarray(j*4,j*4+4).equals(src.data.subarray(j*4,j*4+4)))guardPreserved=false
    assert.equal(guardPreserved,true)
    for(const [i,c] of cells.entries()){
     const group=commit.result.groups[i],native=decode(Buffer.from((await run('render.preview',{assetId:commit.result.assetId,layerId:group.layerId})).result.data,'base64'))
     assert.deepEqual(native.data,region(sheet,c.x,c.y,c.width,c.height).data)
    }
    await run('history.undo');await assert.rejects(run('asset.inspect',{assetId:commit.result.assetId}));undo=true;applied=true
   }else{
    await assert.rejects(run('reference_material.apply',{...req,fingerprint:review.result.fingerprint,approved:true}))
    assert.equal((await run('workspace.inspect')).version,review.version)
   }
   assert.equal((await run('render.preview',{assetId:asset.id})).result.data,initial)
   details.push({status:review.result.status,reason:review.result.reason,groups:review.result.groups,counts:review.result.counts,eligibility:eligible.result,applied,guardPreserved,undo})
  }else throw new Error('Candidate not yet connected')
  // Isolated actual selected source pixels, separate from the program's colored overlay.
  for(const material of materials){
   const image=bitmap(56,56)
   for(let i=0;i<predicted.length;i++)if(predicted[i]===material)set(image,i%56,Math.floor(i/56),get(src,i%56,Math.floor(i/56)))
   writeFileSync(join(output,id+'-'+method+'-'+material+'.png'),png(image))
  }
  report[id]={examples,method,metrics:score(truth,predicted),details,sourceUnchanged:true}
 }
 writeFileSync(join(output,method+'-scores.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify(report,null,2))
}finally{sdk.close()}
