import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { render, studio } from '../sdk.js'
import { digest } from '../core/store.js'
import { decode, get } from '../core/raster.js'
import { testServer } from './test-server.js'

const tmp = await mkdtemp(join(tmpdir(), 'spriteforge-procedural-'))
const output = resolve(process.argv[2] || 'output/procedural-pilot')
await mkdir(output, { recursive: true })
const database = join(tmp, 'pilot.sqlite')
const env = { ...process.env, SPRITEFORGE_DB: database }
const browser = await chromium.launch({
  channel: process.env.SPRITEFORGE_BROWSER || undefined,
  executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
})
const client = new Client({ name: 'procedural-pilot', version: '1' })
const app = studio({ database })
const { id: projectId } = (await app.call('project.create', { name: 'Trail Signal Lantern Pilot' })).result
const call = async (tool, args) => (await app.call(tool, { projectId, ...args })).result
const palette = ['#221e32','#44344e','#65546b','#584234','#7c583a','#a9784a','#ce9855','#efbc6a','#ffe0a0','#fff4d8','#16343d','#24545d','#39847c','#6db9a5','#a0d8c1','#e9e3d4']
const design = 'A weathered brass trail lantern with sea-glass panes and a hand-painted reflection.'
const rule = { locked: true, palette, renderer: 'pixel', perspective: 'Three-quarter', lighting: 'Upper left', outlineColor: '#221e32' }
let server
try {
  await call('style.update', { patch: rule })
  server = await testServer(database)
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const download = async (trigger) => {
    const [saved] = await Promise.all([page.waitForEvent('download'), trigger()])
    assert.equal(await saved.failure(), null)
    return readFile(await saved.path())
  }
  const waitRequest = tool => page.waitForResponse(response => {
    if (!response.url().endsWith('/api/call')) return false
    const payload = response.request().postDataJSON()
    return payload?.tool === tool && response.ok()
  })
  await page.goto(server.url + '?kind=lantern&project=' + encodeURIComponent(projectId))
  await button('Create').click()
  const before = (await (await page.request.get(server.url + '/api/version')).json()).version
  await dialog.locator('[name=width]').fill('32')
  await dialog.locator('[name=height]').fill('32')
  await dialog.locator('[name=seed]').fill('193')
  await dialog.getByLabel('Design note', { exact: false }).fill(design)
  await dialog.getByText('Details & color', { exact: true }).click()
  await dialog.locator('[name=resolution]').fill('32')
  await dialog.locator('[name=shadow]').uncheck()
  await dialog.locator('[name=tint]').check()
  const previewReady = page.waitForResponse(response => {
    if (!response.url().endsWith('/api/call')) return false
    const { tool, args } = response.request().postDataJSON() ?? {}
    return response.ok() && tool === 'generator.preview' && args.width === 32 && args.height === 32 &&
      args.seed === 193 && args.resolution === 32 && args.shadow === false && args.description === design && args.accent === '#6caba0'
  })
  await dialog.locator('[name=accent]').fill('#6caba0')
  const previewResponse = await (await previewReady).json()
  assert.ok(previewResponse.ok, previewResponse.error?.message)
  assert.equal((await (await page.request.get(server.url + '/api/version')).json()).version, before)
  const preview = previewResponse.result
  const recipe = preview.recipe
  const original = Buffer.from(preview.data, 'base64')
  await writeFile(join(output, 'generator-preview.png'), original)
  await page.locator('#createArt:enabled').waitFor()
  await page.screenshot({ path: join(output, 'generator-lab.png') })
  const generated = waitRequest('generator.create')
  await button('Generate', dialog).click()
  const createResponse = await (await generated).json()
  assert.ok(createResponse.ok, createResponse.error?.message)
  await dialog.waitFor({ state: 'hidden' })
  const { assetId } = createResponse.result
  const beforeEdit = await call('export.reusable_asset', { assetId })
  assert.equal(beforeEdit.metadata.generatorPixelsChanged, false)
  assert.equal(beforeEdit.metadata.sha256.rgba, preview.validation.sha256)
  assert.deepEqual(Buffer.from(unzipSync(Buffer.from(beforeEdit.data, 'base64'))['asset.png']), original)

  // One manual pixel of painted glass reflected in the native packed sprite.
  const img = decode(original)
  let target
  for (let y = 12; y < 21 && !target; y++) for (let x = 13; x <= 18; x++) {
    const pixel = get(img, x, y)
    if (pixel[3] === 255 && pixel.slice(0, 3).join() !== '255,244,216') { target = [x, y]; break }
  }
  assert.ok(target, 'Need a visible point in the glass for the edit')
  await button('Pencil (B)').click()
  const color = page.getByLabel('Color hex')
  await color.fill('#fff4d8')
  await color.press('Tab')
  const canvas = await page.locator('#canvas').boundingBox()
  assert.ok(canvas?.width)
  const painted = waitRequest('draw.stroke')
  await page.mouse.click(canvas.x + canvas.width * (target[0] + .5) / 32, canvas.y + canvas.height * (target[1] + .5) / 32)
  assert.ok((await (await painted).json()).ok)
  const settled = await call('asset.inspect', { assetId })
  assert.ok(settled.asset.layers.length >= 3)
  await button('Properties').click()
  await button('Edit properties').click()
  await dialog.locator('[name=name]').fill('Trail Signal Lantern')
  assert.equal(await dialog.locator('[name=description]').inputValue(), design)
  await dialog.locator('[name=assetPivotY]').fill('28')
  const saved = waitRequest('asset.update')
  await button('Save', dialog).click()
  assert.ok((await (await saved).json()).ok)
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('[data-do="project"]').click()
  const source = await download(() => button('Save editable project').click())
  await writeFile(join(output, 'trail-signal-lantern.spriteforge'), source)

  await button('Export asset').click()
  await dialog.getByLabel('Format').selectOption('reusable')
  const browserZip = await download(() => button('Download', dialog).click())
  const data = unzipSync(browserZip)
  const bytes = Buffer.from(data['asset.png'])
  const contract = JSON.parse(Buffer.from(data['asset.json']))
  assert.deepEqual(Object.keys(data).sort(), ['asset.json', 'asset.png'])
  assert.deepEqual([contract.width, contract.height, contract.pivot], [32,32,[16,28]])
  assert.equal(contract.sha256.png, digest(bytes))
  assert.equal(contract.sha256.rgba, digest(decode(bytes).data))
  assert.equal(contract.source, 'Procedural')
  assert.equal(contract.description, design)
  assert.equal(contract.seed, 193)
  assert.equal(contract.rendererRevision, 2)
  assert.equal(contract.generatorPixelsChanged, true)
  assert.deepEqual(get(decode(bytes), ...target), [255,244,216,255])
  assert.deepEqual(contract.pixelGrid, { step: 1, span: [32,32], origin: [0,0], aligned: true })
  assert.equal(contract.palette.outsidePalettePixels, 0)
  assert.ok(contract.alpha.transparent > 0 && contract.alpha.opaque > 0)
  assert.equal(contract.alpha.partial, 0)
  assert.ok(Math.min(...Object.values(contract.margin)) >= 1)
  await writeFile(join(output, 'asset.json'), data['asset.json'])
  await writeFile(join(output, 'asset.png'), bytes)

  const qa = (await call('quality.validate_asset', { assetId })).validation
  assert.deepEqual(qa.errors, [])
  assert.equal(qa.visual, 'Human Review Required')
  const repeat = await call('generator.preview', recipe)
  assert.deepEqual(Buffer.from(repeat.data, 'base64'), original)
  const different = await call('generator.preview', { ...recipe, seed: recipe.seed + 1 })
  assert.ok(different.validation.bounds.w && different.validation.bounds.h)
  assert.notEqual(different.validation.sha256, preview.validation.sha256)
  assert.deepEqual(render(contract.recipe, contract.renderProfile).png, original)

  const cli = (name, options) => {
    const p = spawnSync(process.execPath, ['cli.js', name, JSON.stringify({ projectId, ...options })], { env, encoding: 'utf8', timeout: 20000 })
    assert.equal(p.status, 0, p.stderr + p.stdout)
    return JSON.parse(p.stdout).result
  }
  const compareZip = (result) => {
    const actual = unzipSync(Buffer.from(result.data, 'base64'))
    assert.deepEqual(Buffer.from(actual['asset.png']), bytes)
    assert.deepEqual(JSON.parse(Buffer.from(actual['asset.json'])), contract)
  }
  assert.deepEqual(Buffer.from(cli('generator.preview', recipe).data, 'base64'), original)
  compareZip(cli('export.reusable_asset', { assetId }))
  compareZip(await call('export.reusable_asset', { assetId }))
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'], env }))
  const mcp = async (tool, args) => {
    const r = await client.callTool({ name: 'system.invoke', arguments: { projectId, tool, args } })
    assert.ok(!r.isError && r.structuredContent?.ok, JSON.stringify(r.structuredContent))
    return r
  }
  const mcpPreview = await mcp('generator.preview', recipe)
  assert.equal(mcpPreview.content.find(c => c.type==='image')?.data, preview.data)
  const mcpExport = await mcp('export.reusable_asset', { assetId })
  compareZip(mcpExport.structuredContent.result)
  const reopened = await call('project.import_file', { data: source.toString('base64') })
  const savedProject = await call('workspace.inspect', { projectId: reopened.id })
  assert.equal(savedProject.assets.length, 1)
  compareZip(await call('export.reusable_asset', { assetId, projectId: reopened.id }))
  assert.deepEqual(errors, [])
  await writeFile(join(output, 'verify.json'), JSON.stringify({
    interfaces: ['Studio UI','CLI','SDK','MCP stdio'], source: contract.source, recipe,
    originalRgba: preview.validation.sha256, differentSeedRgba: different.validation.sha256,
    exportedRgba: contract.sha256.rgba, manualEdit: target, qa, bounds: contract.bounds, pivot: contract.pivot,
  }, null, 2))
  console.log('PASS: preview/create parity; browser pencil edit and editable reopen; PNG/JSON hashes, bounds, pivot, alpha, grid, palette; same bytes through CLI, SDK and MCP.')
} finally {
  await client.close()
  await browser.close()
  await server?.stop()
  app.close()
  await rm(tmp, { recursive: true, force: true, maxRetries: 5 })
}
