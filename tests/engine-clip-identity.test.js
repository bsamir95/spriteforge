import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'

test('engine clip names depend only on exact asset identity and tag, not pack ordering', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args) => (await app.call(tool, args)).result
  const tags = ['Walk/Left', 'Walk?Left', 'Walk_Left', 'Walk_002fLeft', 'Yeriş', 'Walk-Left']
  for (const [index, tag] of tags.entries()) await call('timeline.frame', {
    assetId: 'campfire', action: 'update', index, tag,
  })
  const pack = async (ids, engine) => {
    const { data } = await call('export.engine', { ids, engine })
    const files = unzipSync(Buffer.from(data, 'base64'))
    assert.match(Buffer.from(files['README.txt']).toString(), /legacyName is migration metadata only/)
    return JSON.parse(Buffer.from(files['animations.json']))
  }
  const reference = await pack(['campfire'], 'godot')
  const names = data => Object.fromEntries(data.filter(c => c.assetId === 'campfire').map(c => [c.tag, c.name]))
  assert.deepEqual(Object.keys(names(reference)).sort(), [...tags].sort())
  assert.equal(new Set(Object.values(names(reference))).size, tags.length)
  assert.equal(reference[0].legacyName, 'campfire_0_Walk_Left')
  for (const engine of ['godot', 'phaser', 'unity']) {
    for (const ids of [['oak', 'campfire'], ['campfire', 'oak']]) {
      const clips = await pack(ids, engine)
      assert.deepEqual(names(clips), names(reference))
      assert.equal(new Set(clips.map(clip => clip.name)).size, clips.length)
      assert.ok(clips.every(clip => /^[a-zA-Z0-9_-]+$/.test(clip.name)))
    }
  }
})
