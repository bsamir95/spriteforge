import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { skeletonContacts } from '../core/skeleton.js'
import { bounds } from '../core/raster.js'

test('generated Orc keeps all axial and side walking contacts planted, with reachable sprint targets and readable boots', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (tool, args) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const { assetId } = run('generator.create_character', {
    motion: 'modular-study', facing: 'all', archetype: 'orc', actionPack: 'extended', scale: 1,
  })
  const { p } = engine.store.load('woodland')
  const members = Object.entries(p.assets[assetId].directionSet.members)
  assert.equal(members.length, 4)
  const speed = 8 / .76
  const velocities = { down: [0, speed], left: [-speed, 0], right: [speed, 0], up: [0, -speed] }
  const contacts = members.flatMap(([direction, id]) =>
    [['near-foot', 0, 4], ['far-foot', 4, 7]].map(([boneId, start, end]) => ({
      assetId: id, boneId, start, end, tag: 'walk', velocity: velocities[direction],
      axis: velocities[direction][0] ? 'x' : 'y',
    })))
  const { validation } = run('quality.audit_animation', { assetId, linkedSet: true, tags: ['walk'], contacts })
  assert.equal(validation.contacts.length, 8)
  assert.equal(validation.status, 'Passed', JSON.stringify(validation.issues))
  assert.ok(validation.contacts.every(({ drift }) => drift <= .5))
  for (const [direction, id] of members) {
    const a = p.assets[id]
    assert.equal(a.layers.filter(({ name }) => /^(Near|Far) boot$/.test(name)).length, 2)
    const walk = a.frames.flatMap((f, i) => f.tag === 'walk' ? [i] : [])
    assert.equal(walk.length, 8)
    assert.equal(walk.reduce((ms, i) => ms + a.frames[i].duration, 0), 760)
    for (const [position, i] of walk.entries()) {
      const image = engine.store.render(a, i)
      const name = (position < 4 ? 'Near' : 'Far') + ' boot'
      const layer = engine.store.render(a, i, a.layers.find((l) => l.name === name).id)
      const boot = bounds(layer)
      assert.ok(boot && boot.x > 0 && boot.y + boot.h < a.height)
      let shared = 0
      for (let px = 0; px < layer.data.length; px += 4) {
        if (layer.data[px + 3] && layer.data.readUInt32BE(px) === image.data.readUInt32BE(px)) shared++
      }
      assert.ok(shared >= 5, direction + ' walk ' + position + ': supporting boot pixels should survive compositing')
    }
    const sprint = a.frames.filter(({ tag }) => tag === 'sprint')
    assert.equal(sprint.length, 8)
    for (const [position, f] of sprint.entries()) {
      const result = skeletonContacts(a.skeleton, f)
      assert.equal(result.length, 4)
      assert.ok(result.every(({ error }) => error < 1e-6),
        direction + ' sprint ' + position + ': ' + JSON.stringify(result))
    }
  }
})
