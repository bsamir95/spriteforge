import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { familyStyles } from '../core/style-family-schema.js'

test('all five linked styles can open as independent layered raster drafts', t => {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const call = (tool, args = {}) => {
    const r = e.call(tool, args)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r
  }
  const {assetId} = call('style_family.create', {name:'Layered prop', width:64, height:48,
    style:'cartoon', pivot:[.25,.75], category:'Props',layers:[
      {name:'Wall',paths:[{id:'wall',role:'base',d:'M8 8 H48 V42 H8 Z'}]},
      {name:'Glass',paths:[{id:'window',role:'glass',d:'M12 12 H36 V28 H12 Z'}]},
    ]}).result
  const family = () => call('asset.inspect',{assetId}).result.asset
  const before=family()
  const preview=(style)=>call('style_family.preview',{assetId,style}).result.data
  for (const {id:style} of familyStyles) {
    const expected=preview(style)
    const r=call('style_family.fork_raster',{assetId,style})
    const copy=r.result.asset
    assert.notEqual(copy.id,assetId)
    assert.deepEqual(copy.layers.map(l=>l.name),['Wall','Glass'])
    assert.ok(copy.layers.every(l=>!l.vector&&!l.locked))
    assert.deepEqual([copy.width,copy.height,copy.pivot,copy.anchor,copy.category,copy.references],
      [64,48,before.pivot,before.anchor,'Props',[assetId]])
    assert.equal(copy.styleFamily,undefined)
    assert.equal(call('render.preview',{assetId:copy.id}).result.data,expected)
    assert.deepEqual(family(),before)
    call('history.undo')
    assert.equal(e.call('asset.inspect',{assetId:copy.id}).ok,false)
    call('history.redo')
    assert.equal(call('render.preview',{assetId:copy.id}).result.data,expected)
    call('timeline.frame',{assetId:copy.id,index:0,action:'duplicate'})
    call('canvas.write_region',{assetId:copy.id,layerId:copy.layers[1].id,x:15,y:15,width:1,height:1,rgba:'/wAA/w=='})
    assert.notEqual(call('render.preview',{assetId:copy.id}).result.data,expected)
    assert.equal(call('asset.inspect',{assetId:copy.id}).result.asset.frames.length,2)
    assert.equal(preview(style),expected)
    assert.deepEqual(family(),before)
  }
  const {version}=call('workspace.inspect')
  const saved=call('style_family.fork_raster',{assetId,expectedVersion:version,name:'Default test'})
  assert.equal(saved.version,version+1)
  assert.equal(saved.result.asset.name,'Default test')
  assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,preview('cartoon'))
  const stale=e.call('style_family.fork_raster',{assetId,expectedVersion:version})
  assert.equal(stale.error.code,'CONFLICT')
  assert.equal(call('workspace.inspect').version,saved.version)
})
