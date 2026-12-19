import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, zipSync } from 'fflate'
import { studio } from '../sdk.js'

test('reusable pack imports six independent assets in one revision and rejects a bad final member atomically', async (t) => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const invoke = async (tool, args = {}) => (await app.call(tool, args)).result
  const projectId = (await invoke('project.create', { name: 'Reusable pack target' })).id
  const target = (tool, args = {}) => invoke(tool, { projectId, ...args })
  const assetIds = []
  for (let i = 0; i < 6; i++) {
    const { assetId } = await invoke('asset.create', { name: 'Pack asset ' + i, width: 16, height: 16 })
    await invoke('draw.set_pixel', { assetId, x: 5 + i, y: 8, color: '#ac7148' })
    assetIds.push(assetId)
  }
  const { data } = await invoke('export.reusable_pack', { assetIds })
  const start = await target('workspace.inspect')
  const history = await target('history.list')

  const bad = unzipSync(Buffer.from(data, 'base64'))
  const manifest = JSON.parse(Buffer.from(bad['manifest.json']))
  const last = manifest.assets.at(-1).metadata
  const metadata = JSON.parse(Buffer.from(bad[last]))
  metadata.sha256.rgba = '0'.repeat(64)
  bad[last] = Buffer.from(JSON.stringify(metadata))
  await assert.rejects(target('import.reusable_pack', { data: Buffer.from(zipSync(bad)).toString('base64') }), /hash/i)
  assert.deepEqual(await target('workspace.inspect'), start)
  assert.deepEqual(await target('history.list'), history)

  const imported = await target('import.reusable_pack', { data })
  assert.equal(imported.count, 6)
  assert.equal(new Set(imported.assetIds).size, 6)
  assert.ok(imported.assetIds.every((id) => !assetIds.includes(id)))
  const after = await target('history.list')
  assert.equal(after.history[0].parent, history.head)
  assert.equal(after.history.length, history.history.length + 1)

  await target('history.undo')
  const undone = await target('workspace.inspect')
  assert.deepEqual(undone.assets, start.assets)
  assert.equal(undone.head, start.head)
  await target('history.redo')
  assert.deepEqual((await target('workspace.inspect')).assets.map(({ id }) => id), imported.assetIds)
})
