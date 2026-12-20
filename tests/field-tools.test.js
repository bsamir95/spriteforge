import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bounds, decode, get, region } from '../core/raster.js'
import { solveSkeleton, skeletonToWorld } from '../core/skeleton.js'

test('field tools have readable four-direction poses, planted feet and aligned export cues', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  const actions = [
    ['mine', 'Pickaxe', 7, { 4: 'mine_impact' }],
    ['scythe', 'Scythe', 7, { 3: 'cut_grass' }],
    ['fish-cast', 'Fishing rod', 6, { 4: 'cast_line', 5: 'line_land' }],
    ['fish-wait', 'Fishing rod', 4, {}],
    ['fish-reel', 'Fishing rod', 6, { 2: 'reel_pull', 5: 'line_clear' }],
    ['dig', 'Shovel', 7, { 2: 'dig_ground', 4: 'lift_soil' }],
  ]
  const aligned = (joint, point) => Math.hypot(joint.x - point[0], joint.y - point[1]) < 1e-6
  try {
    const master = run('generator.create_character', { facing: 'all', motion: 'modular-study', handProp: 'lantern' })
    const { p } = engine.store.load('woodland')
    for (const [direction, assetId] of Object.entries(master.directionSet.members)) {
      const a = p.assets[assetId]
      const prop = a.layers.find(({ name }) => name === 'Hand prop').id
      const sword = a.layers.find(({ name }) => name === 'Sword').id
      const attack = a.frames.findIndex(({ tag }) => tag === 'attack')
      const render = (frame) => run('render.preview', { assetId, frame }).data
      const probe = a.frames.flatMap(({ tag }, index) => actions.some(([tool]) => tag === tool) ? [index] : [])
      const before = new Map([...probe, attack].map((index) => [index, render(index)]))
      run('layer.update', { assetId, layerId: sword, patch: { visible: false } })
      for (const index of probe) {
        assert.equal(render(index), before.get(index), direction + ' ' + a.frames[index].tag + ' leaked its sword at frame ' + index)
      }
      assert.notEqual(render(attack), before.get(attack), direction + ' attack must retain its sword')
      run('layer.update', { assetId, layerId: sword, patch: { visible: true } })
      const lineLayer = a.layers.find(({ name }) => name === 'Fishing line').id
      for (const [tag, name, count, events] of actions) {
        const layer = a.layers.find((layer) => layer.name === name)
        assert.equal(bounds(engine.store.render(a, 0, layer.id)), null)
        assert.deepEqual(a.clips.find((clip) => clip.tag === tag), { tag, direction, loop: tag === 'fish-wait' })
        const frames = a.frames.flatMap((frame, index) => frame.tag === tag ? [index] : [])
        assert.equal(frames.length, count)
        assert.deepEqual(frames.map((index) => a.frames[index].event ?? null), frames.map((_, position) => events[position] ?? null))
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
          assert.equal(frame.overrides[sword].opacity, 0)
          const tool = engine.store.render(a, index, layer.id)
          const box = bounds(tool)
          assert.ok(box && box.x > 0 && box.y > 0 && box.x + box.w < a.width && box.y + box.h < a.height,
            direction + ' ' + tag + ' clips the tool at frame ' + index)
          const pos = frames.indexOf(index)
          const hooked = tag === 'fish-wait' || tag === 'fish-cast' && pos === 5 || tag === 'fish-reel' && pos < 4
          const string = engine.store.render(a, index, lineLayer)
          if (hooked) {
            const b = bounds(string)
            assert.ok(b && b.w + b.h >= 4, direction + ' ' + tag + ' has no legible line')
            let nearTip = false
            for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
              if (get(string, x, y)[3] && get(tool, x, y)[3]) nearTip = true
            }
            assert.ok(nearTip, direction + ' ' + tag + ' line detached from rod')
          } else assert.equal(bounds(string), null)
          images.add(engine.store.render(a, index).data.toString('base64'))
        }
        assert.ok(images.size >= (tag === 'fish-wait' ? 3 : 5), direction + ' ' + tag + ' lacks distinct poses')
      }
    }
    const { data, metadata } = run('character.export_direction_set', { assetId: master.assetId, tags: actions.map(([tag]) => tag) })
    const files = unzipSync(Buffer.from(data, 'base64'))
    const sheet = decode(Buffer.from(files['sheet.png']))
    assert.deepEqual(JSON.parse(Buffer.from(files['animations.json'])), metadata)
    assert.equal(metadata.frames.length, 148)
    assert.equal(metadata.clips.length, 24)
    for (const frame of metadata.frames.filter(({ event }) => event)) {
      assert.deepEqual(region(sheet, ...frame.rect), engine.store.render(p.assets[frame.assetId], frame.index))
    }
  } finally {
    engine.store.db.close()
  }
})
