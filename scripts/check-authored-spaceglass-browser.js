import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { bitmap, png, set } from '../core/raster.js'
import { layout } from '../core/terrain.js'
import { testServer } from './test-server.js'

// Independently drawn Spaceglass: slate floor plates with cyan-lit alloy corridors.
// No procedural terrain art or existing sample pixels are reused.
const source = bitmap(256, 224)
const C = [[10, 19, 37, 255], [20, 41, 64, 255], [35, 63, 88, 255],
  [21, 108, 141, 255], [52, 186, 182, 255], [166, 255, 228, 255], [176, 111, 59, 255]]
function fill(slot, paint) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++)
    set(source, (slot % 8) * 32 + x, Math.floor(slot / 8) * 32 + y, C[paint(x, y)])
}
const floor = (x, y) => Math.min(x, y, 31 - x, 31 - y) < 2 ? 0 :
  (x === 6 || x === 25) && (y === 6 || y === 25) ? 6 : (x + y) % 9 === 0 ? 2 : 1
layout('blob47').masks.forEach((mask, i) => fill(i, (x, y) => {
  if (Math.min(x, y, 31 - x, 31 - y) < 2) return 0
  const sx = Math.abs(x - 15.5), sy = Math.abs(y - 15.5)
  const core = sx + sy < 11
  const arm = [(mask & 1) && y < 16 && sx < 5.5, (mask & 2) && x > 15 && sy < 5.5,
    (mask & 4) && y > 15 && sx < 5.5, (mask & 8) && x < 16 && sy < 5.5].some(Boolean)
  if (!core && !arm) return floor(x, y)
  if (core && sx + sy > 8) return 4
  if (sx < 1 || sy < 1) return 5
  return (x - y) % 6 === 0 ? 4 : 3
}))
fill(48, floor)
const valid = png(source)
set(source, 5, 0, C[5])
const bad = png(source)

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => { throw error })
  await page.goto(server.url)
  const d = page.getByRole('dialog')
  const button = name => d.getByRole('button', { name, exact: true })
  const ready = () => d.getByText('Preview ready.', { exact: true }).waitFor()
  const preview = () => d.locator('#terrain-preview img').getAttribute('src')
  async function open() {
    await page.getByRole('button', { name: 'Environment', exact: true }).click()
    await button('Tileset Creator').click()
    await ready()
  }

  await open()
  const generated = await preview()
  await d.getByText('Import own atlas PNG', { exact: true }).click()
  const file = d.getByLabel('Open atlas PNG', { exact: true })
  await file.setInputFiles({ name: 'spaceglass-broken.png', mimeType: 'image/png', buffer: bad })
  const problem = d.getByRole('button', { name: 'Slot 0 → 48 · north, edge pixel 6', exact: true })
  await problem.waitFor()
  assert.ok(await button('Download tileset ZIP').isDisabled())
  await problem.click()
  assert.equal(await d.locator('[data-authored-cell="0"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await d.locator('[data-authored-cell="0"]').evaluate(el => document.activeElement === el), true)

  await file.setInputFiles({ name: 'spaceglass.png', mimeType: 'image/png', buffer: valid })
  await ready()
  assert.notEqual(await preview(), generated)
  const cell = d.locator('[data-terrain-cell="2,2"]')
  const bit = await cell.getAttribute('data-bit')
  await cell.click()
  await button("Preview terrain").click()
  await ready()
  assert.notEqual(await cell.getAttribute('data-bit'), bit)
  const own = await preview()
  await button('Save editable tileset').click()
  await d.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  await button('Close').click()
  await open()
  await button('Use selected tilemap layout').click()
  await d.getByText('Surface: Authored atlas · Renderer revision: 4', { exact: true }).waitFor()
  await ready()
  assert.equal(await preview(), own)
  const [fileDownload] = await Promise.all([page.waitForEvent('download'), button('Download tileset ZIP').click()])
  const zip = await readFile(await fileDownload.path())
  const parts = unzipSync(zip)
  assert.deepEqual(Buffer.from(parts['source-atlas.png']), valid)
  assert.equal('data:image/png;base64,' + Buffer.from(parts['preview.png']).toString('base64'), own)
  const output = process.argv[2]
  if (output) {
    await mkdir(output, { recursive: true })
    await writeFile(join(output, 'spaceglass.zip'), zip)
    await writeFile(join(output, 'spaceglass-preview.png'), parts['preview.png'])
  }
  console.log('Independent Spaceglass: broken edge located; fixed atlas saved, reopened and exported byte-for-byte.')
} finally {
  await browser?.close()
  await server.stop()
}
