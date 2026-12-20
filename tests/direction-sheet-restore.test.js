import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, zipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { characterDirections, eightCharacterDirections } from '../core/direction-set.js'

function session(t) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  return {
    engine, project: () => engine.store.load('woodland').p,
    run: (name, args) => {
      const reply = engine.call(name, args)
      assert.ok(reply.ok, name + ': ' + reply.error?.message)
      return reply.result
    },
  }
}

function semantic(meta) {
  return { ...meta, frames: meta.frames.map(({ assetId, index, hitboxes, hurtboxes, ...frame }) => ({...frame, hitboxes: hitboxes ?? [], hurtboxes: hurtboxes ?? []})) }
}

test('directional ZIP and selected PNG/JSON restore eight flattened views and exact held playback', (t) => {
  const { engine, run, project } = session(t)
  const original = run('character.create_direction_set', { name: 'Original', directionCount: 8, views:
    Object.fromEntries(eightCharacterDirections.map(d => [d, { kind: 'blank' }])) })
  const diagonal = original.directionSet.members['up-right']
  run('draw.set_pixel', { assetId: diagonal, x:5, y:8, color:'#da5934' })
  run('timeline.frame', { assetId: diagonal, index:0, action:'duplicate' })
  run('timeline.frame', { assetId: diagonal, index:1, action:'update', duration:178, event:'turn' })
  run('timeline.clip', { assetId: diagonal, tag:'Idle', direction:'up-right', order:[1,0,1], loop:false })
  run('asset.update', { assetId:diagonal, patch:{ anchor:[.35,.9], pivot:[.4,.6] } })
  run('game.frame_boxes', { assetId:diagonal, index:1, hitboxes:[{name:'tool',x:3,y:6,width:4,height:5}] })
  run('game.socket', { assetId:diagonal, name:'hand',point:[5,9] })
  const initial = run('character.export_direction_set', { assetId:diagonal, tags:['Idle'],columns:1 })
  const files = unzipSync(Buffer.from(initial.data,'base64'))
  const sheet = run('image.import', { name:'Sheet',png:Buffer.from(files['sheet.png']).toString('base64') })
  const restored = [
    run('character.import_direction_set',{name:'ZIP return', data:initial.data}),
    run('spritesheet.restore_directional',{assetId:sheet.assetId,metadata:initial.metadata,name:'PNG return'}),
  ]
  for (const entry of restored) {
    assert.equal(entry.flattened,true)
    assert.deepEqual(Object.keys(entry.directionSet.members),eightCharacterDirections)
    const views = Object.values(entry.directionSet.members).map(id => project().assets[id])
    assert.ok(views.every(a=>a.layers.length===1 && !a.skeleton && !a.gameSockets && a.layers[0].name==='Flattened artwork'))
    assert.deepEqual(views.at(-1).clips[0].order,[1,0,1])
    assert.deepEqual(views.at(-1).frames.map(({duration,event})=>[duration,event]),[[125,undefined],[178,'turn']])
    const reexported=run('character.export_direction_set',{assetId:entry.assetId,tags:['Idle'],columns:1})
    assert.deepEqual(semantic(reexported.metadata),semantic(initial.metadata))
    assert.deepEqual(unzipSync(Buffer.from(reexported.data,'base64'))['sheet.png'],files['sheet.png'])
  }
  const tampered=structuredClone(initial.metadata)
  tampered.clips.at(-1).frames[0]=tampered.clips[0].frames[0]
  const broken=Buffer.from(zipSync({ ...files,'animations.json':Buffer.from(JSON.stringify(tampered)) })).toString('base64')
  const before=Object.keys(project().assets)
  assert.equal(engine.call('character.import_direction_set',{ data:broken }).ok,false)
  assert.deepEqual(Object.keys(project().assets),before)
  // The pre-existing single-asset restore path still accepts its old format.
  const old=run('spritesheet.restore',{assetId:sheet.assetId,metadata:{width:initial.metadata.size[0],height:initial.metadata.size[1],
    scale:1,frames:[{id:'hero',rect:[0,0,32,32],sourceSize:[32,32],trim:[0,0,32,32],duration:95,tag:'idle',rotated:false}]}})
  assert.equal(project().assets[old.assetId].frames[0].duration,95)
})

test('all 37 explicitly selected clips export and restore on a real four-view extended character', (t) => {
  const { run, project } = session(t)
  const original=run('generator.create_character',{motion:'modular-study',facing:'all',actionPack:'extended'})
  const a=project().assets[original.assetId]
  const tags=a.clips.map(c=>c.tag)
  assert.equal(tags.length,37)
  const initial=run('character.export_direction_set',{assetId:a.id,tags})
  const restored=run('character.import_direction_set',{data:initial.data})
  assert.deepEqual(Object.keys(restored.directionSet.members),characterDirections)
  assert.deepEqual(project().assets[restored.assetId].clips.map(c=>c.tag),tags)
  assert.equal(initial.metadata.clips.length,37*4)
})
