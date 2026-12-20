import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { unzipSync } from 'fflate'
import { adjust, bounds, color, hex, map } from '../core/raster.js'
import { solveSkeleton, skeletonToWorld } from '../core/skeleton.js'

test('a modular character swaps wardrobe parts and hair colors without changing its animations', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args = {}) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, `${tool}: ${result.error?.message}`)
    return result.result
  }
  const raw = (id, projectId = 'woodland') => engine.store.load(projectId).p.assets[id]
  const parts = (a) => new Map(a.layers.map((layer) => [layer.name, layer]))
  try {
    for (const facing of ['right', 'left']) {
      const base = run('generator.create_character', { motion: 'modular-study', facing, handProp: 'lantern' })
      const donor = run('generator.create_character', { motion: 'modular-study', facing,
        character: 'orchard-keeper', hairstyle: 'long', outfit: '#8c4960', handProp: 'parcel', backpack: false, feather: false })
      const assetId = run('asset.duplicate', { assetId: base.assetId }).assetId
      const before = raw(assetId), source = raw(donor.assetId)
      assert.deepEqual(before.clips.slice(0, 2).map(({ tag, loop }) => [tag, loop]), [['idle', true], ['walk', true]])
      assert.equal(before.frames.length, 143)
      for (const pose of before.frames.filter(({ tag }) => tag === 'idle')) {
        const joints = solveSkeleton(before.skeleton, pose)
        for (const foot of ['near-foot', 'far-foot']) {
          const { x, y } = joints.get(foot)
          const [tx, ty] = pose.ikTargets[foot]
          assert.ok(Math.hypot(x - tx, y - ty) < 1e-6)
        }
      }
      const swaps = ['hair', 'outfit', 'headwear', 'footwear', 'trousers', 'scarf', 'backpack', 'prop'].map((slot) => ({
        tool: 'character.swap_attachment', args: { assetId, sourceAssetId: donor.assetId, slot },
      }))
      const version = engine.store.row('woodland').version
      run('workflow.preview', { steps: swaps })
      assert.equal(engine.store.row('woodland').version, version)
      assert.deepEqual(raw(assetId), before)
      run('workflow.batch', { steps: swaps, review: true, expectedVersion: version })
      const after = raw(assetId)
      const changed = ['Hair', 'Braid upper', 'Braid end', 'Tunic', 'Far upper sleeve', 'Far forearm',
        'Near upper sleeve', 'Near forearm', 'Coat back', 'Coat hem', 'Hood', 'Feather', 'Hand prop',
        'Far boot', 'Near boot', 'Far thigh', 'Far shin', 'Near thigh', 'Near shin', 'Scarf', 'Scarf tail', 'Backpack']
      for (const layer of after.layers) {
        const expected = parts(changed.includes(layer.name) ? source : before).get(layer.name)
        assert.equal(layer.pixels, expected.pixels, layer.name)
        assert.equal(layer.visible, expected.visible, layer.name)
      }
      assert.deepEqual(after.skeleton, before.skeleton)
      assert.deepEqual(after.frames, before.frames)
      assert.deepEqual(after.clips, before.clips)
      assert.deepEqual(raw(donor.assetId), source)
      const prop = parts(after).get('Hand prop')
      assert.equal(after.skeleton.bindings.find(({ layerId }) => layerId === prop.id).boneId, 'near-hand')
      assert.ok(after.frames.filter(({ tag }) => !['idle', 'walk', 'run', 'jump'].includes(tag)).every((f) => f.overrides[prop.id].opacity === 0))
      const hair = after.layers.filter(({ name }) => name === 'Hair' || name.startsWith('Braid '))
      for (const shade of ['#6a4f8d', '#d1a737']) {
        const original = shade === '#6a4f8d' ? '#895039' : '#6a4f8d'
        const mapping = [-53, 0, 51].map((brightness) => ({
          from: hex(adjust(color(original), { brightness })), to: hex(adjust(color(shade), { brightness })),
        }))
        const old = raw(assetId)
        run('palette.map_layers', { assetId, layerIds: hair.map(({ id }) => id), mapping })
        const recolored = raw(assetId)
        for (const layer of recolored.layers) {
          const previous = parts(old).get(layer.name)
          if (!hair.some(({ id }) => id === layer.id)) {
            assert.equal(layer.pixels, previous.pixels)
            continue
          }
          const originalImage = engine.store.pixels(old, previous.pixels)
          const expected = map(originalImage, (rgba) => {
            const match = mapping.find(({ from }) => from === hex(rgba))
            return rgba[3] && match ? [...color(match.to).slice(0, 3), rgba[3]] : rgba
          })
          assert.deepEqual(engine.store.pixels(recolored, layer.pixels), expected)
        }
        assert.deepEqual(recolored.frames, old.frames)
      }
      const painted = hair[0].id
      run('draw.stroke', { assetId, layerId: painted, frame: 1, points: [[16, 10]], color: '#123456' })
      const custom = raw(assetId)
      const rejected = engine.call('character.swap_attachment', { assetId, sourceAssetId: donor.assetId, slot: 'hair' })
      assert.equal(rejected.ok, false)
      assert.deepEqual(raw(assetId), custom)
      run('palette.map_layers', { assetId, layerIds: [painted], mapping: [{ from: '#123456', to: '#654321' }] })
      const current = raw(assetId)
      const cel = engine.store.pixels(current, current.frames[1].overrides[painted].pixels)
      assert.ok(cel.data.includes(Buffer.from([0x65, 0x43, 0x21, 255])))
      run('character.swap_attachment', { assetId, sourceAssetId: donor.assetId, slot: 'hair', replaceCels: true })
      assert.ok(!raw(assetId).frames[1].overrides[painted]?.pixels)
      const exported = () => unzipSync(Buffer.from(run('export.asset', { assetId, format: 'sheet', columns: 8 }).data, 'base64'))
      assert.deepEqual(exported(), exported(), 'Sheet pixels and metadata must be deterministic')
      const project = run('project.import_file', { data: run('project.export_file').data })
      assert.deepEqual(raw(assetId, project.id).skeleton, raw(assetId).skeleton)
      assert.equal(run('render.preview', { assetId, projectId: project.id, frame: 1 }).data,
        run('render.preview', { assetId, frame: 1 }).data)
    }
  } finally {
    engine.store.db.close()
  }
})

test('four modular facings share clips, short arms, appearance slots and stable tool contacts', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    let boneNames, referenceTimeline
    for (const facing of ['down', 'up', 'right', 'left']) {
      const { assetId } = run('generator.create_character', { motion: 'modular-study', facing, handProp: 'lantern' })
      const donor = run('generator.create_character', { motion: 'modular-study', facing,
        character: 'orchard-keeper', hairstyle: 'long', hair: '#d1a737', outfit: '#8c4960', handProp: 'parcel' })
      const before = engine.store.load('woodland').p.assets[assetId]
      const names = before.skeleton.bones.map(({ id }) => id).sort()
      boneNames ??= names
      assert.deepEqual(names, boneNames)
      for (const side of ['near', 'far']) {
        const arm = before.skeleton.bones.filter(({ id }) => [side + '-forearm', side + '-hand'].includes(id))
        assert.equal(arm.reduce((length, bone) => length + Math.hypot(...bone.offset), 0), 8)
      }
      for (const slot of ['hair', 'outfit', 'headwear', 'prop']) run('character.swap_attachment', { assetId, sourceAssetId: donor.assetId, slot })
      const after = engine.store.load('woodland').p.assets[assetId]
      assert.deepEqual(after.frames, before.frames)
      assert.deepEqual(after.skeleton, before.skeleton)
      assert.ok(after.clips.every(({ direction }) => direction === facing))
      const timeline = after.frames.map(({ tag, duration, event }) => [tag, duration, event])
      referenceTimeline ??= timeline
      assert.deepEqual(timeline, referenceTimeline)
      assert.equal(after.frames.length, 143)
      for (const [index, frame] of after.frames.slice(0, 12).entries()) {
        const joints = solveSkeleton(after.skeleton, frame)
        for (const [bone, [x, y]] of Object.entries(frame.ikTargets)) {
          const joint = joints.get(bone)
          assert.ok(Math.hypot(x - joint.x, y - joint.y) < 1e-6, `${facing} ${index} ${bone}`)
        }
        assert.ok(bounds(engine.store.render(after, index)))
      }
      if (['down', 'up'].includes(facing)) {
        for (const [start, foot] of [[4, 'near-foot'], [8, 'far-foot']]) {
          const stance = after.frames.slice(start, start + 4).map((frame) => frame.ikTargets[foot])
          const travel = facing === 'down' ? 1 : -1
          assert.ok(stance.every(([x,y],i) => x === stance[0][0] && y + i * travel === stance[0][1]),
            'axial plant remains fixed in world space at one logical pixel per sample')
        }
        const face = after.layers.find(({ name }) => name === 'Face')
        assert.equal(Boolean(bounds(engine.store.pixels(after, face.pixels))), facing === 'down')
      }
      const sword = after.layers.find(({ name }) => name === 'Sword')
      const expectedEvents = {
        water: ['pour'], 'equip-axe': ['equip_axe'], chop: ['contact'], 'equip-can': ['equip_can'],
        'pick-up': ['grab'], 'carry-idle': [], 'carry-walk': ['step_near', 'step_far'], 'put-down': ['release'],
        till: ['till_soil'], plant: ['plant_seed'], harvest: ['harvest_crop'],
        run: ['step_near', 'step_far'], jump: ['takeoff', 'land'], attack: ['impact'], hurt: ['hurt'], ko: ['down'],
      }
      for (const [tag, events] of Object.entries(expectedEvents)) {
        const clip = after.clips.find((clip) => clip.tag === tag)
        assert.equal(clip.loop, ['run', 'carry-idle', 'carry-walk'].includes(tag))
        const frames = after.frames.filter((frame) => frame.tag === tag)
        assert.deepEqual(frames.flatMap(({ event }) => event ? [event] : []), events)
        for (const [index, frame] of frames.entries()) {
          const joints = solveSkeleton(after.skeleton, frame)
          for (const [bone, target] of Object.entries(frame.ikTargets)) {
            const joint = joints.get(bone)
            const [x, y] = Array.isArray(target) ? target : skeletonToWorld({ joint: joints.get(target.boneId), pivot: [0, 0] }, ...target.offset)
            assert.ok(Math.hypot(x - joint.x, y - joint.y) < 1e-6, `${facing} ${tag} ${index} ${bone}`)
          }
          assert.equal(frame.overrides[sword.id]?.opacity === 0, tag !== 'attack')
          const box = bounds(engine.store.render(after, after.frames.indexOf(frame)))
          assert.ok(box && box.x >= 1 && box.y >= 1 && box.x + box.w <= after.width - 1 && box.y + box.h <= after.height - 1,
            `${facing} ${tag} ${index} crosses its cell margin`)
        }
      }
      const contact = after.frames.findIndex(({ event }) => event === 'till_soil')
      const hoe = after.layers.find(({ name }) => name === 'Hoe')
      const contactBox = bounds(engine.store.render(after, contact, hoe.id))
      if (facing === 'up') assert.ok(contactBox.y < 18)
      else assert.equal(contactBox.y + contactBox.h, 29)
    }
  } finally {
    engine.store.db.close()
  }
})
