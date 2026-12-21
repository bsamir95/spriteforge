import assert from 'node:assert/strict'
import test from 'node:test'
import {Engine} from '../core/index.js'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'

function start(t){
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const image=bitmap(16,12)
  for(let y=2;y<9;y++)for(let x=2;x<14;x++)set(image,x,y,color('#4b1a04'))
  for(let x=2;x<14;x++)set(image,x,9,color('#935d34'))
  const {id:projectId}=call('project.create',{name:'Protection tests'}).result
  const run=(tool,args={})=>call(tool,{projectId,...args})
  const {asset}=run('image.import',{name:'Mixed image',png:png(image).toString('base64')}).result
  const assetId=asset.id, layerId=asset.layers[0].id
  const args={assetId,layerId,from:'#4b1a04',to:'#794c31'}
  const raw=(tool,o={})=>e.call(tool,{projectId,...o})
  const select=(x,y,width,height)=>run('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  const save=(name)=>run('protected_regions.save',{assetId,name})
  return {e,call,run,raw,args,assetId,select,save,projectId}
}
const raster=data=>decode(Buffer.from(data,'base64'))

test('named mask stays reusable after project round trip; native contrast and palette respect the same canvas pixels',t=>{
  const {e,call,run,raw,args,assetId,projectId,select,save}=start(t)
  assert.equal(raw('protected_regions.save',{assetId,name:'Roof'}).ok,false)
  const art=run('render.preview',{assetId}).result.data
  select(2,2,12,3)
  const first=save('Roof')
  select(2,4,3,2)
  const second=save('Left beam')
  assert.equal(raw('protected_regions.save',{assetId,name:'roof',expectedVersion:second.version}).ok,false)
  assert.equal(raw('protected_regions.remove',{assetId,regionId:first.result.regionId,expectedVersion:first.version}).error.code,'CONFLICT')
  const list=run('protected_regions.list',{assetId}).result.regions
  assert.deepEqual(list.map(a=>a.pixels),[36,6])
  assert.equal(run('asset.inspect',{assetId}).result.asset.protectedRegionCount,2)
  const savedSelection=run('render.preview',{assetId,selection:true}).result.data
  const head=e.store.row(projectId).head
  const overlay=run('protected_regions.preview',{assetId,regionId:first.result.regionId})
  assert.notEqual(overlay.result.data,art)
  assert.equal(run('render.preview',{assetId,selection:true}).result.data,savedSelection)
  assert.equal(e.store.row(projectId).head,head)
  select(2,2,12,7)
  const port=run('project.export_file').result.data
  const {id:newId}=call('project.import_file',{data:port}).result
  const again=(tool,o={})=>call(tool,{projectId:newId,...o})
  assert.deepEqual(again('protected_regions.list',{assetId}).result.regions,list)
  assert.equal(again('render.preview',{assetId}).result.data,art)
  const review=again('detail_contrast.preview',args)
  assert.equal(review.result.metrics.protectedPixels,39)
  assert.equal(review.result.metrics.visiblePixels,45)
  const final=raster(review.result.after)
  assert.deepEqual(get(final,3,3),color('#4b1a04'))
  assert.deepEqual(get(final,3,5),color('#4b1a04'))
  assert.deepEqual(get(final,6,6),color('#794c31'))
  const applied=again('detail_contrast.apply',{...args,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.deepEqual(again('protected_regions.list',{assetId:applied.result.assetId}).result.regions,list)
  assert.equal(again('render.preview',{assetId}).result.data,art)
  const pal=again('palette.map_layers',{assetId,layerIds:[args.layerId],respectProtectedRegions:true,
    mapping:[{from:args.from,to:args.to}]})
  assert.deepEqual([pal.result.changedPixels,pal.result.protectedPixels],[45,39])
  assert.equal(again('render.preview',{assetId}).result.data,review.result.after)
  again('history.undo')
  assert.equal(again('render.preview',{assetId}).result.data,art)
  assert.equal(raw('transform.resize',{assetId,width:32,height:24}).ok,false)
})

test('selection entirely protected cannot write; remove and Undo independently restore protection',t=>{
  const {e,run,raw,args,assetId,select,save,projectId}=start(t)
  select(2,2,12,3)
  const saved=save('Roof')
  const head=e.store.row(projectId).head
  const blocked=raw('detail_contrast.preview',args)
  assert.match(blocked.error.message,/All matching pixels/)
  const palette=raw('palette.map_layers',{assetId,layerIds:[args.layerId],selectionOnly:true,respectProtectedRegions:true,
    mapping:[{from:args.from,to:args.to}]})
  assert.match(palette.error.message,/All matching pixels/)
  assert.equal(e.store.row(projectId).head,head)
  run('protected_regions.remove',{assetId,regionId:saved.result.regionId,expectedVersion:saved.version})
  assert.deepEqual(run('protected_regions.list',{assetId}).result.regions,[])
  const review=run('detail_contrast.preview',args)
  assert.equal(review.result.metrics.visiblePixels,36)
  run('history.undo')
  assert.equal(run('protected_regions.list',{assetId}).result.regions.length,1)
  assert.equal(raw('detail_contrast.apply',{...args,fingerprint:review.result.fingerprint,expectedVersion:review.version}).ok,false)
})

test('portable import rejects missing and semantically malformed protection blobs',t=>{
  const {run,raw,select,save,assetId}=start(t)
  select(2,2,12,3);save('Roof')
  const port=JSON.parse(Buffer.from(run('project.export_file').result.data,'base64'))
  const broken=structuredClone(port)
  const row=broken.project.assets[assetId].protectedRegions[0]
  delete broken.blobs[row.mask]
  const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64')
  assert.match(raw('project.import_file',{data:encode(broken)}).error.message,/Invalid project blob/)
  const bytes=Buffer.alloc(16*12*4)
  bytes[3]=1
  row.mask=digest(bytes);broken.blobs[row.mask]=bytes.toString('base64')
  assert.match(raw('project.import_file',{data:encode(broken)}).error.message,/Invalid project blob|Invalid protected region/)
  // Keep the original live selection blob; it may share the prior canonical mask hash.
  const malformed=structuredClone(port), rr=malformed.project.assets[assetId].protectedRegions[0]
  rr.mask=row.mask;malformed.blobs[rr.mask]=bytes.toString('base64')
  assert.match(raw('project.import_file',{data:encode(malformed)}).error.message,/Invalid protected region mask/)
})
