import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, bounds, decode, region } from '../core/raster.js'
import { solveSkeleton } from '../core/skeleton.js'

test('skeletal traveler keeps planted feet in world space and waters with the same rig', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const { assetId, asset } = call('generator.create_character', { motion: 'rig-study' })
    assert.equal(asset.skeleton.bones.length, 16)
    assert.equal(asset.skeleton.chains.length, 4)
    assert.deepEqual(asset.clips.map(({ tag, loop }) => [tag, loop]), [['walk', true], ['water', false]])
    const shots = asset.frames.map((_, frame) =>
      decode(Buffer.from(call('render.preview', { assetId, frame }).data, 'base64')),
    )
    const joints = asset.frames.map((frame) => solveSkeleton(asset.skeleton, frame))
    for (const [index, key] of [[0, 'near-foot'], [4, 'far-foot']]) {
      const worldContact = joints.slice(index, index + 4).map((frame, offset) => {
        const { x, y } = frame.get(key)
        return [Math.round(x) + index + offset, Math.round(y)]
      })
      assert.ok(worldContact.every(([x, y]) => x === worldContact[0][0] && y === 27))
    }
    assert.ok(shots.slice(0, 8).map(bounds).every(({ y, h }) => y + h === 29))
    const changes = (a, b) => {
      let difference = 0
      for (let i = 0; i < a.data.length; i += 4)
        if (a.data.readUInt32LE(i) !== b.data.readUInt32LE(i)) difference++
      return difference
    }
    const walk = shots.slice(0, 8)
    const seam = changes(walk.at(-1), walk[0])
    assert.ok(seam > 0 && seam <= Math.max(...walk.slice(1).map((image, i) => changes(walk[i], image))))
    for (const [index, frame] of asset.frames.entries()) {
      for (const [id, [x, y]] of Object.entries(frame.ikTargets)) {
        const solved = joints[index].get(id)
        assert.ok(Math.hypot(x - solved.x, y - solved.y) < 1e-6)
      }
    }
    assert.deepEqual(asset.frames.flatMap(({ event }) => event ? [event] : []), ['step_near', 'step_far', 'pour'])
    const layers = new Map(asset.layers.map(({ name, id }) => [name, id]))
    const can = layers.get('Watering can')
    assert.equal(asset.skeleton.bindings.find(({ layerId }) => layerId === can).boneId, 'near-hand')
    assert.ok(asset.frames[10].layerOrder.indexOf(can) > asset.frames[10].layerOrder.indexOf(layers.get('Near glove')))

    const zip = Buffer.from(call('export.asset', { assetId, format: 'parts' }).data, 'base64')
    const files = unzipSync(zip)
    const texture = decode(Buffer.from(files['parts.png']))
    const parts = JSON.parse(Buffer.from(files['parts.json']))
    for (const [index, frame] of parts.frames.entries()) {
      const rebuilt = bitmap(...parts.size)
      for (const { layer, cel, x, y, opacity } of frame.parts)
        if (parts.layers[layer].visible) blit(rebuilt, region(texture, ...parts.rects[cel]), x, y, opacity)
      assert.deepEqual(rebuilt, shots[index])
    }
    const changed = call('skeleton.target', { assetId, index: 1, chainId: 'near-hand', target: [16, 22] })
    assert.notDeepEqual(render(1), shots[1])
    const posed = call('skeleton.pose', { assetId, index: 1, boneId: 'head', degrees: 15 })
    assert.equal(posed.asset.frames[1].bonePose.head.degrees, 15)
    assert.deepEqual(changed.asset.frames[1].ikTargets['near-hand'], [16, 22])
    const project = call('project.import_file', { data: call('project.export_file', {}).data })
    assert.deepEqual(render(1, project.id), render(1))

    function render(frame, projectId) {
      return decode(Buffer.from(call('render.preview', { assetId, frame, projectId }).data, 'base64'))
    }
  } finally {
    engine.store.db.close()
  }
})
