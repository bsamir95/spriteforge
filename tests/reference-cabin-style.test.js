import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {studio} from '../sdk.js'
import {bitmap,decode,get,hex,png,set,color} from '../core/raster.js'
test('cabin true reviewed author masks: project material style preserves other pixels and matches preview exactly',async()=>{
const sdk=studio({database:':memory:'})
try{
const fixture=new URL('./fixtures/reference-vision-holdouts/',import.meta.url)
const read=n=>readFileSync(new URL(n,fixture))
const bytes=read('sprite-a.png'),source=decode(bytes),auth=JSON.parse(read('sprite-a.json'))
const projectId=(await sdk.call('project.create',{name:'Cabin reviewed material style demo'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
const paletteOf=image=>[...new Set(Array.from({length:image.w*image.h},(_,i)=>image.data[i*4+3]?hex(image.data.subarray(i*4,i*4+3)):null).filter(Boolean))]
const specs=[
 {name:'Ceramic roof',labels:['roof'],projectMaterial:'ceramic',sourceColors:['#603e50','#925563','#cb7b75','#e39c86'],tones:['#344552','#536e7c','#79949e','#aec1bf']},
 {name:'Warm wood siding and door',labels:['wall','door'],projectMaterial:'wood',sourceColors:['#543b35','#825747','#b17b54','#d4a06a'],tones:['#523b2a','#8b623e','#c09258','#e9c27f']},
 {name:'Blue-green glazing',labels:['glass'],projectMaterial:'glass',sourceColors:['#375d62','#51867e','#8cbfb0'],tones:['#29495c','#437482','#619ba6','#b3d9d4']}
]
const {asset}= (await run('image.import',{name:'Frozen original cabin',png:bytes.toString('base64')})).result
const original=(await run('render.preview',{assetId:asset.id})).result.data
const root={assetId:asset.id,layerId:asset.layers[0].id}
await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:28,y:35,width:2,height:2})
await run('protected_regions.save',{assetId:asset.id,name:'Guard detail'})
await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
const lockPalette=[...new Set([...paletteOf(source),...specs.flatMap(s=>s.tones)])]
await run('style.update',{patch:{locked:true,palette:lockPalette,materials:Object.fromEntries(specs.map(s=>[s.projectMaterial,s.tones]))}})
const knownMasks=specs.map(s=>{
 const b=bitmap(source.w,source.h)
 // Explicit masks from the independently created SDK author labels. Only
 // explicitly assigned exact tones included; outline and guard remain residual.
 for(let i=0;i<auth.owner.length;i++)if(s.labels.includes(auth.owner[i])&&s.sourceColors.includes(hex(source.data.subarray(i*4,i*4+3)))){
  assert.equal(source.data[i*4+3],255);set(b,i%source.w,Math.floor(i/source.w),[255,255,255,255])
 }
 return {name:s.name,mask:png(b).toString('base64')}
})
const version=(await run('workspace.inspect')).version
const req={...root,parts:knownMasks,expectedVersion:version}
const separation=await run('reference_component.multi_preview',req)
const separated=await run('reference_component.multi_apply',{...req,fingerprint:separation.result.fingerprint})
assert.equal(separated.version,version+1)
const splitId=separated.result.assetId
assert.equal((await run('render.preview',{assetId:splitId})).result.data,original)
const parts=specs.map((s,i)=>({layerId:separated.result.parts[i].layerId,projectMaterial:s.projectMaterial,sourceColors:s.sourceColors}))
const selectedSwatches=[]
for(const p of parts)selectedSwatches.push((await run('reference_style.swatches',{assetId:splitId,layerId:p.layerId})).result.swatches)
const options={assetId:splitId,parts,expectedVersion:separated.version}
const preview=await run('reference_style.preview',options)
const applied=await run('reference_style.apply',{...options,fingerprint:preview.result.fingerprint})
assert.equal(applied.version,separated.version+1)
const final=await run('render.preview',{assetId:applied.result.assetId})
assert.equal(final.result.data,preview.result.after)
assert.equal((await run('render.preview',{assetId:splitId})).result.data,original)
assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
const after=decode(Buffer.from(final.result.data,'base64'))
let changed=0,offPart=0,guardChanges=0,alphaChanges=0,mismatch=0
for(let i=0;i<auth.owner.length;i++){
 const at=i*4,spec=specs.find(s=>s.labels.includes(auth.owner[i])&&s.sourceColors.includes(hex(source.data.subarray(at,at+3))))
 const expected=spec?color(spec.tones[(spec.sourceColors.length===3?[0,2,3]:[0,1,2,3])[spec.sourceColors.indexOf(hex(source.data.subarray(at,at+3)))]]):Array.from(source.data.subarray(at,at+4))
 if(after.data.readUInt32BE(at)!==source.data.readUInt32BE(at)){changed++;if(!spec)offPart++;if(auth.owner[i]==='guard')guardChanges++}
 if(after.data[at+3]!==source.data[at+3])alphaChanges++
 if(!expected.every((c,k)=>c===after.data[at+k]))mismatch++
}
assert.equal(changed,preview.result.changedPixels);assert.equal(offPart,0);assert.equal(guardChanges,0);assert.equal(alphaChanges,0);assert.equal(mismatch,0)
const report={sourceSha256:createHash('sha256').update(bytes).digest('hex'),styleSpecs:specs,selectedSwatches,parts:preview.result.parts,mergedEdges:preview.result.mergedEdges??null,changed,offPart,guardChanges,alphaChanges,mismatch,splitPreservedPixels:true,sourcePreservedPixels:true,atomicVersions:[version,separated.version,applied.version],notes:'Author masks explicitly supplied, not automatic segmentation; outline, stone, frame and chimney stay residual and unchanged.'}
await run('history.undo')
assert.equal((await run('render.preview',{assetId:splitId})).result.data,original)
report.undoPreservedSplit=true
assert.equal(report.changed,671)
assert.equal(report.mergedEdges,null)
}finally{sdk.close()}
})
