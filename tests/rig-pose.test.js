import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'

function call(engine, tool, args = {}) {
  const res = engine.call(tool, args)
  assert.ok(res.ok, tool + ': ' + res.error?.message)
  return res.result
}

function rig(engine, { name = 'Rig', size = 32, x = 10, y = 10, length = 4,
  names = ['root', 'elbow', 'tip', 'reach'], sign = 1 } = {}) {
  const { assetId, asset } = call(engine, 'asset.create', { name, width: size, height: size })
  const layerId = asset.layers[0].id
  const [root, lower, end, chain] = names
  call(engine, 'skeleton.add_bone', { assetId, boneId: root, offset: [x, y] })
  call(engine, 'skeleton.add_bone', { assetId, boneId: lower, parentId: root, offset: [length * sign, 0] })
  call(engine, 'skeleton.add_bone', { assetId, boneId: end, parentId: lower, offset: [length * sign, 0] })
  call(engine, 'skeleton.add_chain', { assetId, chainId: chain, upperId: root, lowerId: lower, endId: end, bend: sign })
  call(engine, 'skeleton.bind_layer', { assetId, layerId, boneId: root, pivot: [x, y] })
  return { assetId, layerId }
}

test('pose library round trip, mirrored cross-rig apply and timing/pixel edit independence', () => {
  const source = new Engine(':memory:'), other = new Engine(':memory:')
  try {
    const { assetId } = rig(source)
    const dst = rig(source, { name: 'Other rig', size: 64, x: 20, y: 20, length: 8,
      names: ['origin', 'hinge', 'wrist', 'left_arm'], sign: -1 })
    call(source, 'skeleton.pose', { assetId, index: 0, boneId: 'elbow', x: 1, degrees: 25 })
    call(source, 'skeleton.target', { assetId, index: 0, chainId: 'reach', target: [17, 10] })
    call(source, 'skeleton.save_pose', { assetId, index: 0, name: 'Reach' })
    assert.equal(source.call('skeleton.save_pose', { assetId, index: 0, name: 'Reach' }).ok, false)
    call(source, 'draw.set_pixel', { ...dst, frame: 0, x: 22, y: 20, color: '#eec773' })
    call(source, 'timeline.frame', { assetId: dst.assetId, index: 0, action: 'update', duration: 225, event: 'touch' })
    call(source, 'timeline.frame', { assetId: dst.assetId, index: 0, action: 'duplicate' })
    const live = () => source.store.load('woodland').p.assets[dst.assetId]
    const snapshot = live()
    const args = { assetId: dst.assetId, name: 'Reach', sourceAssetId: assetId, index: 0, through: 1,
      mirror: 'yes', scaleToCanvas: true, boneMap: { elbow: 'hinge' }, chainMap: { reach: 'left_arm' } }
    const bad = source.call('skeleton.apply_pose', { ...args, boneMap: { elbow: 'missing' } })
    assert.equal(bad.ok, false)
    assert.deepEqual(live(), snapshot)
    const applied = call(source, 'skeleton.apply_pose', args)
    assert.equal(applied.applied.length, 2)
    assert.ok(applied.applied.every(({ contacts }) => contacts[0].error < .000001))
    const edited = live()
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(edited.frames[i].bonePose, { hinge: { x: -2, y: 0, degrees: -25 } })
      assert.deepEqual(edited.frames[i].ikTargets, { left_arm: [6, 20] })
      assert.deepEqual(edited.frames[i].overrides, snapshot.frames[i].overrides)
      assert.equal(edited.frames[i].duration, snapshot.frames[i].duration)
      assert.equal(edited.frames[i].event, snapshot.frames[i].event)
    }
    const data = call(source, 'project.export_file').data
    const projectId = call(other, 'project.import_file', { data }).id
    const poses = call(other, 'skeleton.list_poses', { assetId, projectId }).poses
    assert.equal(poses[0].name, 'Reach')
    const restored = call(other, 'skeleton.inspect_pose', { assetId: dst.assetId, projectId, index: 1 })
    assert.ok(restored.contacts[0].error < .000001)
    const archive = JSON.parse(Buffer.from(data, 'base64'))
    archive.project.assets[assetId].poseLibrary[0].bonePose.missing = { degrees: 10 }
    const malformed = other.call('project.import_file', { data: Buffer.from(JSON.stringify(archive)).toString('base64') })
    assert.equal(malformed.ok, false)
    call(other, 'skeleton.delete_pose', { assetId, projectId, name: 'Reach' })
    assert.deepEqual(call(other, 'skeleton.list_poses', { assetId, projectId }).poses, [])
    assert.deepEqual(call(other, 'skeleton.inspect_pose', { assetId: dst.assetId, projectId, index: 1 }), restored)
  } finally {
    source.store.db.close()
    other.store.db.close()
  }
})

test('local FK/IK bounds retain authored keys and survive export; unreachable IK is reported', () => {
  const engine = new Engine(':memory:')
  try {
    const { assetId } = rig(engine)
    const show = () => call(engine, 'skeleton.inspect_pose', { assetId, index: 0 })
    call(engine, 'skeleton.pose', { assetId, boneId: 'root', index: 0, degrees: 70 })
    call(engine, 'skeleton.rotation_limits', { assetId, boneId: 'root', limits: { min: -15, max: 20 } })
    assert.equal(show().joints[0].localRotation, 20)
    assert.equal(engine.call('skeleton.rotation_limits', { assetId, boneId: 'root', limits: { min: 30, max: -30 } }).ok, false)
    call(engine, 'skeleton.target', { assetId, index: 0, chainId: 'reach', target: [10, 18] })
    call(engine, 'skeleton.rotation_limits', { assetId, boneId: 'root', limits: { min: 0, max: 0 } })
    call(engine, 'skeleton.rotation_limits', { assetId, boneId: 'elbow', limits: { min: 0, max: 0 } })
    assert.equal(show().joints[0].localRotation, 0)
    assert.equal(show().joints[1].localRotation, 0)
    assert.deepEqual(show().contacts[0].actual, [18, 10])
    assert.ok(show().contacts[0].error > 10)
    const { data } = call(engine, 'project.export_file')
    const { id: projectId } = call(engine, 'project.import_file', { data })
    assert.deepEqual(call(engine, 'skeleton.inspect_pose', { assetId, index: 0, projectId }), show())
    call(engine, 'skeleton.rotation_limits', { assetId, boneId: 'root', limits: null })
    call(engine, 'skeleton.rotation_limits', { assetId, boneId: 'elbow', limits: null })
    assert.ok(show().contacts[0].error < .000001)
    call(engine, 'skeleton.target', { assetId, index: 0, chainId: 'reach' })
    assert.equal(show().joints[0].localRotation, 70)
  } finally { engine.store.db.close() }
})

test('contact lock compensates variable frame durations and rejects partial unreachable changes', () => {
  const engine = new Engine(':memory:')
  try {
    const { assetId } = rig(engine)
    call(engine, 'timeline.frame', { assetId, index: 0, action: 'duplicate' })
    call(engine, 'timeline.frame', { assetId, index: 1, action: 'duplicate' })
    call(engine, 'timeline.frame', { assetId, index: 0, action: 'update', duration: 100 })
    call(engine, 'timeline.frame', { assetId, index: 1, action: 'update', duration: 150 })
    const lock = call(engine, 'skeleton.lock_contact', { assetId, chainId: 'reach', start: 0, end: 2,
      target: [18, 10], velocity: [10, 0] })
    assert.ok(lock.contact.maxError < .000001)
    const read = () => engine.store.load('woodland').p.assets[assetId].frames
    const before = read()
    assert.deepEqual(before.map((f) => f.ikTargets.reach), [[18, 10], [17, 10], [15.5, 10]])
    const failure = engine.call('skeleton.lock_contact', { assetId, chainId: 'reach', start: 0, end: 2,
      target: [17, 10], velocity: [-10, 0] })
    assert.equal(failure.ok, false)
    assert.match(failure.error.message, /frame 3/)
    assert.deepEqual(read(), before)
  } finally { engine.store.db.close() }
})

test('numeric humanoid proportions create a separate editable asset with fitted contacts', () => {
  const engine = new Engine(':memory:')
  try {
    const { assetId, asset } = call(engine, 'generator.create_character', { motion: 'modular-study', facing: 'right' })
    const art = asset.layers.find((l) => l.name === 'Tunic')
    call(engine, 'draw.set_pixel', { assetId, layerId: art.id, frame: 1, x: 15, y: 17, color: '#d6d2ff' })
    call(engine, 'game.socket', { assetId, name: 'grip', boneId: 'near-hand', point: [1, 2] })
    const load = (id) => engine.store.load('woodland').p.assets[id]
    const original = load(assetId)
    const scaleX = 1.08, scaleY = .94
    const { assetId: variantId } = call(engine, 'skeleton.retarget_dimensions', { assetId, name: 'Broad captain', scaleX, scaleY })
    assert.deepEqual(load(assetId), original)
    const variant = load(variantId)
    assert.deepEqual(variant.rigProportions, { scaleX, scaleY })
    assert.equal(variant.generator, undefined)
    assert.deepEqual(variant.anchor, original.anchor)
    assert.deepEqual(variant.clips, original.clips)
    assert.deepEqual(variant.frames.map(({ duration, event }) => [duration, event]),
      original.frames.map(({ duration, event }) => [duration, event]))
    assert.ok(variant.frames[1].overrides[art.id].pixels)
    assert.deepEqual(variant.gameSockets[0].point, [1.08, 1.88])
    const old = call(engine, 'render.preview', { assetId, frame: 1 })
    const new_ = call(engine, 'render.preview', { assetId: variantId, frame: 1 })
    assert.notEqual(old.data, new_.data)
    for (const [index, frame] of variant.frames.entries()) {
      if (!frame.ikTargets || !['walk', 'chop'].includes(frame.tag)) continue
      assert.ok(call(engine, 'skeleton.inspect_pose', { assetId: variantId, index }).contacts.every(({ error }) => error < .0001))
    }
    const portable = call(engine, 'project.export_file')
    const restored = call(engine, 'project.import_file', { data: portable.data }).id
    assert.equal(call(engine, 'render.preview', { projectId: restored, assetId: variantId, frame: 1 }).data, new_.data)
  } finally { engine.store.db.close() }
})
