import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { readFile } from 'node:fs/promises'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(18_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (n, p = page) => p.getByRole('button', { name: n, exact: true })
  const dlg = page.getByRole('dialog')
  await page.goto(server.url + '?kind=lantern')
  await button('Create').click()
  const opt = dlg.getByRole('checkbox', { name: 'Item kit 3/4', exact: true })
  await opt.check()
  const accepted = page.waitForResponse((r) => {
    if (!r.url().endsWith('/api/call')) return false
    const { tool, args } = r.request().postDataJSON() || {}
    return (
      tool === 'generator.preview' &&
      args.projection === 'item-kit' &&
      args.width === 64 &&
      args.height === 64
    )
  })
  await dlg.locator('[name=kitSize]').selectOption('64')
  const preview = await (await accepted).json()
  assert.ok(preview.ok, preview.error?.message)
  assert.equal(preview.result.recipe.resolution, 32)
  await dlg.locator('#createArt:enabled').waitFor()
  await button('Generate', dlg).click()
  await dlg.waitFor({ state: 'hidden' })
  await button('Export asset').click()
  await dlg.getByLabel('Format').selectOption('reusable')
  const [file] = await Promise.all([page.waitForEvent('download'), button('Download', dlg).click()])
  const parts = unzipSync(await readFile(await file.path()))
  const metadata = JSON.parse(Buffer.from(parts['asset.json']))
  assert.deepEqual(Buffer.from(parts['asset.png']), Buffer.from(preview.result.data, 'base64'))
  assert.deepEqual(metadata.pivot, [32, 50])
  assert.deepEqual(metadata.camera, { yaw: 26, pitch: 32, projection: 'orthographic' })
  await page.goto(server.url + '?kind=oak')
  await button('Create').click()
  assert.equal(await dlg.locator('#itemKitControls').isHidden(), true)
  assert.deepEqual(errors, [])
  console.log(
    'Item Kit 3/4 Chromium: supported toggle, 64 px, preview/save/export byte parity and unsupported subject exclusion passed.',
  )
} finally {
  await browser?.close()
  await server.stop()
}
