import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { solveSkeleton } from '../core/skeleton.js'
import { bounds } from '../core/raster.js'

const accessories = ['braid-root', 'braid-tip', 'coat-root', 'coat-hem', 'scarf-root']
const signature = (asset) => asset.frames.map((frame) => Object.fromEntries(accessories.map((id) => [id, frame.bonePose[id]])))

test('secondary keys are adjustable, repeatable and independent of body poses and hand grips', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args = {}) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  const raw = (id) => engine.store.load('woodland').p.assets[id]
  try {
    for (const facing of ['down', 'up', 'right', 'left']) {
      const { assetId } = run('generator.create_character', { motion: 'modular-study', facing, character: 'orchard-keeper', hairstyle: 'long' })
      const original = raw(assetId)
      const scarf = original.layers.find(({ name }) => name === 'Scarf tail')
      assert.equal(original.skeleton.bindings.find(({ layerId }) => layerId === scarf.id).boneId, 'scarf-root')
      for (const { tag, loop } of original.clips) {
        const poses = original.frames.filter((frame) => frame.tag === tag)
        assert.ok(accessories.every((id) => poses[0].bonePose[id].degrees === 0))
        if (!loop && tag !== 'ko') assert.ok(accessories.every((id) => poses.at(-1).bonePose[id].degrees === 0))
      }
      const amplitude = (tag, id) => Math.max(...original.frames.filter((f) => f.tag === tag).map((f) => Math.abs(f.bonePose[id].degrees)))
      assert.ok(amplitude('run', 'braid-tip') > amplitude('idle', 'braid-tip'))
      assert.ok(original.frames.some((frame) => frame.tag === 'run' && frame.bonePose['braid-root'].degrees !== frame.bonePose['braid-tip'].degrees))
      run('character.secondary_motion', { assetId, hair: 0, coat: 0, scarf: 0 })
      const still = raw(assetId)
      assert.ok(still.frames.filter(({ tag }) => tag !== 'ko').every((frame) => accessories.every((id) => frame.bonePose[id].degrees === 0)))
      assert.deepEqual(still.layers, original.layers)
      run('character.secondary_motion', { assetId, hair: 100, coat: 100, scarf: 100 })
      const restored = raw(assetId)
      assert.deepEqual(signature(restored), signature(original))
      run('character.secondary_motion', { assetId, hair: 110, coat: 85, scarf: 120 })
      const revised = raw(assetId)
      const body = original.skeleton.bones.map(({ id }) => id).filter((id) => !accessories.includes(id))
      for (const [index, frame] of revised.frames.entries()) {
        const before = original.frames[index]
        assert.deepEqual(frame.ikTargets, before.ikTargets)
        assert.deepEqual([frame.duration, frame.event, frame.tag, frame.overrides], [before.duration, before.event, before.tag, before.overrides])
        const oldJoints = solveSkeleton(original.skeleton, before), newJoints = solveSkeleton(revised.skeleton, frame)
        for (const id of body) assert.deepEqual(newJoints.get(id), oldJoints.get(id))
        assert.ok(bounds(engine.store.render(revised, index)))
      }
      assert.deepEqual(revised.skeleton, original.skeleton)
      assert.notDeepEqual(signature(revised), signature(original))
    }
  } finally {
    engine.store.db.close()
  }
})
