import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import '../core/pixel-effects.js'
import { decode, get } from '../core/raster.js'

const read = data => decode(Buffer.from(data, 'base64'))
test('compact lean MCP returns both native effect images in before/after order', async () => {
  const client = new Client({ name: 'pixel-effects-transport-test', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  try {
    const call = (tool, args) => client.callTool({ name: 'system.invoke', arguments: { tool, args } })
    const { structuredContent: { result: { assetId } } } = await call('asset.create', { name: 'Contour test', width: 8, height: 8 })
    const { structuredContent: { result: { asset } } } = await client.callTool({ name: 'asset.inspect', arguments: { assetId } })
    const layerId = asset.layers[0].id
    const { structuredContent: painted } = await call('draw.set_pixel', { assetId, layerId, x: 3, y: 3, color: '#bbaa00' })
    const response = await call('pixel_effect.preview', { assetId, layerId, effect: { type: 'outline', color: '#332233' } })
    assert.equal(response.structuredContent.version, painted.version)
    assert.equal(response.structuredContent.result.changed, true)
    assert.equal(response.structuredContent.result.before, undefined)
    const images = response.content.filter(({ type }) => type === 'image')
    assert.equal(images.length, 2)
    assert.equal(get(read(images[0].data), 3, 2)[3], 0)
    assert.deepEqual(get(read(images[1].data), 3, 2), [51,34,51,255])
  } finally { await client.close() }
})
function fixture(t, edge = false) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (tool, args) => {
    const response = engine.call(tool, args)
    assert.ok(response.ok, response.error?.message)
    return response.result
  }
  const { assetId, asset } = run('asset.create', { name: 'Color pilot', width: 11, height: 9 })
  const layerId = asset.layers[0].id, target = { assetId, layerId }
  run('draw.stroke', { ...target, points: [[edge ? 0 : 3, 2], [7, 6]], kind: 'rectangle', filled: true, color: '#aacc55' })
  const layer = run('layer.create', { assetId, name: 'Details' }).layerId
  run('draw.set_pixel', { assetId, layerId: layer, x: 2, y: 2, color: '#f06020' })
  return { engine, run, target, version: () => engine.store.row('woodland').version,
    state: () => engine.store.load('woodland').p }
}
test('large outline explicitly reports reduced preview size and retains full native pixels in the copy',(t)=>{
  const {run,version}=fixture(t)
  const {assetId,asset}=run('asset.create',{name:'Wide contour',width:384,height:288})
  const layerId=asset.layers[0].id
  run('draw.stroke',{assetId,layerId,points:[[110,90],[130,110]],kind:'rectangle',filled:true,color:'#aacc55'})
  run('style.update',{patch:{outline:2,outlineColor:'#335577',locked:false}})
  const target={assetId,layerId,effect:{type:'outline',source:'project'}}
  const v=version(), p=run('pixel_effect.preview',target)
  assert.equal(version(),v)
  assert.deepEqual(p.previewSize,{width:256,height:192,fullResolution:false})
  assert.deepEqual([read(p.after).w,read(p.after).h],[256,192])
  const copy=run('pixel_effect.apply',{...target,expectedVersion:v}).assetId
  const actual=read(run('render.preview',{assetId:copy}).data)
  assert.deepEqual([actual.w,actual.h],[384,288])
  assert.deepEqual(get(actual,108,95),[51,85,119,255])
  assert.equal(get(read(run('render.preview',{assetId}).data),108,95)[3],0)
})
test('pixel effect is a nonmutating 1 px contour preview and copy preserves all other layers', (t) => {
  const { run, target, version, state } = fixture(t)
  const outline = { ...target, effect: { type: 'outline', color: '#335577' } }
  const original = state().assets[target.assetId], old = version()
  const p = run('pixel_effect.preview', outline)
  assert.equal(version(), old)
  assert.deepEqual(state().assets[target.assetId], original)
  const before = read(p.before), after = read(p.after)
  assert.equal(get(before, 3, 1)[3], 0)
  assert.deepEqual(get(after, 3, 1), [51,85,119,255])
  assert.equal(get(after, 2, 1)[3], 0)
  assert.deepEqual(get(after, 3, 2), get(before, 3, 2))
  const copy = run('pixel_effect.apply', outline).assetId
  assert.notEqual(copy, target.assetId)
  assert.deepEqual(state().assets[target.assetId], original)
  assert.deepEqual(state().assets[copy].layers[1], original.layers[1])
  assert.equal(version(), old + 1)
})
test('contrary light directions mirror a dithered interior shade and preserve all alpha', (t) => {
  const { run, target } = fixture(t)
  const shade = light => run('pixel_effect.preview', { ...target, effect: { type: 'shade', color: '#335577', light, depth: 2, dither: true } })
  const left = shade('left'), right = shade('right')
  const before = read(left.before), after = read(left.after), mirrored = read(right.after)
  assert.notDeepEqual(after.data, before.data)
  assert.notDeepEqual(after.data, mirrored.data)
  for (let y = 0; y < before.h; y++) for (let x = 0; x < before.w; x++) {
    assert.equal(get(after, x, y)[3], get(before, x, y)[3])
    assert.deepEqual(get(after, x, y), get(mirrored, before.w - x - 1, y))
  }
  assert.deepEqual(get(after, 3, 4), get(before, 3, 4))
  assert.deepEqual(get(after, 7, 4), [51,85,119,255])
})
test('offset shadow uses exterior pixels, clipping, locked palette and animation are explicit errors', (t) => {
  const { engine, run, target } = fixture(t, true)
  const preview = effect => engine.call('pixel_effect.preview', { ...target, effect })
  const color = '#335577'
  assert.match(preview({ type: 'outline', color }).error.message, /margin/)
  assert.match(preview({ type: 'shadow', color, dx: -1, dy: 1 }).error.message, /margin/)
  const shadow = preview({ type: 'shadow', color, dx: 1, dy: 1 })
  assert.ok(shadow.ok)
  assert.equal(get(read(shadow.result.before), 8, 7)[3], 0)
  assert.equal(get(read(shadow.result.after), 8, 7)[3], 255)
  run('style.update', { patch: { locked: true } })
  assert.match(preview({ type: 'shade', color, light: 'top', depth: 2 }).error.message, /locked/)
  run('timeline.frame', { assetId: target.assetId, index: 0, action: 'duplicate' })
  assert.match(preview({ type: 'shade', color, light: 'top', depth: 2 }).error.message, /static/)
})

test('project contour uses reviewed width and color, skips original pixels and writes only a copy', t => {
  const { engine, run, target, version, state } = fixture(t)
  const layer = state().assets[target.assetId].layers[1].id
  run('draw.stroke', { assetId:target.assetId, layerId:layer, kind:'eraser', points:[[2,2]], color:'#000000' })
  run('style.update', { patch: { outline: 2, outlineColor:'#335577', locked:true, palette:['#335577'] } })
  const request={...target,effect:{type:'outline',source:'project'}}
  const old=version(), original=state().assets[target.assetId]
  const preview=run('pixel_effect.preview',request)
  assert.equal(version(),old)
  assert.deepEqual(preview.contour,{source:'project',width:2,color:'#335577'})
  const before=read(preview.before),after=read(preview.after)
  assert.deepEqual(get(after,3,0),[51,85,119,255])
  assert.deepEqual(get(after,2,1),[51,85,119,255])
  assert.equal(get(after,2,0)[3],0)
  assert.deepEqual(get(after,3,2),get(before,3,2))
  assert.match(engine.call('pixel_effect.apply',request).error.message,/Preview/)
  const copy=run('pixel_effect.apply',{...request,expectedVersion:old}).assetId
  assert.equal(version(),old+1)
  assert.deepEqual(state().assets[target.assetId],original)
  assert.deepEqual(engine.store.render(state().assets[copy]).data,after.data)
  assert.equal(engine.call('pixel_effect.apply',{...request,expectedVersion:old}).error.code,'CONFLICT')
})
test('project contour refuses unsupported values, clipping, protection, and overlap without writes', t => {
  const {engine,run,target,version,state}=fixture(t)
  const request={...target,effect:{type:'outline',source:'project'}}
  const reject=pattern=>{
    const before=version()
    assert.match(engine.call('pixel_effect.preview',request).error.message,pattern)
    assert.equal(version(),before)
  }
  for(const outline of [0,5,64]){
    run('style.update',{patch:{outline}})
    reject(/1–4 px/)
  }
  run('style.update',{patch:{outline:1,outlineColor:'#335577',locked:true,palette:['#222222']}})
  reject(/locked/)
  run('style.update',{patch:{locked:false}})
  reject(/visible layer/)
  const layer=state().assets[target.assetId].layers[1].id
  run('draw.stroke',{assetId:target.assetId,layerId:layer,kind:'eraser',points:[[2,2]],color:'#000000'})
  run('selection.create_mask',{assetId:target.assetId,x:3,y:1,width:1,height:1,mode:'rectangle'})
  run('protected_regions.save',{assetId:target.assetId,name:'Keep border'})
  reject(/protected area/)
  run('style.update',{patch:{outline:3}})
  reject(/margin/)
})
