import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, bounds, decode, get, map, region } from '../core/raster.js'
import { solveSkeleton, skeletonToWorld } from '../core/skeleton.js'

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

test('tool study keeps both grips on the axe through chop and changes tools cleanly', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args = {}) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const { assetId, asset } = call('generator.create_character', { motion: 'tool-study' })
    assert.deepEqual(asset.clips.map(({ tag, loop }) => [tag, loop]), [
      ['walk', true], ['water', false], ['equip-axe', false], ['chop', false], ['equip-can', false],
    ])
    const id = (name) => asset.layers.find((layer) => layer.name === name).id
    const axeId = id('Axe'), canId = id('Watering can')
    const binding = asset.skeleton.bindings.find(({ layerId }) => layerId === axeId)
    assert.equal(binding.boneId, 'near-hand')
    const range = (tag) => asset.frames.flatMap((frame, index) => frame.tag === tag ? [index] : [])
    const render = (frame, layerId, projectId) =>
      decode(Buffer.from(call('render.preview', { assetId, frame, layerId, projectId }).data, 'base64'))
    const chop = range('chop')
    assert.equal(chop.length, 8)
    assert.deepEqual(chop.flatMap((index) => asset.frames[index].event ?? []), ['contact'])

    function checkGrips(frame) {
      const joints = solveSkeleton(asset.skeleton, frame)
      const near = joints.get('near-hand'), far = joints.get('far-hand')
      const target = frame.ikTargets['far-hand']
      assert.equal(target.boneId, 'near-hand')
      const [x, y] = skeletonToWorld({ joint: near, pivot: [0, 0] }, ...target.offset)
      assert.ok(Math.hypot(far.x - x, far.y - y) < 1e-6)
      assert.ok(Math.abs(1 - Math.cos(far.angle - near.angle)) < 1e-10)
    }
    for (const index of [...range('equip-axe'), ...chop, ...range('equip-can')]) {
      const can = Boolean(bounds(render(index, canId)))
      assert.notEqual(Boolean(bounds(render(index, axeId))), can)
      if (!can) checkGrips(asset.frames[index])
      const { x, y, w, h } = bounds(render(index))
      assert.ok(x > 0 && y > 0 && x + w < 32 && y + h < 32, 'no cell-edge contact in frame ' + index)
    }
    assert.deepEqual(render(range('water').at(-1)), render(range('equip-axe')[0]))
    assert.deepEqual(render(range('equip-axe').at(-1)), render(chop[0]))
    assert.deepEqual(render(chop.at(-1)), render(range('equip-can')[0]))
    assert.deepEqual(render(range('equip-can').at(-1)), render(range('water')[0]))

    const sheet = unzipSync(Buffer.from(call('export.asset', { assetId, tag: 'chop', format: 'sheet', columns: 8 }).data, 'base64'))
    const image = decode(Buffer.from(sheet['sheet.png']))
    const meta = JSON.parse(Buffer.from(sheet['sheet.json']))
    for (const { frame, rect } of meta.frames) assert.deepEqual(region(image, ...rect), render(frame))
    const manifest = call('export.engine', { ids: [assetId], engine: 'godot' }).metadata
    const exportedChop = manifest.clips.find(({ tag }) => tag === 'chop')
    assert.equal(exportedChop.loop, false)
    assert.deepEqual(exportedChop.frames.flatMap(({ event }) => event ?? []), ['contact'])

    const key = chop[3]
    const edited = call('skeleton.pose', { assetId, index: key, boneId: 'near-hand', degrees: -25 })
    checkGrips(edited.asset.frames[key])
    assert.equal(engine.call('skeleton.target', {
      assetId, index: key, chainId: 'near-hand', target: { boneId: 'far-hand', offset: [0, 0] },
    }).ok, false)
    const file = call('project.export_file')
    const copy = call('project.import_file', { data: file.data })
    assert.deepEqual(render(key, undefined, copy.id), render(key))
  } finally {
    engine.store.db.close()
  }
})

test('Orchard Keeper reuses the humanoid with independent braid and coat animation', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const traveler = call('generator.create_character', { motion: 'tool-study' })
    const keeper = call('generator.create_character', {
      motion: 'tool-study', character: 'orchard-keeper', hairstyle: 'long',
    })
    assert.equal(keeper.asset.name, 'Orchard Keeper')
    assert.equal(keeper.asset.skeleton.bones.length, 20)
    assert.deepEqual(keeper.asset.skeleton.bones.slice(0, 16), traveler.asset.skeleton.bones)
    assert.deepEqual(keeper.asset.skeleton.chains, traveler.asset.skeleton.chains)
    assert.deepEqual(keeper.asset.clips, traveler.asset.clips)
    const render = (assetId, frame, layerId) =>
      decode(Buffer.from(call('render.preview', { assetId, frame, layerId }).data, 'base64'))
    assert.notDeepEqual(render(traveler.assetId, 0), render(keeper.assetId, 0))
    for (const name of ['Braid end', 'Coat hem']) {
      const layer = keeper.asset.layers.find((l) => l.name === name)
      assert.ok(bounds(render(keeper.assetId, 0, layer.id)))
      assert.ok(new Set(Array.from({ length: 8 }, (_, i) => render(keeper.assetId, i, layer.id).data.toString('hex'))).size > 3)
    }
    for (const [index, frame] of keeper.asset.frames.entries()) {
      const rest = traveler.asset.frames[index]
      const joints = solveSkeleton(keeper.asset.skeleton, frame)
      const oldJoints = solveSkeleton(traveler.asset.skeleton, rest)
      for (const id of ['near-foot', 'far-foot', 'near-hand', 'far-hand']) assert.deepEqual(joints.get(id), oldJoints.get(id))
      const box = bounds(render(keeper.assetId, index))
      assert.ok(box.x > 0 && box.y > 0 && box.x + box.w < 32 && box.y + box.h < 32)
    }
    for (const [last, first] of [[13, 14], [17, 18], [25, 26], [29, 8]])
      assert.deepEqual(render(keeper.assetId, last), render(keeper.assetId, first))
  } finally {
    engine.store.db.close()
  }
})

test('custom artwork can reuse a template and author a skeleton from its own layers', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args = {}) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const donor = call('generator.create_character', { motion: 'tool-study' })
    const { assetId, asset } = call('asset.create', { name: 'Custom Sprout', width: 32, height: 32 })
    const torso = asset.layers[0].id
    call('layer.update', { assetId, layerId: torso, patch: { name: 'Tunic' } })
    call('draw.set_pixel', { assetId, layerId: torso, x: 16, y: 18, color: '#d0a060' })
    const custom = call('skeleton.reuse', { assetId, templateId: donor.assetId })
    assert.equal(custom.asset.frames.length, donor.asset.frames.length)
    assert.deepEqual(custom.asset.clips, donor.asset.clips)
    assert.deepEqual(custom.asset.skeleton.bindings, [
      { layerId: custom.asset.layers[0].id, boneId: 'torso', pivot: [16, 18] },
    ])
    assert.ok(!call('asset.inspect', { assetId }).asset.skeleton)
    const pose = decode(Buffer.from(call('render.preview', { assetId: custom.assetId, frame: 0 }).data, 'base64'))
    assert.deepEqual(pose.data.subarray((18 * 32 + 16) * 4, (18 * 32 + 17) * 4), Buffer.from([208, 160, 96, 255]))

    call('skeleton.add_bone', { assetId, boneId: 'root', offset: [16, 18] })
    call('skeleton.add_bone', { assetId, boneId: 'joint', parentId: 'root', offset: [4, 0] })
    call('skeleton.add_bone', { assetId, boneId: 'tip', parentId: 'joint', offset: [4, 0] })
    call('skeleton.add_chain', { assetId, chainId: 'tip', upperId: 'root', lowerId: 'joint', endId: 'tip', bend: 1 })
    call('skeleton.bind_layer', { assetId, layerId: torso, boneId: 'tip', pivot: [16, 18] })
    const moved = call('skeleton.target', { assetId, index: 0, chainId: 'tip', target: [19, 20] })
    const tip = solveSkeleton(moved.asset.skeleton, moved.asset.frames[0]).get('tip')
    assert.ok(Math.hypot(tip.x - 19, tip.y - 20) < 1e-6)
    const rest = call('skeleton.rest_pose', { assetId, boneId: 'joint', offset: [5, 0] })
    assert.deepEqual(rest.asset.skeleton.bones[1].offset, [5, 0])
    assert.equal(engine.call('skeleton.rest_pose', { assetId, boneId: 'joint', offset: [0, 0] }).ok, false)
    const copied = call('project.import_file', { data: call('project.export_file').data })
    const portable = call('asset.inspect', { assetId: custom.assetId, projectId: copied.id })
    assert.deepEqual(portable.asset.skeleton, custom.asset.skeleton)
  } finally {
    engine.store.db.close()
  }
})

test('farming study hands off a basket without slipping or changing poses across clips', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    for (const character of ['forest-traveler', 'orchard-keeper']) {
      const { assetId, asset } = call('generator.create_character', { character, motion: 'farm-study', hairstyle: 'long' })
      const indices = (tag) => asset.frames.flatMap((frame, i) => frame.tag === tag ? [i] : [])
      const basket = asset.layers.find((layer) => layer.name === 'Basket').id
      const render = (frame, layerId) =>
        decode(Buffer.from(call('render.preview', { assetId, frame, layerId }).data, 'base64'))
      const grab = indices('pick-up'), stand = indices('carry-idle'), walk = indices('carry-walk'), drop = indices('put-down')
      const heldClips = [...grab, ...stand, ...walk, ...drop]
      const handoff = heldClips.filter((index) => ['grab', 'release'].includes(asset.frames[index].event))
      assert.deepEqual(handoff.map((index) => asset.frames[index].event), ['grab', 'release'])
      for (const index of heldClips) {
        const shown = index >= handoff[0] && index < handoff[1]
        assert.equal(Boolean(bounds(render(index, basket))), shown)
        const box = bounds(render(index))
        assert.ok(box.x > 0 && box.x + box.w < 32 && box.y + box.h < 32)
        if (!shown) continue
        const frame = asset.frames[index]
        const joints = solveSkeleton(asset.skeleton, frame)
        const near = joints.get('near-hand'), far = joints.get('far-hand')
        const [x, y] = skeletonToWorld({ joint: near, pivot: [0, 0] }, ...frame.ikTargets['far-hand'].offset)
        assert.ok(Math.hypot(far.x - x, far.y - y) < 1e-6)
      }
      assert.deepEqual(render(grab.at(-1)), render(stand[0]))
      assert.deepEqual(render(stand[0]), render(walk[0]))
      assert.deepEqual(render(walk[0]), render(drop[0]))
      for (const [start, key] of [[0, 'near-foot'], [4, 'far-foot']]) {
        const joints = walk.slice(start, start + 4).map((index) => solveSkeleton(asset.skeleton, asset.frames[index]).get(key))
        assert.ok(joints.every(({ x, y }, index) => Math.abs(x + index - joints[0].x) < 1e-6 && Math.abs(y - 27) < 1e-6))
      }
    }
  } finally {
    engine.store.db.close()
  }
})

test('plant and harvest hand off crop artwork on their game event frames', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    for (const character of ['forest-traveler', 'orchard-keeper']) {
      const { assetId, asset } = call('generator.create_character', { character, motion: 'farm-study' })
      const render = (frame, layerId) =>
        decode(Buffer.from(call('render.preview', { assetId, frame, layerId }).data, 'base64'))
      const indexFor = (tag) => asset.frames.flatMap((frame, i) => frame.tag === tag ? [i] : [])
      const seed = asset.layers.find(({ name }) => name === 'Seeds').id
      const crop = asset.layers.find(({ name }) => name === 'Harvest beet').id
      const plant = indexFor('plant'), harvest = indexFor('harvest')
      assert.deepEqual(plant.map((i) => Boolean(bounds(render(i, seed)))), [false, true, true, true, false, false])
      assert.deepEqual(harvest.map((i) => Boolean(bounds(render(i, crop)))), [false, false, false, true, true, true])
      assert.deepEqual(plant.map((i) => asset.frames[i].event), [undefined, undefined, undefined, undefined, 'plant_seed', undefined])
      assert.deepEqual(harvest.map((i) => asset.frames[i].event), [undefined, undefined, undefined, 'harvest_crop', undefined, undefined])
      for (const i of [...plant, ...harvest]) {
        const box = bounds(render(i))
        assert.ok(box.x > 0 && box.y > 0 && box.x + box.w < 32 && box.y + box.h < 32)
        const pose = solveSkeleton(asset.skeleton, asset.frames[i])
        const hand = pose.get('near-hand')
        const [x, y] = asset.frames[i].ikTargets['near-hand']
        assert.ok(Math.hypot(x - hand.x, y - hand.y) < 1e-6)
      }
      assert.deepEqual(asset.clips.slice(-2).map(({ tag, loop }) => [tag, loop]), [['plant', false], ['harvest', false]])
    }
  } finally {
    engine.store.db.close()
  }
})

test('side-facing farm rigs reflect artwork and keep the hoe grip on contact', () => {
  const engine = new Engine(':memory:')
  const call = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const options = { character: 'orchard-keeper', motion: 'farm-study', hairstyle: 'long' }
    const right = call('generator.create_character', options)
    const left = call('generator.create_character', { ...options, facing: 'left' })
    const width = right.asset.width
    const render = (assetId, frame, layerId, projectId) =>
      decode(Buffer.from(call('render.preview', { assetId, frame, layerId, projectId }).data, 'base64'))
    assert.deepEqual(left.asset.clips, right.asset.clips.map((clip) => ({ ...clip, direction: 'left' })))
    assert.equal(right.asset.frames.length, 71)
    for (const [index, frame] of right.asset.frames.entries()) {
      const image = render(right.assetId, index)
      assert.deepEqual(render(left.assetId, index), map(image, (_, x, y) => get(image, width - 1 - x, y)))
      assert.equal(left.asset.frames[index].event, frame.event)
    }
    for (const { assetId, asset } of [right, left]) {
      const till = asset.frames.flatMap((frame, index) => frame.tag === 'till' ? [index] : [])
      const contact = till.filter((index) => asset.frames[index].event === 'till_soil')
      assert.equal(contact.length, 1)
      const hoe = asset.layers.find(({ name }) => name === 'Hoe').id
      const contactBox = bounds(render(assetId, contact[0], hoe))
      assert.equal(contactBox.y + contactBox.h, 29)
      for (const index of till) {
        const frame = asset.frames[index]
        const joints = solveSkeleton(asset.skeleton, frame)
        const near = joints.get('near-hand'), far = joints.get('far-hand')
        const [x, y] = skeletonToWorld({ joint: near, pivot: [0, 0] }, ...frame.ikTargets['far-hand'].offset)
        assert.ok(Math.hypot(x - far.x, y - far.y) < 1e-6)
      }
      assert.ok(!bounds(render(assetId, till[0] - 1, hoe)))
      assert.ok(!bounds(render(assetId, till.at(-1) + 1, hoe)))
    }
    const file = call('project.export_file', {})
    const copy = call('project.import_file', { data: file.data })
    const index = left.asset.frames.findIndex(({ event }) => event === 'till_soil')
    assert.deepEqual(render(left.assetId, index, undefined, copy.id), render(left.assetId, index))
  } finally {
    engine.store.db.close()
  }
})

test('rear Orchard Keeper boots remain visible in every walk and run frame', () => {
  const engine = new Engine(':memory:')
  try {
    const generated = engine.call('generator.create_character', {
      motion: 'modular-study', facing: 'up', character: 'orchard-keeper',
    })
    assert.ok(generated.ok, generated.error?.message)
    const asset = engine.store.load('woodland').p.assets[generated.result.assetId]
    const withoutBoots = structuredClone(asset)
    for (const layer of withoutBoots.layers) {
      if (layer.name.endsWith(' boot')) layer.visible = false
    }
    for (const tag of ['walk', 'run']) {
      const frames = asset.frames.flatMap((frame, index) => frame.tag === tag ? [index] : [])
      assert.equal(frames.length, 8)
      for (const index of frames) {
        const actual = engine.store.render(asset, index).data
        const hidden = engine.store.render(withoutBoots, index).data
        let visible = 0
        for (let p = 0; p < actual.length; p += 4) {
          if (!actual.subarray(p, p + 4).equals(hidden.subarray(p, p + 4))) visible++
        }
        assert.ok(visible >= 5, tag + ' frame ' + index + ': only ' + visible + ' visible boot pixels')
      }
    }
  } finally {
    engine.store.db.close()
  }
})
