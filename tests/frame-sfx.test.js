import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { renderFrameSfx } from '../core/frame-sfx.js'
import { Engine } from '../core/index.js'

function call(engine, tool, args = {}) {
  const r = engine.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r
}

test('stone impact produces valid deterministic mono PCM with bounded gain, silence, and a short muffled tail', () => {
  const config = { preset: 'stone-impact', seed: 2233, gain: .8, durationMs: 240 }
  const bytes = renderFrameSfx(config)
  assert.deepEqual(bytes, renderFrameSfx(config))
  assert.notDeepEqual(bytes, renderFrameSfx({ ...config, seed: 2234 }))
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8)
  assert.equal(bytes.readUInt16LE(20), 1)
  assert.equal(bytes.readUInt16LE(22), 1)
  assert.equal(bytes.readUInt32LE(24), 24000)
  assert.equal(bytes.readUInt16LE(34), 16)
  assert.equal(bytes.toString('ascii', 36, 40), 'data')
  assert.equal(bytes.readUInt32LE(40), 24000 * .24 * 2)
  assert.equal(bytes.readInt16LE(44), 0)
  assert.equal(bytes.readInt16LE(bytes.length - 2), 0)
  const energy = (start, end) => {
    let sum = 0
    for (let i = start; i < end; i++) sum += bytes.readInt16LE(44 + i * 2) ** 2
    return sum / (end - start)
  }
  assert.ok(energy(20, 480) > energy(4800, 5280) * 50)
  for (let i = 44; i < bytes.length; i += 2) assert.ok(Math.abs(bytes.readInt16LE(i)) <= 32767 * .8 + 1)
  assert.ok(renderFrameSfx({ ...config, gain: 0 }).subarray(44).every((v) => v === 0))
  assert.throws(() => renderFrameSfx({ ...config, durationMs: 501 }))
})

test('read-only SFX preview and single-drawing assignment persist on native reopen, clear keeps event, and Undo restores metadata', () => {
  const e = new Engine(':memory:')
  try {
    const assetId = 'campfire'
    const before = e.store.row('woodland')
    const preview = call(e, 'sfx.preview', { seed: 7 })
    assert.deepEqual(e.store.row('woodland'), before)
    assert.equal(preview.result.mimeType, 'audio/wav')
    assert.deepEqual(Buffer.from(preview.result.data, 'base64'), renderFrameSfx(preview.result.sfx))
    const assigned = call(e, 'sfx.assign_frame', { assetId, index: 1, event: 'mine-impact', seed: 7 })
    assert.equal(assigned.version, before.version + 1)
    assert.deepEqual(assigned.result.asset.frames[1].sfx, preview.result.sfx)
    assert.equal(assigned.result.asset.frames[1].event, 'mine-impact')
    assert.ok(!assigned.result.asset.frames[0].sfx)
    const native = call(e, 'project.export_file')
    const reopened = call(e, 'project.import_file', { data: native.result.data, name: 'SFX reopen' }).result.projectId
    const state = call(e, 'asset.inspect', { assetId, projectId: reopened }).result.asset
    assert.deepEqual(state.frames[1].sfx, preview.result.sfx)
    assert.equal(state.frames[1].event, 'mine-impact')
    const clear = call(e, 'sfx.clear_frame', { assetId, index: 1 })
    assert.equal(clear.result.asset.frames[1].event, 'mine-impact')
    assert.ok(!clear.result.asset.frames[1].sfx)
    call(e, 'history.undo')
    const restored = call(e, 'asset.inspect', { assetId }).result.asset
    assert.deepEqual(restored.frames[1].sfx, preview.result.sfx)
    call(e, 'history.undo')
    assert.ok(!call(e, 'asset.inspect', { assetId }).result.asset.frames[1].sfx)
  } finally { e.store.db.close() }
})


test('compact lean MCP previews one native WAV without writing and keeps SFX on only the assigned drawing', async () => {
  const c = new Client({ name: 'frame-sfx-mcp-test', version: '1' })
  await c.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  const invoke = (tool, args, expectedVersion) => c.callTool({ name: 'system.invoke', arguments: { tool, args, expectedVersion } })
  const inspect = () => c.callTool({ name: 'asset.inspect', arguments: { assetId: 'campfire' } })
  try {
    const before = (await inspect()).structuredContent
    const preview = await invoke('sfx.preview', { preset: 'stone-impact', seed: 71 })
    const r = preview.structuredContent
    assert.equal(r.ok, true, r.error?.message)
    assert.equal(r.version, before.version)
    assert.equal(r.responseProfile, 'lean')
    assert.ok(!Object.hasOwn(r.result, 'data'))
    const audio = preview.content.filter(({type}) => type === 'audio')
    assert.equal(audio.length, 1)
    assert.equal(audio[0].mimeType, 'audio/wav')
    assert.deepEqual(Buffer.from(audio[0].data, 'base64'), renderFrameSfx(r.result.sfx))
    assert.ok(!preview.content.find(({type}) => type === 'text').text.includes(audio[0].data.slice(0, 200)))
    assert.equal((await inspect()).structuredContent.version, before.version)
    const assigned = (await invoke('sfx.assign_frame', { assetId: 'campfire', index: 2,
      event: 'mine-impact', ...r.result.sfx }, r.version)).structuredContent
    assert.equal(assigned.ok, true, assigned.error?.message)
    assert.equal(assigned.version, before.version + 1)
    const after = (await inspect()).structuredContent.result.asset
    assert.deepEqual(after.frames.map(({sfx}) => sfx?.seed), [undefined, undefined, 71, undefined, undefined, undefined])
    assert.equal(after.frames[2].event, 'mine-impact')
    const native = (await invoke('project.export_file', {})).structuredContent
    const pack = JSON.parse(Buffer.from(native.result.data, 'base64'))
    pack.project.assets.campfire.frames[2].sfx.gain = 1.5
    const malformed = await invoke('project.import_file', { data: Buffer.from(JSON.stringify(pack)).toString('base64') })
    assert.equal(malformed.isError, true)
    assert.match(malformed.structuredContent.error.message, /gain/)
    assert.equal((await inspect()).structuredContent.version, assigned.version)
  } finally { await c.close() }
})
