import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bounds, decode, region } from '../core/raster.js'
import { solveSkeleton, skeletonToWorld } from '../core/skeleton.js'

test('field tools have readable four-direction poses, planted feet and aligned export cues', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  const actions = [
    ['mine', 'Pickaxe', 'mine_impact', 7, 4],
    ['scythe', 'Scythe', 'cut_grass', 7, 3],
    ['fish-cast', 'Fishing rod', 'cast_line', 6, 4],
  ]
  const aligned = (joint, point) => Math.hypot(joint.x - point[0], joint.y - point[1]) < 1e-6
  try {
    const master = run('generator.create_character', { facing: 'all', motion: 'modular-study', handProp: 'lantern' })
    const { p } = engine.store.load('woodland')
    for (const [direction, assetId] of Object.entries(master.directionSet.members)) {
      const a = p.assets[assetId]
      const prop = a.layers.find(({ name }) => name === 'Hand prop').id
      for (const [tag, name, event, count, eventIndex] of actions) {
        const layer = a.layers.find((layer) => layer.name === name)
        assert.equal(bounds(engine.store.render(a, 0, layer.id)), null)
        assert.deepEqual(a.clips.find((clip) => clip.tag === tag), { tag, direction, loop: false })
        const frames = a.frames.flatMap((frame, index) => frame.tag === tag ? [index] : [])
        assert.equal(frames.length, count)
        assert.deepEqual(frames.flatMap((index) => a.frames[index].event ?? []), [event])
        assert.equal(a.frames[frames[eventIndex]].event, event)
        const images = new Set()
        for (const index of frames) {
          const frame = a.frames[index]
          const joints = solveSkeleton(a.skeleton, frame)
          for (const foot of ['near-foot', 'far-foot']) assert.ok(aligned(joints.get(foot), frame.ikTargets[foot]))
          const support = frame.ikTargets['far-hand']
          if (tag !== 'scythe') {
            assert.equal(support.boneId, 'near-hand')
            const grip = skeletonToWorld({ joint: joints.get('near-hand'), pivot: [0, 0] }, ...support.offset)
            assert.ok(aligned(joints.get('far-hand'), grip))
          }
          assert.equal(frame.overrides[prop].opacity, 0)
          const box = bounds(engine.store.render(a, index, layer.id))
          assert.ok(box && box.x > 0 && box.y > 0 && box.x + box.w < a.width && box.y + box.h < a.height,
            direction + ' ' + tag + ' clips the tool at frame ' + index)
          images.add(engine.store.render(a, index).data.toString('base64'))
        }
        assert.ok(images.size >= 5)
      }
    }
    const { data, metadata } = run('character.export_direction_set', { assetId: master.assetId, tags: actions.map(([tag]) => tag) })
    const files = unzipSync(Buffer.from(data, 'base64'))
    const sheet = decode(Buffer.from(files['sheet.png']))
    assert.deepEqual(JSON.parse(Buffer.from(files['animations.json'])), metadata)
    assert.equal(metadata.frames.length, 80)
    assert.equal(metadata.clips.length, 12)
    for (const frame of metadata.frames.filter(({ event }) => event)) {
      assert.deepEqual(region(sheet, ...frame.rect), engine.store.render(p.assets[frame.assetId], frame.index))
    }
  } finally {
    engine.store.db.close()
  }
})
