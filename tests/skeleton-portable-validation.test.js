import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Engine } from '../core/index.js'
import { decode } from '../core/raster.js'

function call(e, tool, args = {}) {
  const r = e.call(tool, args)
  assert.ok(r.ok, tool + ': ' + r.error?.message)
  return r.result
}
const encode = archive => Buffer.from(JSON.stringify(archive)).toString('base64')
const sha = b => createHash('sha256').update(b).digest('hex')
const read = path => readFileSync(new URL(path, import.meta.url))

function authoredFixture(e) {
  const projectId = call(e, 'project.create', { name: 'Portable rig invariant fixture' }).id
  const go = (tool, args = {}) => call(e, tool, { projectId, ...args })
  const { assetId, asset } = go('asset.create', { name: 'Editable test rig', width: 32, height: 32 })
  const layerId = asset.layers[0].id
  const bones = [
    ['root', undefined, [16, 25]],
    ['arm', 'root', [0, -8]],
    ['elbow', 'arm', [4, 0]],
    ['hand', 'elbow', [4, 0]],
    ['finger', 'hand', [2, 0]],
    ['tip', 'finger', [1, 0]],
    // Coincident non-IK marker is intentionally supported.
    ['marker', 'root', [0, 0]],
  ]
  for (const [boneId, parentId, offset] of bones) go('skeleton.add_bone', { assetId, boneId, ...(parentId ? { parentId } : {}), offset })
  go('skeleton.add_chain', { assetId, chainId: 'reach', upperId: 'arm', lowerId: 'elbow', endId: 'hand', bend: 1 })
  // End effectors are not rotation-driven by their parent chain, and can
  // begin a different valid IK chain. Do not prohibit this arrangement.
  go('skeleton.add_chain', { assetId, chainId: 'grip', upperId: 'hand', lowerId: 'finger', endId: 'tip', bend: -1 })
  go('skeleton.bind_layer', { assetId, layerId, boneId: 'arm', pivot: [16, 17] })
  go('draw.set_pixel', { assetId, layerId, frame: 0, x: 16, y: 17, color: '#ffe5be' })
  go('skeleton.pose', { assetId, index: 0, boneId: 'marker', degrees: 15 })
  go('skeleton.target', { assetId, index: 0, chainId: 'reach', target: [22, 18] })
  go('skeleton.save_pose', { assetId, index: 0, name: 'Reach' })
  go('game.socket', { assetId, name: 'held-item', boneId: 'hand', point: [0, 0] })
  const archive = JSON.parse(Buffer.from(go('project.export_file').data, 'base64'))
  return { archive, assetId, projectId, go }
}

test('portable import preserves authored chains with shared end-effector role and zero FK marker offset', () => {
  const source = new Engine(':memory:'), destination = new Engine(':memory:')
  try {
    const { archive, assetId, go } = authoredFixture(source)
    const projectId = call(destination, 'project.import_file', { data: encode(archive) }).id
    const readDest = (tool, args = {}) => call(destination, tool, { assetId, projectId, ...args })
    assert.deepEqual(readDest('skeleton.inspect_pose', { index: 0 }), go('skeleton.inspect_pose', { assetId, index: 0 }))
    assert.deepEqual(readDest('skeleton.list_poses'), go('skeleton.list_poses', { assetId }))
    assert.deepEqual(readDest('game.inspect', { index: 0 }), go('game.inspect', { assetId, index: 0 }))
    assert.equal(readDest('render.preview', { frame: 0 }).data, go('render.preview', { assetId, frame: 0 }).data)
  } finally { source.store.db.close(); destination.store.db.close() }
})

test('portable rig import rejects malformed roots, shared IK drivers, zero rest segments and dangling references before writing project or blob', () => {
  const source = new Engine(':memory:'), destination = new Engine(':memory:')
  try {
    const { archive, assetId } = authoredFixture(source)
    const count = table => destination.store.db.prepare('SELECT count(*) AS n FROM ' + table).get().n
    const projectCount = count('projects'), blobCount = count('blobs')
    const cases = [
      [/exactly one root/, a => a.skeleton.bones.push({ id: 'second-root', offset: [0, 0] })],
      [/parents before children/, a => a.skeleton.bones[1].parentId = 'missing'],
      [/one IK chain/, a => a.skeleton.chains.push({ id: 'overlap', upperId: 'root', lowerId: 'arm', endId: 'elbow', bend: 1 })],
      [/nonzero finite rest lengths/, a => a.skeleton.bones.find(b => b.id === 'elbow').offset = [0, 0]],
      [/nonzero finite rest lengths/, a => a.skeleton.bones.find(b => b.id === 'hand').offset = [0, 0]],
      [/nonzero finite rest lengths/, a => a.skeleton.bones.find(b => b.id === 'elbow').offset = [Number.MAX_VALUE, Number.MAX_VALUE]],
      [/missing bone/, a => a.frames[0].bonePose.missing = { degrees: 15 }],
      [/missing IK chain/, a => a.frames[0].ikTargets.missing = [5, 5]],
      [/missing bone/, a => a.poseLibrary[0].bonePose.missing = { degrees: 15 }],
      [/missing IK chain/, a => a.poseLibrary[0].ikTargets.missing = [5, 5]],
      [/missing bone/, a => a.frames[0].ikTargets.reach = { boneId: 'missing', offset: [0, 0] }],
      [/missing bone/, a => a.gameSockets[0].boneId = 'missing'],
      [/Invalid skeleton layer binding/, a => a.skeleton.bindings[0].boneId = 'missing'],
      [/existing secondary bone/, a => a.skeleton.bindings[0].mesh = { boneId: 'missing', weights: Array(9).fill(.5) }],
      [/Saved poses require a skeleton/, a => { delete a.skeleton; delete a.gameSockets }],
      [/skeletal channels require a skeleton/, a => { delete a.skeleton; delete a.gameSockets; delete a.poseLibrary }],
      [/skeletal channels require a skeleton/, a => { delete a.skeleton; delete a.gameSockets; delete a.poseLibrary; delete a.frames[0].ikTargets }],
      [/skeletal channels require a skeleton/, a => { delete a.skeleton; delete a.gameSockets; delete a.poseLibrary; delete a.frames[0].bonePose }],
    ]
    for (const [pattern, mutate] of cases) {
      const copy = structuredClone(archive)
      mutate(copy.project.assets[assetId])
      const result = destination.call('project.import_file', { data: encode(copy) })
      assert.equal(result.ok, false, 'must reject ' + pattern)
      assert.match(result.error.message, pattern)
      assert.equal(count('projects'), projectCount)
      assert.equal(count('blobs'), blobCount)
    }
    // Empty channels are a harmless serialized no-op on a non-skeleton asset.
    // Preserve that legacy representation rather than requiring stripping it.
    const valid = structuredClone(archive), a = valid.project.assets[assetId]
    delete a.skeleton; delete a.gameSockets; delete a.poseLibrary
    a.frames[0].bonePose = {}; a.frames[0].ikTargets = {}
    const imported = call(destination, 'project.import_file', { data: encode(valid) })
    assert.ok(imported.id)
  } finally { source.store.db.close(); destination.store.db.close() }
})

test('representative shipped 16px, 32px, woman and knight editable archives still import and render exact PNGs', () => {
  const fixtures = [
    ['../sample/character-compact-rig-pro/art/compact-walk.spriteforge', '../sample/character-compact-rig-pro/art/walk-art-proof.json'],
    ['../sample/character-stylized-walk-pro/art/styled-walk.spriteforge', '../sample/character-stylized-walk-pro/art/walk-art-proof.json'],
    ['../sample/character-archetype-pro/woman/woman.spriteforge', '../sample/character-archetype-pro/woman/proof.json'],
    ['../sample/character-archetype-pro/knight/knight.spriteforge', '../sample/character-archetype-pro/knight/knight-proof.json'],
  ]
  for (const [archivePath, proofPath] of fixtures) {
    const destination = new Engine(':memory:')
    try {
      const bytes = read(archivePath), proof = JSON.parse(read(proofPath)), archive = JSON.parse(bytes)
      assert.equal(sha(bytes), proof.projectHash)
      const projectId = call(destination, 'project.import_file', { data: bytes.toString('base64') }).id
      const restored = destination.store.load(projectId).p.assets
      for (const r of Object.values(proof.records)) {
        const before = archive.project.assets[r.assetId], after = restored[r.assetId]
        assert.deepEqual(after.skeleton, before.skeleton)
        assert.deepEqual(after.frames, before.frames)
        for (const frame of r.frames) {
          const rendered = call(destination, 'render.preview', { projectId, assetId: r.assetId, frame: frame.frame })
          const pngBytes = Buffer.from(rendered.data, 'base64')
          // The knight proof records native RGBA hashes, others PNG hashes.
          const actual = proofPath.includes('knight-proof') ? sha(decode(pngBytes).data) : sha(pngBytes)
          assert.equal(actual, frame.hash, archivePath + ' ' + r.assetId + ' frame ' + frame.frame)
        }
      }
    } finally { destination.store.db.close() }
  }
})
