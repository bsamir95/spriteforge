import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { bitmap, png, set } from '../core/raster.js'
import { testServer } from './test-server.js'

function tile(primary, center) {
  const image = bitmap(32, 32)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++)
    set(image, x, y, x > 4 && x < 27 && y > 4 && y < 27 && (x + y) % 7 === 0 ? center : primary)
  return png(image)
}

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
  const dialog = page.getByRole('dialog')
  const button = name => dialog.getByRole('button', { name, exact: true })
  const ready = () => dialog.getByText('Preview ready.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Environment', exact: true }).click()
  await button('Tileset Creator').click()
  await ready()

  await dialog.getByText('Edit map rows (0 or 1)', { exact: true }).click()
  const rows = dialog.getByLabel('Map rows')
  const map = '011\n111\n111'
  await rows.fill(map)
  await dialog.getByText('Build atlas from two PNG tiles', { exact: true }).click()
  const foreground = dialog.getByLabel('Foreground tile PNG', { exact: true })
  const background = dialog.getByLabel('Background tile PNG', { exact: true })
  const generate = button('Generate 47-tile atlas')
  await background.setInputFiles({ name: 'background.png', mimeType: 'image/png', buffer: tile([18, 31, 66, 255], [30, 64, 103, 255]) })
  assert.ok(await generate.isDisabled())
  await foreground.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: png(bitmap(16, 16)) })
  await dialog.getByText('invalid.png is 16 × 16 px. This tile must be 32 × 32 px.', { exact: true }).waitFor()
  assert.equal(await foreground.getAttribute('aria-invalid'), 'true')
  assert.ok(await generate.isDisabled())
  await foreground.setInputFiles({ name: 'relabelled.png', mimeType: 'image/png', buffer: Buffer.from('not a png') })
  await dialog.getByText('relabelled.png is not a PNG. Choose a PNG file.', { exact: true }).waitFor()
  assert.ok(await generate.isDisabled())
  await foreground.setInputFiles({ name: 'foreground.png', mimeType: 'image/png', buffer: tile([196, 134, 59, 255], [220, 175, 103, 255]) })
  await dialog.getByText('foreground.png · 32 × 32 px · PNG ready', { exact: true }).waitFor()
  await dialog.getByText('background.png · 32 × 32 px · PNG ready', { exact: true }).waitFor()
  assert.equal(await foreground.getAttribute('aria-invalid'), null)
  const sent = page.waitForRequest(r => r.postDataJSON()?.tool === 'tileset.preview' && r.postDataJSON().args.baseTiles)
  await generate.click()
  const { args } = (await sent).postDataJSON()
  assert.deepEqual(Object.keys(args).sort(), ['baseTiles', 'grid', 'projectId'])
  assert.equal(args.grid.join('\n'), map)
  await ready()
  assert.equal(await rows.inputValue(), map)
  assert.equal(await dialog.locator('[data-authored-cell]').count(), 56)
  assert.equal(await dialog.getByLabel('Tile role', { exact: true }).locator('option').count(), 48)
  const [file] = await Promise.all([page.waitForEvent('download'), button('Download tileset ZIP').click()])
  const files = unzipSync(await readFile(await file.path()))
  const bundle = JSON.parse(Buffer.from(files['tileset.json']))
  assert.ok(files['source-atlas.png']?.length)
  assert.equal(bundle.authored.assignments.length, 47)
  assert.equal(JSON.parse(Buffer.from(files['map.json'])).grid.join('\n'), map)
  await button('Save editable tileset').click()
  await dialog.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  await dialog.getByText('Build atlas from two PNG tiles', { exact: true }).click()
  const mismatched = bitmap(32, 32)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++)
    set(mismatched, x, y, x === 0 && y === 8 ? [219, 70, 71, 255] : [196, 134, 59, 255])
  await foreground.setInputFiles({ name: 'edge-mismatch.png', mimeType: 'image/png', buffer: png(mismatched) })
  const repair = dialog.getByRole('checkbox', { name: 'Repair mismatched outer edges', exact: true })
  const variants = dialog.getByRole('checkbox', { name: 'Add alternate tile artwork', exact: true })
  assert.ok(!(await repair.isChecked()) && !(await variants.isChecked()))
  await generate.click()
  await dialog.getByText(/Make the opposite edges match in your image editor/).waitFor()
  assert.ok(!(await repair.isChecked()), 'repair must not turn on silently')
  await repair.check()
  await variants.check()
  const repairedRequest = page.waitForRequest(r => r.postDataJSON()?.tool === 'tileset.preview' && r.postDataJSON()?.args?.baseTiles?.repairEdges)
  const version = async () => (await (await page.request.get(server.url + '/api/version')).json()).version
  const beforeRepairVersion = await version()
  await generate.click()
  const repairedArgs = (await repairedRequest).postDataJSON().args
  assert.equal(repairedArgs.baseTiles.variants, true)
  await ready()
  assert.equal(await version(), beforeRepairVersion, 'preview must not save or write')
  await dialog.getByText('Review edge repair', { exact: true }).waitFor()
  const repairPanel = dialog.locator('#base-tile-repair')
  assert.match(await repairPanel.innerText(), /Foreground: [1-9][0-9]* changed pixels/)
  assert.match(await repairPanel.innerText(), /Background: 0 changed pixels/)
  const beforeImage = repairPanel.getByRole('img', { name: 'Before repair', exact: true }).first()
  const afterImage = repairPanel.getByRole('img', { name: 'After repair', exact: true }).first()
  assert.notEqual(await beforeImage.getAttribute('src'), await afterImage.getAttribute('src'))
  const alternate = dialog.getByRole('button', { name: /^Slot \d+: Alternate for / }).first()
  await alternate.click()
  assert.ok(await button('Assign selected cell').isDisabled())
  const [variantFile] = await Promise.all([page.waitForEvent('download'), button('Download tileset ZIP').click()])
  const variantContents = unzipSync(await readFile(await variantFile.path()))
  const alternateBundle = JSON.parse(Buffer.from(variantContents['tileset.json']))
  assert.ok(alternateBundle.authored.variants.length > 0)
  await button('Save editable tileset').click()
  await dialog.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Two base tiles Chromium: file validation, 47 editable masks, existing map, repair preview, reserved variants, ZIP and save passed.')
} finally {
  await browser?.close()
  await server.stop()
}
