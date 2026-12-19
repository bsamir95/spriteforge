import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { makeTextures } from './fixtures/editable-terrain-scene/materials.js'
import { testServer } from './test-server.js'

const server = await testServer()
const output = 'output/editable-terrain-scene'
const { foreground, background, prop } = makeTextures()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(server.url)
  const dialog = page.getByRole('dialog')
  const btn = name => dialog.getByRole('button', { name, exact: true })
  const environment = () => page.getByRole('button', { name: 'Environment', exact: true }).click()
  const tilesetReady = () => dialog.getByText('Preview ready.', { exact: true }).waitFor()
  const sceneReady = () => dialog.getByText('Scene preview ready.', { exact: true }).waitFor()
  const choose = async (control, name, buffer) => control.setInputFiles({ name, mimeType: 'image/png', buffer })

  await page.getByRole('button', { name: 'Import', exact: true }).click()
  const fileChooser = page.waitForEvent('filechooser')
  await page.getByText('Import PNG', { exact: true }).click()
  const imported = page.waitForResponse(r => r.request().postDataJSON()?.tool === 'image.import')
  await (await fileChooser).setFiles({ name: 'Fresh scene prop.png', mimeType: 'image/png', buffer: prop })
  const importedResult = await (await imported).json()
  assert.ok(importedResult.ok)

  await environment()
  await btn('Tileset Creator').click()
  await tilesetReady()
  await dialog.getByText('Build atlas from two PNG tiles', { exact: true }).click()
  await choose(dialog.getByLabel('Foreground tile PNG', { exact: true }), 'fresh-foreground.png', foreground)
  await choose(dialog.getByLabel('Background tile PNG', { exact: true }), 'fresh-background.png', background)
  const basePreview = page.waitForResponse(r => r.request().postDataJSON()?.tool === 'tileset.preview' &&
    r.request().postDataJSON()?.args?.baseTiles)
  await btn('Generate 47-tile atlas').click()
  const base = await (await basePreview).json()
  assert.ok(base.ok, base.error?.message)
  assert.equal(base.result.tileset.authored.assignments.length, 47)
  assert.equal(base.result.validation.seams, 0)
  await tilesetReady()
  await btn('Blank map').click()
  await tilesetReady()
  const brush = dialog.getByLabel('Map brush', { exact: true })
  const tileCell = (x, y) => dialog.locator('[data-terrain-cell="' + x + ',' + y + '"]')
  async function drag(x, y, toX, toY) {
    await tileCell(x, y).evaluate(el => el.scrollIntoView({ block: 'center' }))
    const a = await tileCell(x, y).boundingBox()
    const b = await tileCell(toX, toY).boundingBox()
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 7 })
    await page.mouse.up()
    await tilesetReady()
  }
  await brush.selectOption('draw')
  await drag(2, 3, 9, 3)
  await drag(5, 3, 5, 7)
  await dialog.getByText('Edit map rows (0 or 1)', { exact: true }).click()
  const grid = (await dialog.getByLabel('Map rows', { exact: true }).inputValue()).split('\n')
  assert.equal(grid[3].slice(2, 10), '11111111')
  assert.ok(grid.slice(3, 8).every(row => row[5] === '1'))
  await btn('Save editable tileset').click()
  await dialog.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  await btn('Close').click()

  async function openSceneEditor() {
    await environment()
    await btn('Scene Editor').click()
    await sceneReady()
  }
  await openSceneEditor()
  const tool = dialog.getByLabel('Scene tool', { exact: true })
  const sceneCell = (x, y) => dialog.locator('[data-stage-cell="' + x + ',' + y + '"]')
  await tool.selectOption('spawn')
  await sceneCell(2, 3).click()
  await sceneReady()
  await tool.selectOption('blocked')
  await sceneCell(1, 3).click()
  await sceneReady()
  await tool.selectOption('place')
  await dialog.getByLabel('Library prop', { exact: true }).selectOption({ label: 'Fresh scene prop' })
  await dialog.getByRole('checkbox', { name: 'Add collision to new props', exact: true }).check()
  const placement = page.waitForResponse(r => r.request().postDataJSON()?.tool === 'scene.stage.preview' &&
    r.request().postDataJSON()?.args?.scene?.props?.length === 1)
  await sceneCell(7, 3).click()
  const placed = await (await placement).json()
  assert.ok(placed.ok, placed.error?.message)
  await sceneReady()
  await dialog.getByLabel('Scene name', { exact: true }).fill('Editable terrain browser proof')
  await btn('Save scene').click()
  await dialog.getByText('Scene saved to Asset Library.', { exact: true }).waitFor()
  await btn('Close').click()
  await openSceneEditor()
  await dialog.getByLabel('Saved scene', { exact: true }).selectOption({ label: 'Editable terrain browser proof' })
  const reopened = page.waitForResponse(r => r.request().postDataJSON()?.tool === 'scene.stage.preview' &&
    r.request().postDataJSON()?.args?.assetId)
  await btn('Open saved scene').click()
  const saved = await (await reopened).json()
  assert.ok(saved.ok, saved.error?.message)
  assert.deepEqual(saved.result.scene, placed.result.scene)
  assert.ok(saved.result.data === placed.result.data, 'reopened scene preview bytes differ')
  await sceneReady()
  const [download] = await Promise.all([page.waitForEvent('download'), btn('Download Godot scene ZIP').click()])
  await dialog.getByText('Godot ZIP downloaded. Edit terrain-editable.tscn and press F5 to play.', { exact: true }).waitFor()
  const archive = await readFile(await download.path())
  const files = unzipSync(archive)
  for (const path of ['scene-main.tscn', 'terrain-editable.tres', 'terrain-editable.tscn', 'atlas.png', 'tileset.json', 'map.json', 'project.godot'])
    assert.ok(files[path]?.length, 'missing native scene archive entry: ' + path)
  const text = path => Buffer.from(files[path]).toString('utf8')
  assert.match(text('scene-main.tscn'), /terrain-editable\.tscn/)
  assert.match(text('terrain-editable.tscn'), /TileMapLayer/)
  assert.deepEqual(JSON.parse(text('map.json')).grid, grid)
  const scene = JSON.parse(text('scene.json'))
  assert.equal(scene.terrainMode, 'tilemap')
  assert.deepEqual(scene.spawn, [2, 3])
  assert.deepEqual(scene.blocked, [[1, 3]])
  assert.equal(scene.props.length, 1)
  const anchor = saved.result.scene.props[0]
  assert.deepEqual([scene.props[0].x, scene.props[0].y, scene.props[0].collision], [anchor.x, anchor.y, anchor.collision])
  assert.deepEqual(anchor.collision, { width: 16, height: 12 })
  assert.ok(Buffer.from(files['preview.png']).equals(Buffer.from(saved.result.data, 'base64')))
  assert.deepEqual(errors, [])

  await mkdir(output, { recursive: true })
  await writeFile(output + '/browser-scene.zip', archive)
  await writeFile(output + '/browser-scene-preview.png', Buffer.from(saved.result.data, 'base64'))
  await dialog.locator('#stage-board img').scrollIntoViewIfNeeded()
  await page.screenshot({ path: output + '/browser-scene-studio.png' })
  console.log('Chromium: two fresh textures → 47 tiles → painted T-junction → scene → native TileMapLayer ZIP; saved placements and preview preserved.')
} finally {
  await browser?.close()
  await server.stop()
}
