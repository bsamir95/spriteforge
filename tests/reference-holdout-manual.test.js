import assert from 'node:assert/strict'
import test from 'node:test'
import {studio} from '../sdk.js'
import {decode,png,bitmap,set,get} from '../core/raster.js'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=new URL('./fixtures/reference-holdout-distiller/',import.meta.url)
const read=n=>readFileSync(new URL(n,dir))
const truth=JSON.parse(read('truth.json'))
test('frozen unseen distiller: explicit reviewed masks separate four exact parts and preserve source across reopen/undo',async()=>{
const temp=mkdtempSync(join(tmpdir(),'distiller-review-')), database=join(temp,'manual.sqlite')
let sdk=studio({database})
try{
const projectId=(await sdk.call('project.create',{name:'Distiller manual review'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
const {asset}= (await run('image.import',{name:'Frozen manual distiller',png:read('source.png').toString('base64')})).result
const root={assetId:asset.id,layerId:asset.layers[0].id}
const box=(x,y,width,height,combine='replace')=>run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height,combine})
const source=decode(read('source.png')), labels=['boiler','pipe','glass','collar'], rectangles={
 boiler:[[15,12,2,1],[22,12,1,1],[15,13,8,1],[13,14,12,15],[15,29,8,2]],
 pipe:[[20,7,12,2],[17,9,15,1],[17,10,16,2],[17,12,5,1],[29,12,4,6]],
 glass:[[27,21,9,10],[28,31,7,1]],collar:[[28,18,7,3]]
}
for(let i=0;i<truth.guards.length;i++){await box(...truth.guards[i]);await run('protected_regions.save',{assetId:asset.id,name:'guard '+i})}
const original=(await run('render.preview',{assetId:asset.id})).result.data
const parts=[]
for(const label of labels){
 for(const [i,rect] of rectangles[label].entries()) await box(...rect,i?'add':'replace')
 const version=(await run('workspace.inspect')).version
 const capture=await run('reference_component.capture_selection',{...root,expectedVersion:version})
 assert.equal(capture.version,version,'capture must be read only')
 assert.equal(capture.result.pixels,truth.counts[label])
 const mask=decode(Buffer.from(capture.result.data,'base64'))
 assert.deepEqual(mask.data,decode(read(label+'.png')).data)
 assert.equal(capture.result.omittedTransparentPixels,0)
 parts.push({name:label,mask:capture.result.data,sourceFingerprint:capture.result.sourceFingerprint})
}
const current=(await run('workspace.inspect')).version
const req={...root,parts,expectedVersion:current}
const preview=await run('reference_component.multi_preview',req)
assert.equal(preview.version,current)
assert.equal(preview.result.selectedPixels,425)
assert.equal(preview.result.residualPixels,350)

const result=await run('reference_component.multi_apply',{...req,fingerprint:preview.result.fingerprint})
assert.equal(result.version,current+1)
const copy=result.result.assetId
assert.notEqual(copy,asset.id)
assert.equal((await run('render.preview',{assetId:copy})).result.data,original)
assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
const protect=(await run('protected_regions.list',{assetId:asset.id})).result.regions
assert.deepEqual((await run('protected_regions.list',{assetId:copy})).result.regions,protect)
const compare=async()=>{
 for(const {name,layerId} of result.result.parts.concat([{name:'residual',layerId:result.result.residualLayerId}])){
  const d=Buffer.from((await run('render.preview',{assetId:copy,layerId})).result.data,'base64')
  const raster=decode(d), expected=bitmap(40,40)
  for(let i=0;i<1600;i++){
   const want=name==='residual'?!labels.includes(truth.owner[i]):truth.owner[i]===name
   if(want)set(expected,i%40,Math.floor(i/40),get(source,i%40,Math.floor(i/40)))
  }
  assert.deepEqual(raster.data,expected.data,name)

 }
}
await compare()
sdk.close();sdk=studio({database})
await compare()
assert.equal((await run('render.preview',{assetId:copy})).result.data,original)
await run('history.undo')
await assert.rejects(run('asset.inspect',{assetId:copy}))
assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
const report={selected:425,residual:350,manualRectangles:13,parts:labels.map(name=>({name,pixels:truth.counts[name],rectangles:rectangles[name].length})),versionDelta:1,protection:23,sourceUnchanged:true,layerRGBAExact:true,reopen:true,undo:true}
assert.deepEqual(report,JSON.parse(read('manual.json')))
}finally{sdk.close();rmSync(temp,{force:true,recursive:true})}
})
