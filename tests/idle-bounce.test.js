import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, decode, region } from '../core/raster.js'

test('Idle Bounce previews and bakes an exact whole-pixel lift, with editable keys and one Undo', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool,args) => {
    const r = engine.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r.result
  }
  const {assetId} = call('asset.create',{name:'Idle bounce',width:16,height:16})
  const edit = (tool,args) => call(tool,{assetId,...args})
  const inspect = () => edit('asset.inspect').asset
  const pixels = frame => decode(Buffer.from(edit('render.preview',{frame}).data,'base64'))
  const layerId = inspect().layers[0].id
  for (let i=0;i<2;i++) edit('timeline.frame',{index:i,action:'duplicate'})
  for (let i=0;i<3;i++) edit('draw.set_pixel',{frame:i,layerId,x:4,y:7,color:'#aa77ff'})
  edit('timeline.frame',{index:1,action:'update',event:'blink'})
  edit('skeleton.add_bone',{boneId:'root',offset:[8,8]})
  edit('skeleton.bind_layer',{layerId,boneId:'root',pivot:[8,8]})
  const old = inspect()
  const original = pixels(1)
  const expected = blit(bitmap(16,16),original,0,-2)
  const version = engine.store.row('woodland').version
  const preview = edit('timeline.preview_idle_bounce',{pixels:2})
  assert.equal(engine.store.row('woodland').version,version)
  assert.deepEqual(preview.frames.map(({lift})=>lift),[0,2,0])
  assert.deepEqual(region(decode(Buffer.from(preview.data,'base64')),16,0,16,16),expected)
  const {changed} = edit('timeline.idle_bounce',{pixels:2})
  assert.deepEqual(changed,[1])
  const after = inspect()
  assert.deepEqual(after.frames[0],old.frames[0])
  assert.deepEqual(after.frames[2],old.frames[2])
  assert.deepEqual(after.frames[1],{...old.frames[1],bonePose:{root:{y:-2}}})
  assert.deepEqual(pixels(1),expected)
  call('history.undo')
  assert.deepEqual(inspect().frames,old.frames)
  edit('draw.set_pixel',{frame:1,layerId,x:4,y:0,color:'#aa77ff'})
  const atEdge = engine.store.row('woodland').version
  const rejected = engine.call('timeline.idle_bounce',{assetId,pixels:2})
  assert.match(rejected.error?.message,/crop/)
  assert.equal(engine.store.row('woodland').version,atEdge)
})

test('linked Farmer bakes only selected facing and direction sheet matches the edited preview', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool,args) => {
    const r = engine.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r.result
  }
  const {assetId,directionSet} = call('generator.create_character',{archetype:'farmer',motion:'modular-study',facing:'all'})
  const args = {assetId,tag:'idle',pixels:2}
  const pictures = (id) => call('render.preview',{assetId:id,frame:1}).data
  const before = Object.entries(directionSet.members).map(([facing,id])=>[facing,pictures(id)])
  const preview = call('timeline.preview_idle_bounce',args)
  assert.ok(preview.frames[1].lift>0)
  call('timeline.idle_bounce',args)
  const artwork = decode(Buffer.from(pictures(assetId),'base64'))
  assert.deepEqual(artwork,blit(bitmap(artwork.w,artwork.h),decode(Buffer.from(before.find(([facing])=>facing==='down')[1],'base64')),0,-preview.frames[1].lift))
  for (const [facing,picture] of before) if (facing!=='down') assert.equal(pictures(directionSet.members[facing]),picture)
  const result = call('character.export_direction_set',{assetId,tags:['idle']})
  const files = unzipSync(Buffer.from(result.data,'base64'))
  const sheet = decode(Buffer.from(files['sheet.png']))
  const entry = result.metadata.frames.find(({direction,index})=>direction==='down'&&index===1)
  assert.deepEqual(region(sheet,...entry.rect),artwork)
  call('game.socket',{assetId,name:'held',point:[0,1]})
  const blocked = engine.call('timeline.idle_bounce',args)
  assert.match(blocked.error?.message,/gameplay sockets/)
})
