import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bounds, get, map } from '../core/raster.js'
import { solveSkeleton, skeletonToWorld } from '../core/skeleton.js'

test('body variants preserve the master, face pixels, ground contacts and tool constraints in four directions', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args = {}) => {
    const response = engine.call(tool, args)
    assert.ok(response.ok, response.error?.message)
    return response.result
  }
  const raw = (id) => engine.store.load('woodland').p.assets[id]
  try {
    for (const facing of ['down', 'up', 'right', 'left']) {
      const { assetId } = run('generator.create_character', { motion: 'modular-study', facing, character: 'orchard-keeper', hairstyle: 'long' })
      const original = raw(assetId)
      const sourceFace = original.layers.find(({ name }) => name === 'Face')
      const face = engine.store.pixels(original, sourceFace.pixels)
      const faceBounds = bounds(face)
      const originalBounds = bounds(engine.store.render(original, 0))
      const tunicBounds = bounds(engine.store.pixels(original, original.layers.find(({ name }) => name === 'Tunic').pixels))
      for (const shape of ['compact', 'slender']) {
        const variant = run('character.retarget_body', { assetId, shape })
        const current = raw(variant.assetId)
        assert.deepEqual(raw(assetId), original)
        assert.deepEqual(current.clips, original.clips)
        assert.equal(current.width, original.width)
        assert.equal(current.height, original.height)
        assert.deepEqual(current.anchor, original.anchor)
        assert.deepEqual(current.skeleton.bones.map(({ id }) => id), original.skeleton.bones.map(({ id }) => id))
        assert.deepEqual(current.frames.map(({ tag, duration, event }) => [tag, duration, event]),
          original.frames.map(({ tag, duration, event }) => [tag, duration, event]))
        const newBounds = bounds(engine.store.render(current, 0))
        const newTunic = bounds(engine.store.pixels(current, current.layers.find(({ name }) => name === 'Tunic').pixels))
        assert.ok(shape === 'compact' ? newBounds.h < originalBounds.h : newTunic.w < tunicBounds.w)
        const newFace = engine.store.pixels(current, current.layers.find(({ name }) => name === 'Face').pixels)
        const faceShift = bounds(newFace)
        if (faceBounds) {
          assert.equal(faceShift.w, faceBounds.w)
          assert.equal(faceShift.h, faceBounds.h)
          assert.deepEqual(newFace, map(face, (_, x, y) => get(face, x - faceShift.x + faceBounds.x, y - faceShift.y + faceBounds.y)))
        }
        for (const frame of current.frames) {
          const joints = solveSkeleton(current.skeleton, frame)
          for (const chain of current.skeleton.chains) {
            const target = frame.ikTargets[chain.id], joint = joints.get(chain.endId)
            const [x, y] = Array.isArray(target) ? target : skeletonToWorld({ joint: joints.get(target.boneId), pivot: [0, 0] }, ...target.offset)
            assert.ok(Math.hypot(x - joint.x, y - joint.y) < 1e-5, `${facing} ${shape} ${frame.tag} ${chain.id}`)
          }
        }
        const donor = run('generator.create_character', { motion: 'modular-study', facing, bodyShape: shape, outfit: '#8c4960' })
        run('character.swap_attachment', { assetId: current.id, sourceAssetId: donor.assetId, slot: 'outfit' })
        assert.deepEqual(raw(current.id).frames, current.frames)
        assert.equal(engine.call('character.swap_attachment', { assetId: current.id, sourceAssetId: original.id, slot: 'outfit' }).ok, false)
      }
    }
  } finally {
    engine.store.db.close()
  }
})
