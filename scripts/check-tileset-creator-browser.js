import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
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
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  const d = page.getByRole('dialog')
  const button = name => d.getByRole('button', { name, exact: true })
  const download = button('Download tileset ZIP')
  async function open() {
    await page.getByRole('button', { name: 'Environment', exact: true }).click()
    await button('Tileset Creator').click()
    await d.getByRole('heading', { name: 'Tileset Creator' }).waitFor()
    await download.waitFor()
    await d.getByText('Preview ready.', { exact: true }).waitFor()
  }
  await page.goto(server.url)
  await open()
  if (process.env.SPRITEFORGE_TILESET_SCREENSHOT) {
    await mkdir('output/tileset-pilot', { recursive: true })
    await page.screenshot({ path: 'output/tileset-pilot/studio-viewport.png' })
  }
  const surface = d.getByLabel('Surface detail', { exact: true })
  const pre = d.locator('#terrain-preview img')
  const rows = d.locator('[name=terrainRows]')
  const initial = await rows.inputValue()
  const natural = await pre.getAttribute('src')
  assert.equal(await surface.inputValue(), 'natural')
  await d.getByText('Surface: Natural shoreline · Renderer revision: 2', { exact: true }).waitFor()
  await surface.selectOption('original')
  await d.getByText('Surface: Original · Renderer revision: 1', { exact: true }).waitFor()
  assert.notEqual(await pre.getAttribute('src'), natural)
  assert.equal(await rows.inputValue(), initial)
  await surface.selectOption('natural')
  await d.getByText('Surface: Natural shoreline · Renderer revision: 2', { exact: true }).waitFor()
  assert.equal(await pre.getAttribute('src'), natural)
  const edges = d.locator('[name=terrainEdge]')
  await edges.selectOption('classic')
  assert.equal(await surface.inputValue(), 'original')
  assert.ok(await surface.locator('[value=natural]').isDisabled())
  await edges.selectOption('rounded')
  await surface.selectOption('natural')
  await d.getByText('Preview ready.', { exact: true }).waitFor()
  const cell = d.locator('[data-terrain-cell="0,0"]')
  const oldBit = await cell.getAttribute('data-bit')
  await cell.click()
  const newBit = await cell.getAttribute('data-bit')
  assert.notEqual(newBit, oldBit)
  assert.ok(await download.isDisabled())
  await d.locator('[name=terrainSystem]').selectOption('edge16')
  await button('Preview terrain').click()
  await d.getByText('Preview ready.', { exact: true }).waitFor()
  assert.match(await d.locator('#terrain-qa').innerText(), /Tiles: 16/)
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
  const files = unzipSync(await readFile(await file.path()))
  const grid = JSON.parse(Buffer.from(files['map.json'])).grid
  assert.equal(JSON.parse(Buffer.from(files['tileset.json'])).recipe.rendererRevision, 2)
  assert.equal(grid[0][0], newBit)
  assert.ok(files['atlas.png']?.length)
  await button('Save editable tileset').click()
  await d.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  await button('Close').click()
  await open()
  const storedRequest = page.waitForRequest(req => {
    const payload = req.postDataJSON()
    return payload?.tool === 'tileset.preview' && payload.args.assetId
  })
  await button('Use selected tilemap layout').click()
  assert.equal((await storedRequest).postDataJSON().args.surface, undefined)
  await d.getByText('Preview ready.', { exact: true }).waitFor()
  assert.ok(await d.locator('[name=terrainSystem]').isDisabled())
  assert.ok(await surface.isDisabled())
  assert.equal(await surface.inputValue(), 'natural')
  assert.equal(await cell.getAttribute('data-bit'), newBit)
  await cell.click()
  await button('Preview terrain').click()
  await d.getByText('Preview ready.', { exact: true }).waitFor()
  assert.equal(await cell.getAttribute('data-bit'), oldBit)
  assert.ok(files['tiled.tmj']?.length)
  await d.getByText('Import tileset ZIP', { exact: true }).click()
  await d.getByLabel('Open tileset ZIP', { exact: true }).setInputFiles(await file.path())
  await d.getByText('Tileset imported as editable assets.', { exact: true }).waitFor()
  assert.equal(await cell.getAttribute('data-bit'), newBit)
  assert.deepEqual(errors, [])
  console.log('Tileset Creator Chromium: editable terrain, QA, ZIP map, saved assets, and linked layout preview passed.')
} finally {
  await browser?.close()
  await server.stop()
}
