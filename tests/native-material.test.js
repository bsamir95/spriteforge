import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { render } from '../sdk.js'

const common={projection:'item-kit',style:'pixel',width:32,height:32,resolution:32,seed:222,shadow:false}
function setup(t){
  const engine=new Engine(':memory:')
  t.after(()=>engine.store.db.close())
  return (tool,args={})=> {
    const r=engine.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
}
test('native geometry declares materials without changing pixels; mixed layer remains unknown',t=>{
  const call=setup(t)
  for(const [kind,part,expect] of [['lantern','Frame','metal'],['potion','Bottle','glass'],['chest','Lid','wood'],['rock','Stone','stone']]){
    const args={...common,kind}
    const local=render(args,call('style.get').result.style)
    assert.equal(local.layers.find(x=>x.name===part).material,expect)
    const p=call('generator.preview',args).result
    assert.equal(p.materialLayers.find(l=>l.name===part).material,expect)
    const {asset}=call('generator.create',args).result
    const layer=asset.layers.find(x=>x.name===part)
    assert.equal(layer.nativeMaterial.kind,expect)
    assert.equal(call('render.preview',{assetId:asset.id}).result.data,local.png.toString('base64'))
    const proposal=call('material_regions.preview',{assetId:asset.id,layerId:layer.id}).result
    assert.ok(proposal.regions.length)
    assert.ok(proposal.regions.every(x=>x.material===expect&&x.evidence==='generator-material'))
    if(kind==='lantern'){
      const handle=asset.layers.find(x=>x.name==='Handle')
      assert.equal(handle.nativeMaterial.kind,'mixed')
      const r=call('material_regions.preview',{assetId:asset.id,layerId:handle.id}).result
      assert.ok(r.regions.every(x=>x.material==='unknown'))
    }
  }
})
test('material declarations survive project reopen but are not applied to edited layer pixels',t=>{
  const call=setup(t)
  const {asset}=call('generator.create',{...common,kind:'potion'}).result
  const layer=asset.layers.find(l=>l.name==='Bottle')
  const portable=call('project.export_file').result.data
  const id=call('project.import_file',{data:portable}).result.id
  const key={projectId:id,assetId:asset.id,layerId:layer.id}
  assert.equal(call('material_regions.preview',key).result.regions[0].evidence,'generator-material')
  call('draw.set_pixel',{...key,x:4,y:4,color:'#e96b36'})
  assert.equal(call('material_regions.preview',key).result.regions[0].material,'unknown')
})
test('region overlay excludes selected-layer pixels that do not contribute visibly',t=>{
  const call=setup(t)
  const {asset}=call('asset.create',{name:'Occlusion probe',width:16,height:16}).result
  const layerId=asset.layers[0].id, assetId=asset.id
  call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,
    color:'#a55b35',points:[[2,2],[9,9]]})
  const cap=call('layer.create',{assetId,name:'Unrelated cover'}).result.layerId
  call('draw.stroke',{assetId,layerId:cap,kind:'rectangle',filled:true,
    color:'#4466ab',points:[[2,2],[5,9]]})
  const result=call('material_regions.preview',{assetId,layerId}).result
  assert.equal(result.nonContributingPixels,32)
  assert.deepEqual(result.regions.map(x=>x.bounds),[{x:6,y:2,w:4,h:8}])
  call('draw.stroke',{assetId,layerId:cap,kind:'rectangle',filled:true,
    color:'#4466ab',points:[[2,2],[9,9]]})
  const fully=call('material_regions.analysis_packet',{assetId,layerId}).result
  assert.deepEqual(fully.regions,[])
})
