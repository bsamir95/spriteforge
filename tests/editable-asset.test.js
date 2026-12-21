import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap,color,png,set } from '../core/raster.js'
import { zip } from '../core/pack.js'
import { readPackage } from '../core/reusable-asset-import.js'
import { digest } from '../core/store.js'

function fixture(t){
  const engine=new Engine(':memory:')
  t.after(()=>engine.store.db.close())
  const call=(tool,args={})=>{
    const answer=engine.call(tool,args)
    assert.ok(answer.ok,answer.error?.message)
    return answer
  }
  const base=bitmap(16,16)
  for(let y=1;y<12;y++)for(let x=1;x<10;x++)set(base,x,y,color(x===3?'#98734e8c':'#98734e'))
  const {assetId,asset}=call('image.import',{name:'Watermill',provenance:'Original drawing, signed Samir',
    png:png(base).toString('base64')}).result
  const ground=asset.layers[0].id
  const wheel=call('layer.create',{assetId,name:'Wheel'}).result.layerId
  call('draw.stroke',{assetId,layerId:wheel,kind:'rectangle',filled:true,points:[[3,3],[9,9]],color:'#6d3c2298'})
  const choose=(width,height)=>call('selection.create_mask',{assetId,mode:'rectangle',x:2,y:3,width,height})
  choose(5,5)
  call('layer.mask',{assetId,layerId:wheel})
  call('layer.update',{assetId,layerId:wheel,patch:{x:1,y:-1,opacity:0.7,blend:'multiply'}})
  choose(3,3)
  const {regionId}=call('protected_regions.save',{assetId,name:'Locked hub location'}).result
  call('selection.create_mask',{assetId,mode:'clear'})
  const debug=call('layer.create',{assetId,name:'Hidden guide'}).result.layerId
  call('draw.stroke',{assetId,layerId:debug,kind:'rectangle',filled:true,points:[[0,0],[15,0]],color:'#00ceee'})
  call('layer.update',{assetId,layerId:debug,patch:{visible:false,locked:true}})
  call('asset.update',{assetId,patch:{description:'Original native art',license:'Test license',tags:['prop'],
    pivot:[.3125,.875],anchor:[.25,1],collision:{x:2,y:3,width:5,height:6}}})
  choose(2,2)
  return {engine,call,assetId,regionId,ground,wheel,debug}
}

test('editable static package round-trips real layers, opacity, mask, lock, selection and protections into a fresh project',t=>{
  const {engine,call,assetId,regionId,wheel,debug}=fixture(t)
  const original=call('render.preview',{assetId}).result.data
  const hidden=call('render.preview',{assetId,layerId:debug}).result.data
  const selection=call('render.preview',{assetId,selection:true}).result.data
  const pack=call('editable_asset.export',{assetId})
  assert.equal(pack.result.fileName,'Watermill.sfasset.zip')
  assert.equal(pack.result.metadata.layerCount,3)
  assert.equal(pack.result.metadata.protectedRegionCount,1)
  assert.deepEqual(pack.result.metadata.pivot,[.3125,.875])
  assert.equal(pack.result.data,call('editable_asset.export',{assetId}).result.data)
  const {id:projectId}=call('project.create',{name:'New Pack Destination'}).result
  const existing=call('asset.create',{projectId,id:assetId,name:'Watermill'}).result.asset
  const style=JSON.stringify(engine.store.load(projectId).p.style)
  const data=pack.result.data, review=call('editable_asset.preview',{projectId,data})
  assert.equal(review.result.data,original)
  assert.equal(call('workspace.inspect',{projectId}).version,review.version)
  assert.equal(review.result.metadata.origin.provenance,'Original drawing, signed Samir')
  const applied=call('editable_asset.restore',{projectId,data,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.equal(applied.version,review.version+1)
  const copy=applied.result.assetId
  assert.notEqual(copy,assetId)
  const raw=engine.store.load(projectId).p.assets[copy], source=engine.store.load('woodland').p.assets[assetId]
  assert.deepEqual(raw.layers,source.layers)
  assert.deepEqual(raw.collision,source.collision)
  assert.deepEqual(raw.pivot,source.pivot)
  assert.deepEqual(raw.references,[])
  assert.equal(raw.provenance,source.provenance)
  assert.equal(JSON.stringify(engine.store.load(projectId).p.style),style)
  assert.deepEqual(call('asset.inspect',{projectId,assetId}).result.asset,existing)
  assert.equal(call('render.preview',{projectId,assetId:copy}).result.data,original)
  assert.equal(call('render.preview',{projectId,assetId:copy,layerId:debug}).result.data,hidden)
  assert.equal(call('render.preview',{projectId,assetId:copy,selection:true}).result.data,selection)
  assert.equal(call('protected_regions.list',{projectId,assetId:copy}).result.regions[0].id,regionId)
  call('history.undo',{projectId})
  assert.equal(engine.call('asset.inspect',{projectId,assetId:copy}).ok,false)
  assert.deepEqual(call('asset.inspect',{projectId,assetId}).result.asset,existing)
  call('history.redo',{projectId})
  call('layer.update',{projectId,assetId:copy,layerId:wheel,patch:{visible:false}})
  assert.notEqual(call('render.preview',{projectId,assetId:copy}).result.data,original)
  assert.equal(call('render.preview',{assetId}).result.data,original)
})

test('malformed, corrupt, unsupported and stale archives fail closed without writing a fresh project',t=>{
  const {engine,call,assetId}=fixture(t)
  const {data}=call('editable_asset.export',{assetId}).result
  const parsed=readPackage(Buffer.from(data,'base64'),()=>new Map([['asset.json',1e6],['pixels.rgba',18e6]]))
  const meta=JSON.parse(parsed['asset.json'])
  const altered=(nextMeta,nextBytes=parsed['pixels.rgba'])=>zip({
    'asset.json':Buffer.from(JSON.stringify(nextMeta)),'pixels.rgba':nextBytes,
  }).toString('base64')
  const {id:projectId}=call('project.create',{name:'Fresh'}).result
  const preview=(bytes)=>engine.call('editable_asset.preview',{projectId,data:bytes})
  const revision=call('workspace.inspect',{projectId}).version
  const good=preview(data)
  assert.ok(good.ok)
  const pin={projectId,fingerprint:good.result.fingerprint,expectedVersion:good.version}
  const corrupt=Buffer.from(parsed['pixels.rgba']);corrupt[0]^=1
  for(const bad of [data.slice(0,-4),altered({...meta,version:2}),altered({...meta,width:2048}),
    altered({...meta,layers:[...meta.layers,meta.layers[0]]}),altered({...meta,layers:meta.layers.map(l=>({...l,vector:{}}))}),
    altered({...meta,compositeSha256:digest('misleading composite')}),altered({...meta,blobs:[...meta.blobs,digest('extra')]}),
    altered(meta,corrupt),altered(meta,corrupt.subarray(1))]){
    assert.equal(preview(bad).ok,false)
    assert.equal(engine.call('editable_asset.restore',{...pin,data:bad}).ok,false)
  }
  assert.equal(engine.call('editable_asset.restore',{...pin,data,fingerprint:digest('old review')}).error.code,'CONFLICT')
  assert.match(engine.call('editable_asset.restore',{projectId,data,fingerprint:pin.fingerprint}).error.message,/preview/i)
  assert.equal(call('workspace.inspect',{projectId}).version,revision)
  call('asset.create',{projectId,name:'Concurrent work'})
  assert.equal(engine.call('editable_asset.restore',{...pin,data}).error.code,'CONFLICT')
  assert.equal(preview(call('export.reusable_asset',{assetId}).result.data).ok,false)
  const flattened=call('import.reusable_asset',{projectId,data:call('export.reusable_asset',{assetId}).result.data})
  assert.equal(flattened.result.asset.layers.length,1)
  assert.equal(engine.call('import.reusable_asset',{projectId,data}).ok,false)
  call('timeline.frame',{assetId,index:0,action:'duplicate'})
  assert.match(engine.call('editable_asset.export',{assetId}).error.message,/static raster/i)
})
