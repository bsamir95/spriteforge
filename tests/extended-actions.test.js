import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { extendedActionTags } from '../core/extended-actions.js'
import { bounds } from '../core/raster.js'
import { digest } from '../core/store.js'

function session(t) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (name, args) => {
    const response = engine.call(name, args)
    assert.ok(response.ok, name + ': ' + response.error?.message)
    return response.result
  }
  const raw = (assetId) => engine.store.load('woodland').p.assets[assetId]
  return { engine, run, raw }
}

test('extended clips give each linked view real editable poses and do not replace the default pack', (t) => {
  const { engine, run, raw } = session(t)
  const standard = run('generator.create_character', { motion: 'modular-study' })
  assert.equal(raw(standard.assetId).frames.length, 143)
  const extended = run('generator.create_character', { motion: 'modular-study', facing: 'all', actionPack: 'extended' })
  for (const [direction, id] of Object.entries(extended.directionSet.members)) {
    const a = raw(id)
    assert.deepEqual(a.clips.slice(-extendedActionTags.length).map(({tag}) => tag), extendedActionTags)
    assert.ok(a.frames.length < 240)
    assert.ok(a.clips.every((clip) => clip.direction === direction))
    for (const tag of extendedActionTags) {
      const keys = a.frames.flatMap((frame, index) => frame.tag === tag ? [index] : [])
      const images = new Set()
      for (const index of keys) {
        const b = engine.store.render(a, index), box = bounds(b)
        assert.ok(box && box.x > 0 && box.y > 0 && box.x + box.w < a.width && box.y + box.h < a.height,
          'Clipping risk: ' + direction + ' ' + tag + ' ' + index + ' ' + JSON.stringify(box))
        images.add(digest(b.data))
      }
      assert.ok(images.size >= 2, 'No distinct poses: '+direction+' '+tag)
    }
  }
  const { metadata } = run('character.export_direction_set', { assetId: extended.assetId, tags: ['heavy-attack', 'open', 'talk', 'death'] })
  assert.equal(metadata.clips.length, 16)
  assert.equal(metadata.frames.filter(({ event }) => event === 'open_contact').length, 4)
  assert.equal(metadata.frames.filter(({ event }) => event === 'death_settled').length, 4)
})

test('archetype clothing is separate and preset roles look different at native size', (t) => {
  const { engine, run, raw } = session(t)
  const knight = run('generator.create_character', { motion: 'modular-study', facing: 'down', archetype: 'temple-knight' })
  const orc = run('generator.create_character', { motion: 'modular-study', facing: 'down', archetype: 'orc', bodyShape: 'compact' })
  const both = [raw(knight.assetId),raw(orc.assetId)]
  assert.notEqual(digest(engine.store.render(both[0]).data), digest(engine.store.render(both[1]).data))
  for(const [index, names] of [['Temple helmet','Temple mantle','Temple crest'], ['Orc hairline','Orc pauldrons','Orc tusks']].entries()){
    const a = both[index]
    for(const name of names){
      const l = a.layers.find((layer) => layer.name === name)
      assert.ok(l)
      assert.ok(a.skeleton.bindings.some(({ layerId }) => layerId === l.id))
    }
    assert.ok(a.layers.filter(({name})=>name.startsWith('Scarf')).every((l)=>!l.visible))
  }
})
