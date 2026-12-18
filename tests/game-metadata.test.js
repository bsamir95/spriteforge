import assert from 'node:assert/strict'
import test from 'node:test'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'

function harness(t) {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const call = (tool, args) => {
    const r = e.call(tool, args)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  return { e, call }
}
function readBundle(bundle) {
  const files = unzipSync(Buffer.from(bundle.data, 'base64'))
  return { files, json: (name) => JSON.parse(Buffer.from(files[name]).toString('utf8')) }
}

test('keyed hit and hurt boxes survive editable round trip, and bone sockets follow solved rotation', (t) => {
  const { e, call } = harness(t)
  const { assetId, asset } = call('asset.create', { name: 'Socket test', width: 32, height: 32 })
  const layerId = asset.layers[0].id
  call('draw.set_pixel', { assetId, x: 1, y: 2, color: '#dc8800' })
  call('skeleton.add_bone', { assetId, boneId: 'root', offset: [10, 10] })
  call('skeleton.add_bone', { assetId, boneId: 'hand', parentId: 'root', offset: [5, 0] })
  call('skeleton.bind_layer', { assetId, layerId, boneId: 'root', pivot: [10, 10] })
  call('timeline.frame', { assetId, index: 0, action: 'duplicate' })
  call('timeline.frame', { assetId, index: 0, action: 'update', tag: 'action', event: 'touch', duration: 90 })
  call('timeline.frame', { assetId, index: 1, action: 'update', tag: 'action', duration: 120 })
  call('timeline.clip', { assetId, tag: 'action', direction: 'right', loop: false, order: [1, 0, 1] })
  call('skeleton.pose', { assetId, index: 1, boneId: 'root', degrees: 90 })
  call('game.socket', { assetId, name: 'hand-prop', boneId: 'hand', point: [2, 0] })
  call('game.socket', { assetId, name: 'ground', point: [16, 29] })
  const hitboxes = [{ name: 'strike', x: 26, y: 16, width: 8, height: 4 }]
  const hurtboxes = [{ name: 'torso', x: 11, y: 8, width: 8, height: 14 }]
  call('game.frame_boxes', { assetId, index: 0, hitboxes })
  call('game.frame_boxes', { assetId, index: 1, hurtboxes })
  const zero = call('game.inspect', { assetId })
  const one = call('game.inspect', { assetId, index: 1 })
  assert.deepEqual(zero.hitboxes, hitboxes)
  assert.deepEqual(zero.hurtboxes, [])
  assert.deepEqual(one.hurtboxes, hurtboxes)
  assert.deepEqual(one.hitboxes, [])
  assert.deepEqual(zero.sockets, [{ name: 'hand-prop', x: 17, y: 10, angle: 0 }, { name: 'ground', x: 16, y: 29, angle: 0 }])
  assert.deepEqual(one.sockets, [{ name: 'hand-prop', x: 10, y: 17, angle: 90 }, { name: 'ground', x: 16, y: 29, angle: 0 }])
  assert.ok(!e.call('game.socket', { assetId, name: 'bad', boneId: 'missing', point: [1,1] }).ok)
  assert.ok(!e.call('game.frame_boxes', { assetId, index: 0, hitboxes: [...hitboxes, ...hitboxes] }).ok)

  const sheet = readBundle(call('export.asset', { assetId, format: 'sheet', trim: true, scale: 2 }))
  const sheetFrames = sheet.json('sheet.json').frames
  assert.deepEqual(sheetFrames[0].hitboxes, hitboxes)
  assert.deepEqual(sheetFrames[1].sockets, one.sockets)
  const importedSheet = call('image.import', { name: 'QC sheet', png: Buffer.from(sheet.files['sheet.png']).toString('base64') })
  const restoredSheet = call('spritesheet.restore', { assetId: importedSheet.assetId, metadata: sheet.json('sheet.json') })
  const flatOne = call('game.inspect', { assetId: restoredSheet.assetId, index: 1 })
  assert.equal(restoredSheet.asset.skeleton, undefined)
  assert.deepEqual(flatOne.sockets, one.sockets)
  assert.deepEqual(flatOne.hurtboxes, hurtboxes)
  const parts = readBundle(call('export.asset', { assetId, format: 'parts' }))
  assert.deepEqual(parts.json('parts.json').frames[1].hurtboxes, hurtboxes)

  for (const engine of ['phaser', 'godot', 'unity']) {
    const bundle = readBundle(call('export.engine', { ids: [assetId], engine, pixelsPerUnit: 16 }))
    const [animation] = bundle.json('animations.json')
    assert.equal(animation.loop, false)
    assert.equal(animation.direction, 'right')
    assert.deepEqual(animation.frames.map(({index,ms}) => [index,ms]), [[1,120],[0,90],[1,120]])
    assert.deepEqual(animation.frames[0].hurtboxes, hurtboxes)
    assert.equal(animation.frames[1].event, 'touch')
    assert.deepEqual(animation.frames[1].sockets, zero.sockets)
    if (engine !== 'unity') continue
    const manifest = bundle.json('unity.json')
    assert.equal(manifest.pixelsPerUnit, 16)
    assert.equal(manifest.schemaVersion, 1)
    const original = animation.frames[1]
    const frame = manifest.clips[0].frames[1]
    const [x,y,w,h] = original.rect
    assert.deepEqual(frame.rect, [x, manifest.height-y-h, w,h])
    assert.deepEqual(frame.pivot, [original.pivot[0], 1-original.pivot[1]])
    assert.deepEqual(frame.hitboxes, hitboxes)
    assert.match(Buffer.from(bundle.files['SpriteforgePlayer.cs']).toString(), /Sprite.Create\(atlas/)
  }

  const projectFile = call('project.export_file', {}).data
  const invalid = JSON.parse(Buffer.from(projectFile, 'base64'))
  invalid.project.assets[assetId].gameSockets[0].boneId = 'wrong-bone'
  assert.equal(e.call('project.import_file', { data: Buffer.from(JSON.stringify(invalid)).toString('base64') }).ok, false)
  const opened = call('project.import_file', { data: projectFile })
  assert.deepEqual(call('game.inspect', { assetId, projectId: opened.id, index: 1 }), one)
  call('game.frame_boxes', { assetId, index: 1 })
  call('game.socket', { assetId, name: 'hand-prop' })
  const edited = call('game.inspect', { assetId, index: 1 })
  assert.equal(edited.hurtboxes, undefined)
  assert.deepEqual(edited.sockets, [{ name: 'ground', x: 16, y: 29, angle: 0 }])
  call('transform.resize', { assetId, width: 64, height: 64 })
  const enlarged = call('game.inspect', { assetId })
  assert.deepEqual(enlarged.hitboxes, [{ name: 'strike', x: 52, y: 32, width: 16, height: 8 }])
  assert.deepEqual(enlarged.sockets, [{ name: 'ground', x: 32, y: 58, angle: 0 }])
})

test('a compact body preset scales canvas boxes and attached offsets without changing the source', (t) => {
  const { e, call } = harness(t)
  const { assetId } = call('generator.create_character', { motion: 'modular-study', facing: 'right' })
  call('game.socket', { assetId, name: 'hat', boneId: 'head', point: [2, 3] })
  call('game.socket', { assetId, name: 'belt', boneId: 'torso', point: [2, 3] })
  call('game.frame_boxes', { assetId, index: 0, hurtboxes: [{ name: 'body', x: 16, y: 29, width: 10, height: 10 }] })
  const { assetId: target } = call('character.retarget_body', { assetId, shape: 'compact', name: 'Small' })
  const raw = e.store.load('woodland').p.assets
  assert.deepEqual(raw[assetId].gameSockets.map(({ point }) => point), [[2, 3], [2, 3]])
  assert.deepEqual(raw[target].gameSockets.map(({ point }) => point), [[2, 3], [2 * .94, 3 * .86]])
  assert.deepEqual(call('game.inspect', { assetId: target }).hurtboxes,
    [{ name: 'body', x: 16, y: 29, width: 10 * .94, height: 10 * .86 }])
})
