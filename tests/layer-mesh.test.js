import assert from 'node:assert/strict'
import test from 'node:test'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, decode, get, map, region } from '../core/raster.js'
import { mirrorSkeletonAsset } from '../core/mirror-skeleton.js'

function call(engine, tool, args) {
  const response = engine.call(tool, args)
  assert.ok(response.ok, tool + ': ' + response.error?.message)
  return response.result
}

function sample(engine, { width = 24, height = 20 } = {}) {
  const { assetId, asset } = call(engine, 'asset.create', { name: 'Mesh sample', width, height })
  const p = { assetId, layerId: asset.layers[0].id }
  call(engine, 'skeleton.add_bone', { assetId, boneId: 'upper', offset: [5, 5] })
  call(engine, 'skeleton.add_bone', { assetId, boneId: 'lower', parentId: 'upper', offset: [5, 3] })
  call(engine, 'skeleton.bind_layer', { ...p, boneId: 'upper', pivot: [5, 5] })
  call(engine, 'draw.set_pixel', { ...p, x: 2, y: 5, color: '#ff0000' })
  call(engine, 'draw.set_pixel', { ...p, x: 20, y: 5, color: '#0000ff' })
  return p
}
const asset = (engine, p, projectId = 'woodland') => engine.store.load(projectId).p.assets[p.assetId]
const render = (engine, p, projectId) => engine.store.render(asset(engine, p, projectId))
const mesh = { boneId: 'lower', weights: [0, .5, 1, 0, .5, 1, 0, .5, 1] }

test('bounded two-bone mesh bends the posed raster without introducing colors, stays transparent, and remaps brush corrections', () => {
  const engine = new Engine(':memory:')
  try {
    const p = sample(engine), original = render(engine, p)
    call(engine, 'skeleton.layer_mesh', { ...p, mesh })
    assert.deepEqual(render(engine, p), original, 'neutral mesh equals the rigid original')
    call(engine, 'skeleton.pose', { assetId: p.assetId, boneId: 'lower', index: 0, y: 5 })
    const warped = render(engine, p)
    const colors = new Set()
    for (let i = 0; i < warped.data.length; i += 4) if (warped.data[i + 3]) colors.add(warped.data.subarray(i, i + 4).toString('hex'))
    assert.deepEqual(colors, new Set(['ff0000ff', '0000ffff']))
    assert.notDeepEqual(warped, original)
    assert.equal(get(warped, 20, 5)[3], 0)
    const blue = []
    for (let y = 0; y < warped.h; y++) for (let x = 0; x < warped.w; x++) if (get(warped, x, y)[2] === 255) blue.push([x, y])
    assert.ok(blue.length && blue.every(([x, y]) => x === 20 && y > 5))
    const [[x, y]] = blue
    call(engine, 'draw.set_pixel', { ...p, frame: 0, x, y, color: '#00ff00' })
    assert.deepEqual(get(render(engine, p), x, y), [0, 255, 0, 255])
    const a = asset(engine, p), frame = a.frames[0]
    assert.deepEqual(get(engine.store.pixels(a, frame.overrides[p.layerId].pixels), 20, 5), [0, 255, 0, 255])
    call(engine, 'skeleton.bind_layer', { ...p, boneId: 'upper', pivot: [5, 5] })
    assert.deepEqual(asset(engine, p).skeleton.bindings[0].mesh, mesh)
    call(engine, 'skeleton.layer_mesh', p)
    assert.deepEqual(render(engine, p).data.subarray((5 * 24 + 20) * 4, (5 * 24 + 20) * 4 + 4), Buffer.from([0, 255, 0, 255]))
  } finally { engine.store.db.close() }
})

test('mesh draft preview is isolated, valid rigs roundtrip, invalid mesh payloads fail, and reflected pose mirrors exact pixels', () => {
  const engine = new Engine(':memory:')
  try {
    const p = sample(engine)
    call(engine, 'skeleton.pose', { assetId: p.assetId, boneId: 'lower', index: 0, degrees: 30, x: -4 })
    const version = engine.store.row('woodland').version, rigid = render(engine, p)
    const { data } = call(engine, 'skeleton.preview_layer_mesh', { ...p, mesh, index: 0 })
    const draft = decode(Buffer.from(data, 'base64'))
    assert.notDeepEqual(draft, rigid)
    assert.deepEqual(render(engine, p), rigid)
    assert.equal(engine.store.row('woodland').version, version)
    for (const invalid of [{ ...mesh, boneId: 'upper' }, { ...mesh, boneId: 'missing' }, { ...mesh, weights: [0] },
      { ...mesh, weights: [2, ...mesh.weights.slice(1)] }])
      assert.equal(engine.call('skeleton.layer_mesh', { ...p, mesh: invalid }).ok, false)
    call(engine, 'skeleton.layer_mesh', { ...p, mesh })
    assert.deepEqual(render(engine, p), draft)
    const copy = structuredClone(asset(engine, p))
    mirrorSkeletonAsset(copy, engine.store)
    assert.deepEqual(engine.store.render(copy), map(draft, (_, x, y) => get(draft, draft.w - 1 - x, y)))
    const exported = call(engine, 'project.export_file', {})
    const imported = call(engine, 'project.import_file', { data: exported.data })
    assert.deepEqual(asset(engine, p, imported.id).skeleton.bindings[0].mesh, mesh)
    assert.deepEqual(render(engine, p, imported.id), draft)
    const archive = JSON.parse(Buffer.from(exported.data, 'base64').toString('utf8'))
    archive.project.assets[p.assetId].skeleton.bindings[0].mesh.boneId = 'missing'
    assert.equal(engine.call('project.import_file', { data: Buffer.from(JSON.stringify(archive)).toString('base64') }).ok, false)
  } finally { engine.store.db.close() }
})


test('Parts export reconstructs changing mesh poses and reuses identical posed cels', () => {
  const engine = new Engine(':memory:')
  try {
    const p = sample(engine)
    const { assetId } = p
    call(engine, 'skeleton.layer_mesh', { ...p, mesh })
    call(engine, 'timeline.frame', { assetId, index: 0, action: 'duplicate' })
    call(engine, 'skeleton.pose', { assetId, boneId: 'lower', index: 1, y: 5 })
    call(engine, 'timeline.frame', { assetId, index: 1, action: 'duplicate' })
    const preview = (frame) => decode(Buffer.from(call(engine, 'render.preview', { assetId, frame }).data, 'base64'))
    assert.notDeepEqual(preview(0), preview(1))
    assert.deepEqual(preview(1), preview(2))
    const files = unzipSync(Buffer.from(call(engine, 'export.asset', { assetId, format: 'parts' }).data, 'base64'))
    const atlas = decode(Buffer.from(files['parts.png']))
    const { frames, size, rects } = JSON.parse(Buffer.from(files['parts.json']))
    assert.deepEqual(frames.map(({ parts }) => parts[0].cel), [0, 1, 1])
    frames.forEach(({ parts }, frame) => {
      const reconstructed = bitmap(...size)
      for (const part of parts)
        blit(reconstructed, region(atlas, ...rects[part.cel]), part.x, part.y, part.opacity)
      assert.deepEqual(reconstructed, preview(frame), 'frame ' + frame + ' must reconstruct exact pixels')
    })
  } finally { engine.store.db.close() }
})
