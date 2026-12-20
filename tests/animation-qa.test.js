import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import '../core/animation-qa.js'
import { Engine } from '../core/index.js'
import { bitmap, blit, bounds, decode, get, png, set } from '../core/raster.js'

function fixture(t) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  return {
    engine,
    run(tool, args) {
      const response = engine.call(tool, args)
      assert.ok(response.ok, tool + ': ' + response.error?.message)
      return response.result
    },
  }
}

test('animation QA reports evidence per clip position and never implies visual approval', (t) => {
  const { engine, run } = fixture(t)
  const { assetId, asset } = run('asset.create', { name: 'Boundary actor', width: 16, height: 16 })
  const behindId = asset.layers[0].id
  const { layerId: aboveId } = run('layer.create', { assetId, name: 'Top' })
  run('draw.set_pixel', { assetId, layerId: behindId, x: 5, y: 5, color: '#ff0000' })
  run('draw.set_pixel', { assetId, layerId: aboveId, x: 0, y: 7, color: '#00ff00' })
  run('timeline.frame', { assetId, index: 0, action: 'duplicate' })
  run('timeline.cel', { assetId, layerId: aboveId, index: 1, op: 'clear' })
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'right', loop: true, order: [1, 0, 1] })
  const version = engine.store.row('woodland').version
  const before = { tag: 'Idle', position: 0 }, after = { tag: 'Idle', position: 1 }
  const { validation, data } = run('quality.audit_animation', {
    assetId, tags: ['Idle'],
    boundaries: [{ from: before, to: after, maxChanged: 0 }],
    drawOrder: [{ frame: after, behindId: aboveId, aboveId: behindId }],
    preview: { tag: 'Idle', positions: [0, 1, 2], cellSize: 16 },
  })
  assert.equal(engine.store.row('woodland').version, version)
  assert.equal(validation.visual, 'Human Review Required')
  assert.equal(validation.status, 'Warning')
  const edge = validation.issues.find((issue) => issue.code === 'canvas-edge-contact')
  assert.deepEqual([edge.direction, edge.index, edge.position, edge.sides], ['right', 0, 1, ['left']])
  const order = validation.issues.find((issue) => issue.code === 'draw-order-mismatch')
  assert.deepEqual([order.behindId, order.aboveId, order.index], [aboveId, behindId, 0])
  assert.equal(validation.boundaries[0].changed, 0.5)
  const image = decode(Buffer.from(data, 'base64'))
  assert.deepEqual([image.w, image.h], [48, 16])
  assert.deepEqual(get(image, 0, 7), [0, 0, 0, 0])
  assert.deepEqual(get(image, 16, 7), [0, 255, 0, 255])
})

test('authored planted-foot drift measures world speed and non-uniform frame durations', (t) => {
  const { run } = fixture(t)
  const { assetId } = run('asset.create', { name: 'Planted actor', width: 16, height: 16 })
  run('draw.set_pixel', { assetId, x: 5, y: 5 })
  run('skeleton.add_bone', { assetId, boneId: 'foot', offset: [8, 12] })
  run('timeline.frame', { assetId, index: 0, action: 'update', duration: 100 })
  run('timeline.frame', { assetId, index: 0, action: 'duplicate' })
  run('timeline.frame', { assetId, index: 1, action: 'update', duration: 300 })
  run('timeline.frame', { assetId, index: 1, action: 'duplicate' })
  run('skeleton.pose', { assetId, index: 1, boneId: 'foot', x: -1, y: -0.75 })
  run('skeleton.pose', { assetId, index: 2, boneId: 'foot', x: -4, y: 0 })
  const contact = { tag: 'Idle', boneId: 'foot', start: 0, end: 2, axis: 'x', velocity: [10, 0], tolerance: 0.25 }
  const stable = run('quality.audit_animation', { assetId, contacts: [contact] })
  assert.equal(stable.validation.contacts[0].drift, 0)
  assert.ok(!stable.validation.issues.some((issue) => issue.code === 'foot-drift'))
  const sliding = run('quality.audit_animation', { assetId, contacts: [{ ...contact, velocity: [0, 0] }] })
  const drift = sliding.validation.issues.find((issue) => issue.code === 'foot-drift')
  assert.deepEqual([drift.position, drift.ms, drift.drift], [2, 400, 4])
  const bounced = run('quality.audit_animation', { assetId, contacts: [{ ...contact, axis: 'xy' }] })
  assert.equal(bounced.validation.contacts[0].drift, 0.75)
})

test('linked audit synchronizes independent views into a real PNG and flags missing requested clips', (t) => {
  const { run } = fixture(t)
  const directions = ['down', 'left', 'right', 'up']
  const views = Object.fromEntries(directions.map((direction) => [direction, { kind: 'blank' }]))
  const { assetId, directionSet } = run('character.create_direction_set', { name: 'Comparison actor', width: 16, height: 16, views })
  for (const [i, id] of Object.values(directionSet.members).entries()) {
    run('draw.set_pixel', { assetId: id, x: i + 1, y: 5, color: '#c4823d' })
    run('timeline.frame', { assetId: id, index: 0, action: 'duplicate' })
  }
  const { validation, metadata, data } = run('quality.audit_animation', {
    assetId, linkedSet: true, tags: ['Idle', 'Missing'], preview: { tag: 'Idle', positions: [1], cellSize: 16 },
  })
  assert.deepEqual(metadata.rows.map(({ direction }) => direction), directions)
  assert.deepEqual(validation.issues.filter(({ code }) => code === 'missing-clip').map(({ direction }) => direction), directions)
  assert.equal(validation.status, 'Failed')
  const image = decode(Buffer.from(data, 'base64'))
  for (const [i] of directions.entries()) assert.deepEqual(get(image, i + 1, 16 * i + 5), [196, 130, 61, 255])
})

test('attachment audit identifies the exact frame where a support hand misses its socket', (t) => {
  const { run } = fixture(t)
  const { assetId, asset } = run('asset.create', { name: 'Double grip actor', width: 16, height: 16 })
  const layerId = asset.layers[0].id, layerName = asset.layers[0].name
  run('draw.set_pixel', { assetId, x: 5, y: 5 })
  run('skeleton.add_bone', { assetId, boneId: 'holder', offset: [7, 7] })
  run('skeleton.add_bone', { assetId, boneId: 'support', parentId: 'holder', offset: [2, 0] })
  run('skeleton.bind_layer', { assetId, layerId, boneId: 'holder', pivot: [0, 0] })
  run('timeline.frame', { assetId, index: 0, action: 'duplicate' })
  run('skeleton.pose', { assetId, index: 1, boneId: 'support', y: 1 })
  const grip = { tag: 'Idle', holderBoneId: 'holder', supportBoneId: 'support', offset: [2, 0], start: 0, end: 1 }
  const { validation } = run('quality.audit_animation', {
    assetId, grips: [grip], requiredBindings: [{ layerName, boneId: 'holder' }, { layerName: 'Sword', boneId: 'holder' }],
  })
  assert.equal(validation.grips[0].distance, 1)
  const detached = validation.issues.find(({ code }) => code === 'grip-detached')
  assert.deepEqual([detached.position, detached.index], [1, 1])
  const missing = validation.issues.filter(({ code }) => code === 'required-binding-mismatch')
  assert.deepEqual(missing.map(({ layerName, matchingLayers }) => [layerName, matchingLayers]), [['Sword', 0]])
})

test('visual jitter review isolates a shifted pose without flagging clean or intentional changing art', (t) => {
  const { run, engine } = fixture(t)
  const { assetId, asset } = run('asset.create', { name: 'Jitter actor', width: 16, height: 16 })
  const layerId = asset.layers[0].id
  run('draw.set_pixel', { assetId, x: 5, y: 5, color: '#ffee11' })
  run('draw.set_pixel', { assetId, x: 6, y: 6, color: '#4499ff' })
  for (const index of [0, 1]) run('timeline.frame', { assetId, index, action: 'duplicate' })
  const review = (options = {}) => run('quality.audit_animation', { assetId, jitter: options }).validation
  const shift = (index, x, y = 0) => run('timeline.keyframe', { assetId, layerId, index, x, y })

  assert.deepEqual(review().jitter.candidates, [])
  shift(2, 2, -1)
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'none', loop: false, order: [1, 2, 0] })
  const version = engine.store.row('woodland').version
  assert.equal(run('quality.audit_animation', { assetId }).validation.jitter, null)
  const shifted = review()
  assert.equal(engine.store.row('woodland').version, version)
  assert.equal(shifted.status, 'Passed')
  assert.deepEqual(shifted.issues, [])
  assert.equal(shifted.jitter.candidates.length, 1)
  const candidate = shifted.jitter.candidates[0]
  assert.deepEqual([candidate.index, candidate.position, candidate.offset, candidate.before.index, candidate.after.index],
    [2, 1, [2, -1], 1, 0])
  assert.deepEqual(review({ maxShift: 1 }).jitter.candidates, [])

  run('draw.set_pixel', { assetId, layerId, frame: 2, x: 6, y: 6, color: '#7a0033' })
  assert.deepEqual(review().jitter.candidates, [], 'a redrawn pose is not an exact translation')
  run('timeline.cel', { assetId, layerId, index: 2, op: 'reset' })
  shift(0, 4, -2)
  assert.deepEqual(review().jitter.candidates, [], 'steady travel is not a reversal')
  shift(0, 0)
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'none', loop: false, order: [2, 0, 1] })
  assert.deepEqual(review().jitter.candidates, [], 'no wrap for one-shot clips')
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'none', loop: true, order: [2, 0, 1] })
  assert.equal(review().jitter.candidates[0]?.position, 0)
  shift(2, -5)
  assert.deepEqual(review({ maxShift: 8 }).jitter.candidates, [], 'clipped or edge-touching poses are not compared')
})

test('Orc walk master catches an off-palette pixel and 2px registration fault without rejecting other poses', (t) => {
  const { run, engine } = fixture(t)
  const { assetId: masterId } = run('generator.create_character', {
    motion: 'modular-study', facing: 'right', archetype: 'orc', actionPack: 'extended', scale: 1,
  })
  const master = engine.store.load('woodland').p.assets[masterId]
  const indices = master.frames.flatMap(({ tag }, index) => tag === 'walk' ? [index] : [])
  assert.equal(indices.length, 8)
  const originals = indices.map((index) => engine.store.render(master, index))
  const source = { kind: 'master', assetId: masterId, frames: indices }
  const makeCandidate = (name, corrupt) => {
    const { width, height } = master
    const sheet = bitmap(width * originals.length, height)
    let badPixel
    for (const [i, frame] of originals.entries()) {
      const x = i * width
      const b = bounds(frame)
      assert.ok(b.x > 0 && b.x + b.w + 2 < width)
      blit(sheet, frame, x + (corrupt && i === 4 ? 2 : 0), 0)
      if (corrupt && i === 2) {
        const pixel = frame.data.findIndex((byte, j) => j % 4 === 3 && byte === 255) >> 2
        badPixel = [pixel % width, Math.floor(pixel / width)]
        set(sheet, x + badPixel[0], badPixel[1], [250, 0, 249, 255])
        // RGB on an alpha-zero pixel is not rendered and cannot fail the check.
        set(sheet, x, 0, [13, 251, 253, 0])
      }
    }
    const { assetId } = run('image.import', { name, png: png(sheet).toString('base64') })
    const result = run('spritesheet.slice', { assetId, width, height })
    run('timeline.clip', { assetId: result.assetId, tag: 'Loop', direction: 'right', loop: true })
    return { assetId: result.assetId, badPixel }
  }
  const clean = makeCandidate('Accepted walk', false)
  const changed = makeCandidate('AI candidate walk', true)
  const compare = (assetId, extraColors = []) => run('quality.audit_animation', {
    assetId, tags: ['Loop'], palette: { source, extraColors }, jitter: {},
    anchors: indices.map((index, position) => ({
      frame: { tag: 'Loop', position }, reference: { assetId: masterId, index },
    })),
  }).validation
  const version = engine.store.row('woodland').version
  const before = compare(clean.assetId)
  assert.equal(before.status, 'Passed')
  assert.equal(before.palette.framesChecked, 8)
  assert.equal(before.palette.pixelsOutside, 0)
  assert.equal(before.anchors.filter(({ status }) => status === 'Matched').length, 8)
  assert.deepEqual(before.jitter.candidates, [])
  const after = compare(changed.assetId)
  assert.equal(after.status, 'Failed')
  assert.deepEqual(after.palette.examples.map(({ position, colors }) => [position, colors]),
    [[2, [{ color: '#fa00f9', pixels: 1, firstPixel: changed.badPixel }]]])
  assert.equal(after.palette.framesOutside, 1)
  assert.equal(after.palette.pixelsOutside, 1)
  assert.deepEqual(after.anchors.filter(({ status }) => status === 'Offset').map(({ position, offset, drift }) =>
    [position, offset, drift]), [[4, [2, 0], [2, 0]]])
  assert.equal(after.anchors[2].status, 'Not Comparable')
  assert.equal(after.anchors[2].reason, 'different-visible-pixels')
  const excepted = compare(changed.assetId, ['#FA00F9'])
  assert.equal(excepted.palette.pixelsOutside, 0)
  assert.equal(excepted.status, 'Warning')
  const knownMove = run('quality.audit_animation', { assetId: changed.assetId,
    anchors: [{ frame: { tag: 'Loop', position: 4 }, reference: { assetId: masterId, index: indices[4] }, expectedOffset: [2, 0] }],
  }).validation
  assert.equal(knownMove.anchors[0].status, 'Matched')
  assert.equal(knownMove.status, 'Passed')
  assert.equal(engine.store.row('woodland').version, version)
  assert.equal(engine.call('quality.audit_animation', { assetId: changed.assetId,
    palette: { source: { kind: 'master', assetId: masterId, frames: [239] } } }).ok, false)
})

test('compact lean MCP preserves palette and anchor evidence with a native contact sheet', async () => {
  const client = new Client({ name: 'character-qa-smoke', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  try {
    const invoke = async (tool, args) => {
      const reply = await client.callTool({ name: 'system.invoke', arguments: { tool, args } })
      assert.equal(reply.structuredContent.ok, true)
      return reply
    }
    const { structuredContent: { result: { assetId } } } = await invoke('asset.create',
      { name: 'QA fixture', width: 16, height: 16 })
    const { structuredContent: { result: { asset } } } = await client.callTool({ name: 'asset.inspect', arguments: { assetId } })
    const layerId = asset.layers[0].id
    await invoke('draw.set_pixel', { assetId, x: 5, y: 5, color: '#222222' })
    await invoke('timeline.frame', { assetId, action: 'duplicate', index: 0 })
    await invoke('timeline.frame', { assetId, action: 'duplicate', index: 1 })
    await invoke('timeline.clip', { assetId, tag: 'Idle', loop: true, direction: 'right' })
    await invoke('timeline.keyframe', { assetId, index: 1, layerId, x: 2 })
    await invoke('draw.set_pixel', { assetId, frame: 2, x: 5, y: 5, color: '#fa00f9' })
    const reply = await invoke('quality.audit_animation', {
      assetId, palette: { source: { kind: 'colors', colors: ['#222222'] } },
      anchors: [{ frame: { tag: 'Idle', position: 1 }, reference: { assetId, index: 0 } }],
      preview: { tag: 'Idle', positions: [0, 1, 2], cellSize: 16 },
    })
    const { validation } = reply.structuredContent.result
    assert.equal(validation.status, 'Failed')
    assert.equal(validation.palette.examples[0].direction, 'right')
    assert.deepEqual(validation.anchors[0].drift, [2, 0])
    const summary = JSON.parse(reply.content.find(({ type }) => type === 'text').text).result.validation
    assert.deepEqual(summary.palette.firstFrame.firstColor, { color: '#fa00f9', pixels: 1, firstPixel: [5, 5] })
    assert.deepEqual(summary.anchors.first.drift, [2, 0])
    assert.equal(reply.content.filter(({ type }) => type === 'image').length, 1)
    const image = decode(Buffer.from(reply.content.find(({ type }) => type === 'image').data, 'base64'))
    assert.deepEqual([image.w, image.h], [48, 16])
    assert.deepEqual(get(image, 32 + 5, 5), [250, 0, 249, 255])
  } finally { await client.close() }
})
