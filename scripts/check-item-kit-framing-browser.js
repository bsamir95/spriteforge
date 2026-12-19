import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(14000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const waitPreview = (predicate) => page.waitForResponse((r) => {
    if (!r.url().endsWith('/api/call')) return false
    const call = r.request().postDataJSON()
    return call.tool === 'generator.preview' && predicate(call.args)
  })
  await page.goto(server.url + '?kind=potion')
  await button('Create').click()
  const framing = dialog.locator('[name=framing]')
  assert.equal(await framing.isHidden(), true)
  const original = waitPreview((o) => o.kind === 'potion' && o.projection === 'item-kit' && !o.framing)
  await dialog.getByRole('checkbox', { name: 'Item kit 3/4', exact: true }).check()
  const previous = await (await original).json()
  assert.ok(previous.ok, previous.error?.message)
  assert.equal(await framing.inputValue(), 'original')
  await dialog.locator('[name=kitSize]').selectOption('64')
  const updated = waitPreview((o) => o.kind === 'potion' && o.projection === 'item-kit' && o.framing === 'full' && o.width === 64)
  await framing.selectOption('full')
  const preview = await (await updated).json()
  assert.ok(preview.ok, preview.error?.message)
  assert.equal(preview.result.recipe.framing, 'full')
  await dialog.locator('#createArt:enabled').waitFor()
  await button('Generate', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await button('Export asset').click()
  await dialog.getByLabel('Format').selectOption('reusable')
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download', dialog).click()])
  const bytes = await readFile(await download.path())
  const parts = unzipSync(bytes)
  assert.deepEqual(Buffer.from(parts['asset.png']), Buffer.from(preview.result.data, 'base64'))
  const metadata = JSON.parse(Buffer.from(parts['asset.json']))
  assert.deepEqual([metadata.recipe.framing, metadata.pivot], ['full', [32, 50]])
  await page.goto(server.url + '?kind=lantern')
  await button('Create').click()
  await dialog.getByRole('checkbox', { name: 'Item kit 3/4', exact: true }).check()
  assert.equal(await dialog.locator('[name=framing]').isHidden(), true)
  assert.deepEqual(errors, [])
  console.log('PASS Chromium: classic hides Framing; Original default; 64 px Full preview/create/ZIP byte parity; lantern hides Full.')
} finally {
  await browser?.close()
  await server.stop()
}
