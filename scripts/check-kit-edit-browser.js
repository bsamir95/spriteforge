import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(server.url)
  const d = page.getByRole('dialog')
  const button = name => d.getByRole('button', { exact: true, name })
  const open = () => page.getByRole('button', { exact: true, name: 'Kit Edit' }).click()
  const select = () => d.getByRole('checkbox', { exact: true, name: 'Forest Cottage' }).check()
  const op = d.getByLabel('Operation', { exact: true })
  const apply = button('Apply edits')
  await open()
  await select()
  // Margin alone retains the artwork's excessive palette and must fail QA.
  await op.selectOption('margin')
  await button('Add operation').click()
  await button('Preview edits').click()
  await d.getByText('QA failed', { exact: true }).waitFor()
  assert.ok(await apply.isDisabled())
  await button('Remove').click()
  for (const type of ['normalize', 'margin']) {
    await op.selectOption(type)
    await button('Add operation').click()
  }
  const preview = async () => {
    const response = page.waitForResponse(r => r.url().endsWith('/api/call') &&
      r.request().postDataJSON()?.tool === 'workflow.kit_edit_preview')
    await button('Preview edits').click()
    const result = await (await response).json()
    assert.ok(result.ok, result.error?.message)
    await d.getByText('QA passed', { exact: true }).waitFor()
    return result.result.items[0].after.pngSha256
  }
  const firstHash = await preview()
  await d.locator('summary').getByText('Recipe JSON', { exact: true }).click()
  const [recipe] = await Promise.all([page.waitForEvent('download'), button('Download recipe JSON').click()])
  assert.equal(recipe.suggestedFilename(), 'spriteforge-kit-edit.json')
  const saved = await readFile(await recipe.path())
  assert.deepEqual(JSON.parse(saved).operations.map(op => op.type), ['normalize', 'margin'])
  await button('Close').click()
  await open()
  await select()
  assert.ok(await apply.isDisabled())
  await d.locator('summary').getByText('Recipe JSON', { exact: true }).click()
  await d.getByLabel('Open recipe file').setInputFiles(await recipe.path())
  await d.getByText('Normalize palette', { exact: true }).filter({ visible: true }).last().waitFor()
  const secondHash = await preview()
  assert.equal(firstHash, secondHash, 'replayed recipe must have byte-identical preview')
  assert.ok(await apply.isEnabled())
  await apply.click()
  await d.getByText('Applied edits to 1 assets.', { exact: true }).waitFor()
  const [pack] = await Promise.all([page.waitForEvent('download'), button('Export edited pack').click()])
  assert.match(pack.suggestedFilename(), /\.zip$/)
  await button('Undo project change').click()
  await d.getByText('Undid last project change.', { exact: true }).waitFor()
  await button('Close').click()
  const call = async (tool, args) => {
    const response = await fetch(server.url + '/api/call', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tool, args }) })
    const json = await response.json()
    assert.ok(json.ok, json.error?.message)
    return json
  }
  const subjects = ['lantern', 'potion', 'chest', 'gem', 'rock', 'mushroom']
  const names = subjects.map(kind => 'Kit fixture ' + kind)
  const ids = []
  for (const [i, kind] of subjects.entries()) {
    const { result } = await call('generator.create', { kind, name: names[i],
      seed: 37 + i * 23, style: 'pixel', width: 32, height: 32, resolution: 32, shadow: false })
    ids.push(result.assetId)
  }
  await page.reload()
  await open()
  for (const name of names) await d.getByRole('checkbox', { exact: true, name }).check()
  for (const type of ['margin', 'resize', 'mirror']) {
    await op.selectOption(type)
    await button('Add operation').click()
  }
  const awaited = page.waitForResponse(r => r.url().endsWith('/api/call') &&
    r.request().postDataJSON()?.tool === 'workflow.kit_edit_preview')
  await button('Preview edits').click()
  const response = await awaited
  const { result: kit } = await response.json()
  assert.equal(kit.pass, true)
  assert.equal(kit.items.length, 6)
  await d.getByText('QA passed', { exact: true }).last().waitFor()
  assert.equal(await d.getByRole('img', { name: 'Before' }).count(), 6)
  assert.equal(await d.getByRole('img', { name: 'After' }).count(), 6)
  const api = (await call('workflow.kit_edit_preview', {
    assetIds: ids, recipe: kit.recipe,
  })).result
  const hashes = object => Object.fromEntries(object.items.map(i => [i.assetId, i.after.pngSha256]))
  assert.deepEqual(hashes(kit), hashes(api))
  await apply.click()
  await d.getByText('Applied edits to 6 assets.', { exact: true }).waitFor()
  const [six] = await Promise.all([page.waitForEvent('download'), button('Export edited pack').click()])
  const files = unzipSync(await readFile(await six.path()))
  const manifest = JSON.parse(Buffer.from(files['manifest.json']))
  assert.equal(manifest.assets.length, 6)
  await button('Undo project change').click()
  await d.getByText('Undid last project change.', { exact: true }).waitFor()
  const workspace = (await call('workspace.inspect', {})).result
  assert.ok(ids.every(id => workspace.assets.some(a => a.id === id)))
  assert.ok(!workspace.assets.some(a => a.name.startsWith('Kit fixture ') && a.name.endsWith(' · Kit edit')))
  assert.deepEqual(errors, [])
  console.log('Kit Edit Chromium: failed QA blocks writes; JSON recipe replay matches preview; apply, pack and undo pass.')
} finally {
  await browser?.close()
  await server.stop()
}
