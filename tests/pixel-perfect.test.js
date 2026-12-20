import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, get } from '../core/raster.js'

test('opt-in corner cleanup does not erase old pixels; custom axes clip and undo in one step', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, args={}) => {
    const r = engine.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r.result
  }
  const {assetId} = call('asset.create',{width:16,height:16,name:'Pencil test'})
  const {asset:{layers:[{id:layerId}]}} = call('asset.inspect',{assetId})
  const ref={assetId,layerId}
  const draw = args => call('draw.stroke',{...ref,...args})
  const image = () => decode(Buffer.from(call('render.preview',{assetId}).data,'base64'))
  draw({points:[[3,2]],color:'#ee0000'})
  const baseline=image().data
  draw({points:[[2,2],[3,2],[3,3]],color:'#00aaee',pixelPerfect:true,mirror:'both',mirrorX:4.5,mirrorY:5})
  const b=image()
  assert.deepEqual(get(b,3,2),[238,0,0,255])
  assert.equal(get(b,6,2)[3],0)
  for (const [x,y] of [[2,2],[3,3],[7,2],[6,3],[2,8],[3,7],[7,8],[6,7]]) assert.deepEqual(get(b,x,y),[0,170,238,255])
  call('history.undo')
  assert.deepEqual(image().data,baseline)
  draw({points:[[2,2]],color:'#ffffff80',mirror:'x',mirrorX:-0.5})
  assert.equal(get(image(),2,2)[3],128)
  assert.equal(get(image(),13,2)[3],0)
  const sample = [[2,6],[3,6],[3,7],[8,10],[10,10],[10,11]]
  const seeded = pixelPerfect => {
    const {assetId} = call('asset.create',{width:16,height:16,name:'Seeded stroke'})
    call('draw.stroke',{assetId,points:sample,seed:420,pattern:'spray',pixelPerfect,mirror:'both',mirrorX:4.5,mirrorY:6})
    return decode(Buffer.from(call('render.preview',{assetId}).data,'base64')).data
  }
  assert.deepEqual(seeded(true),seeded(false),'seeded continuous spray keeps the legacy path')
  call('layer.update',{...ref,patch:{locked:true}})
  const bad=engine.call('draw.stroke',{...ref,points:[[4,4]],pixelPerfect:true})
  assert.ok(!bad.ok)
  assert.equal(get(image(),4,4)[3],0)
  call('layer.update',{...ref,patch:{locked:false}})
  call('selection.create_mask',{assetId,mode:'rectangle',x:5,y:5,width:3,height:3})
  draw({points:[[5,5],[6,5],[6,6]],pixelPerfect:true})
  assert.equal(get(image(),6,5)[3],255,'selection retains legacy stroke geometry')
  draw({kind:'eraser',points:[[5,5],[6,5],[6,6]],pixelPerfect:true})
  assert.equal(get(image(),6,5)[3],0,'eraser remains unmodified')
})
