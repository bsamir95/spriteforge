import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {studio} from '../sdk.js'
import {bitmap,decode,png,set} from '../core/raster.js'

const source=fs.readFileSync(new URL('../sample/asset-production-pro/pilot13-buildings/windows-paired.png',import.meta.url))
const unpack=s=>decode(Buffer.from(s,'base64'))
const pins=[24,28,32,37,41]
const rect={x:24,y:62,width:18,height:23}
const mild=[[24,65],[41,62],[24,88]],strong=[[24,65],[40,61],[24,88]]
async function windowAsset(t){
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const a=(await app.call('image.import',{name:'Native paired windows',png:source.toString('base64')})).result.asset
 const args={assetId:a.id,layerId:a.layers[0].id,planar:true,sourceRect:rect,
  target:mild,expectedVersion:(await app.call('workspace.inspect')).version}
 return {app,args}
}
function checkSample(p,rect,target){
 const original=unpack(p.before),out=unpack(p.after),{w,h}=out
 const {x,y,width,height}=rect,[[tx,ty],[rx,ry]]=target,ux=rx-tx,uy=ry-ty
 let n=0
 for(let u=tx;u<rx;u++)for(let v=0;v<h;v++){
  const row=v-ty+.5-uy*(u-tx+.5)/ux
  if(row<0||row>=height)continue
  const sx=p.structure.retainedColumns[u-tx],sy=y+Math.floor(row)
  assert.equal(out.data.readUInt32BE((v*w+u)*4),original.data.readUInt32BE((sy*w+sx)*4))
  if(p.structure.preserveColumns.includes(sx))n++
 }
 assert.equal(n,p.structure.preservedTexelCount)
 assert.equal(n,p.structure.preserveColumns.length*height)
 assert.equal(p.metrics.projectedTexels,ux*height)
 assert.equal(p.metrics.sourceTexels,width*height)
 assert.equal(p.metrics.distinctSourceTexelsSampled,ux*height)
 assert.equal(p.metrics.entireColorsLost,0)
}
test('actual native paired window retains all selected structural texels under mild and strong projection; legacy remains unchanged',async t=>{
 const {app,args}=await windowAsset(t)
 const legacy=(await app.call('reference_plane.preview',args)).result
 assert.equal('structure' in legacy,false)
 assert.equal(legacy.metrics.sourceColors,7)
 assert.equal(legacy.metrics.projectedColors,7)
 assert.equal(legacy.metrics.droppedSourceTexels,23)
 for(const [target,dropped] of [[mild,[33]],[strong,[29,38]]]){
  const review=(await app.call('reference_plane.preview',{...args,target,preserveColumns:pins})).result
  assert.deepEqual(review.structure,{preserveColumns:pins,
   retainedColumns:Array.from({length:18},(_,i)=>i+24).filter(x=>!dropped.includes(x)),
   droppedColumns:dropped,preservedColumnCount:5,preservedTexelCount:115})
  assert.equal(review.metrics.sourceColors,7)
  assert.equal(review.metrics.projectedColors,7)
  assert.equal(review.metrics.transparentHoles,0)
  checkSample(review,rect,target)
 }
 const review=(await app.call('reference_plane.preview',{...args,preserveColumns:[32]})).result
 assert.notEqual(review.after,legacy.after)
 assert.notEqual(review.fingerprint,legacy.fingerprint)
 assert.equal((await app.call('reference_plane.preview',args)).result.fingerprint,legacy.fingerprint)
 assert.equal((await app.call('reference_plane.preview',args)).result.after,legacy.after)
 assert.equal((await app.call('render.preview',{assetId:args.assetId})).result.data,legacy.before)
 await assert.rejects(app.call('reference_plane.apply',{...args,preserveColumns:[31,32],fingerprint:review.fingerprint,approved:true}),/review changed/)
 await assert.rejects(app.call('reference_plane.apply',{...args,fingerprint:review.fingerprint,approved:true}),/review changed/)
 const saved=await app.call('reference_plane.apply',{...args,preserveColumns:[32],fingerprint:review.fingerprint,approved:true})
 assert.equal(saved.version,args.expectedVersion+1)
 assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,review.after)
 assert.equal((await app.call('render.preview',{assetId:args.assetId})).result.data,legacy.before)
 await app.call('history.undo')
 await assert.rejects(app.call('asset.inspect',{assetId:saved.result.assetId}))
 await app.call('history.redo')
 const data=(await app.call('project.export_file')).result.data
 const opened=(await app.call('project.import_file',{data})).result.id
 assert.equal((await app.call('render.preview',{projectId:opened,assetId:saved.result.assetId})).result.data,review.after)
})
test('invalid or impossible required columns preserve project state; pins cannot bypass source protection',async t=>{
 const {app,args}=await windowAsset(t)
 for(const preserveColumns of [[],[32,32],[32,31],[23],[42],[24.5],Array.from({length:18},(_,i)=>i+24)]){
  await assert.rejects(app.call('reference_plane.preview',{...args,preserveColumns}))
  assert.equal((await app.call('workspace.inspect')).version,args.expectedVersion)
 }
 await app.call('selection.create_mask',{assetId:args.assetId,mode:'rectangle',x:32,y:62,width:1,height:1})
 await app.call('protected_regions.save',{assetId:args.assetId,name:'Protected structure'})
 await assert.rejects(app.call('reference_plane.preview',{...args,preserveColumns:[32],expectedVersion:(await app.call('workspace.inspect')).version}),/protected/)
})
test('lexicographically smallest optimal monotonic columns match exhaustive enumeration at small widths',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const [width,ux] of [[5,4],[6,5],[10,8],[11,9]]){
  const im=bitmap(16,12)
  for(let v=2;v<8;v++)for(let u=2;u<2+width;u++)set(im,u,v,[(u+v)%2?60:80,80,90,255])
  const a=(await app.call('image.import',{name:'Small oracle '+width,png:png(im).toString('base64')})).result.asset
  const sourceRect={x:2,y:2,width,height:6},target=[[2,4],[2+ux,2],[2,10]]
  const expectedVersion=(await app.call('workspace.inspect')).version
  const nearest=Array.from({length:ux},(_,i)=>Math.floor((2*i+1)*width/(2*ux))+2)
  for(const preserveColumns of [[2],[2+Math.floor(width/2)],[2,2+width-1]]){
   let best=null,cost=Infinity
   function visit(xs,start){
    if(xs.length===ux){
     if(!preserveColumns.every(v=>xs.includes(v)))return
     const c=xs.reduce((n,v,i)=>n+(v-nearest[i])**2,0)
     if(c<cost){best=xs.slice();cost=c}
     return
    }
    for(let x=start;x<2+width;x++)visit([...xs,x],x+1)
   }
   visit([],2)
   const p=(await app.call('reference_plane.preview',{assetId:a.id,layerId:a.layers[0].id,planar:true,sourceRect,target,preserveColumns,expectedVersion})).result
   assert.deepEqual(p.structure.retainedColumns,best)
   checkSample(p,sourceRect,target)
  }
 }
})
