import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { renderFrameSfx } from '../core/frame-sfx.js'
import { makeSceneDemo } from './fixtures/scene-editor/demo.js'

const app = studio({ database: ':memory:' })
try {
  const { call, scene } = await makeSceneDemo(app)
  const { assetId } = await call('generator.create_character', { archetype:'farmer', motion:'modular-study', facing:'all', actionPack:'extended' })
  const { asset } = await call('asset.inspect', { assetId })
  const index = asset.frames.findIndex(({ tag, event }) => tag === 'mine' && event === 'mine_impact')
  assert.notEqual(index, -1)
  const spec = { preset: 'stone-impact', seed: 404, gain: .65, durationMs: 160 }
  const before = await call('scene.stage.export', { scene:{ ...scene, player:{assetId} }, target:'godot' })
  assert.ok(!Object.keys(unzipSync(Buffer.from(before.data,'base64'))).some(key => key.endsWith('.wav')))
  await call('sfx.assign_frame', {assetId,index,event:'mine_impact',...spec})
  for (const target of ['godot','phaser']) {
    const result = await call('scene.stage.export', {scene:{ ...scene, player:{assetId} }, target})
    const bytes = Buffer.from(result.data,'base64')
    const files = unzipSync(bytes)
    const prefix = target === 'phaser' ? 'assets/' : ''
    const { player } = JSON.parse(Buffer.from(files[prefix + 'scene.json']))
    const sounds = Object.entries(player.views).flatMap(([facing, clips]) =>
      Object.entries(clips).flatMap(([clip, frames]) => frames.flatMap(({ event, sound }, frame) => sound ? [{ facing,clip,event,sound,frame }] : [])))
    assert.equal(sounds.length,1)
    const cue = sounds[0]
    assert.deepEqual({facing:cue.facing,clip:cue.clip,event:cue.event,frame:cue.frame}, { facing:'down',clip:'mine',event:'mine_impact',frame:4 })
    assert.deepEqual(Buffer.from(files[prefix+cue.sound]),renderFrameSfx(spec))
    assert.equal(Object.keys(files).filter(key=>key.endsWith('.wav')).length,1)
    if (process.argv[2]) await writeFile(join(process.argv[2],target+'.zip'),bytes)
  }
  console.log('Godot and Phaser package exact deterministic bytes for the one authored Mining impact; silent actions ship no WAV.')
} finally { await app.close() }
