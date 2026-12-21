import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { decode, get, region } from '../core/raster.js'
import { testServer } from './test-server.js'

const output = resolve('output')
mkdirSync(output, { recursive: true })
const dir = mkdtempSync(join(output, 'hybrid-pilot-'))
const database = join(dir, 'studio.sqlite')
const server = await testServer(database)
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_CHROMIUM || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const modal = page.getByRole('dialog')
  const menu = async (label) => {
    await button('Timeline tools').click()
    await button(label).click()
  }
  const call = async (tool, args = {}) => {
    const r = await (await page.request.post(server.url + '/api/call', { data: { tool, args } })).json()
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const version = async () => (await (await page.request.get(server.url + '/api/version')).json()).version
  const fromData = (data) => decode(Buffer.from(data, 'base64'))
  await page.goto(server.url)
  await button('New asset').click()
  await page.getByText('Build your character', { exact: true }).click()
  await button('Start from a built-in template', modal).click()
  await modal.getByLabel('Facing').selectOption('right')
  await modal.getByLabel('Character archetype').selectOption('farmer')
  await button('Generate', modal).click()
  await modal.waitFor({ state: 'hidden' })
  const assetId = await page.evaluate(async () => (await import('/app.js')).s.id)
  const inspect = async (projectId) => (await call('asset.inspect', { assetId, projectId })).asset
  const initial = await inspect()
  console.log('Browser created Farmer')
  assert.equal(initial.generator.archetype, 'farmer')
  const walk = initial.frames.flatMap(({ tag }, i) => tag === 'walk' ? [i] : [])
  assert.equal(walk.length, 8)
  const start = walk[0], end = walk.at(-1), target = walk[3]
  const layerId = initial.layers.find(({ name }) => name === 'Tunic').id
  const render = async (index, layer, projectId) => fromData((await call('render.preview',
    { assetId, frame: index, layerId: layer, projectId })).data)
  const frame = async index => {
    const card = button('Frame ' + (index + 1))
    await card.click({ force: true })
    await page.waitForFunction(i => import('/app.js').then(app => app.s.frame === i), index)
  }
  await page.getByLabel('Animation clip').selectOption('walk')
  await frame(target)
  await page.locator('[data-layer="' + layerId + '"]').click()
  const base = await render(target), tunic = await render(target, layerId)
  const choices = []
  for (let y = 1; y < base.h - 1; y++) for (let x = 1; x < base.w - 1; x++) {
    const rgba = get(tunic, x, y)
    if (rgba[3] === 255 && [[0,0],[-1,0],[1,0],[0,-1],[0,1]].every(([u,v]) =>
      get(tunic, x+u, y+v)[3] === 255 && String(get(tunic, x+u, y+v)) === String(get(base, x+u, y+v)))) choices.push([x,y])
  }
  assert.ok(choices.length)
  const [x,y] = choices[Math.floor(choices.length / 2)]
  await button('#f7c453').click()
  const canvas = page.locator('#canvas')
  await page.waitForFunction(() => {
    const { ready, url } = document.querySelector('#canvas').dataset
    return ready && ready === url
  })
  const box = await canvas.boundingBox()
  const paintedRequest = page.waitForResponse(r => r.url().endsWith('/api/call') &&
    r.request().postDataJSON()?.tool === 'draw.stroke')
  await page.mouse.click(box.x + box.width * (x+.5)/base.w, box.y + box.height * (y+.5)/base.h)
  assert.ok((await (await paintedRequest).json()).ok)
  await page.waitForFunction((id) => {
    const current = document.querySelector('.layer.chosen')
    return current?.dataset.layer === id && document.querySelector('#canvas').dataset.ready === document.querySelector('#canvas').dataset.url
  }, layerId)
  const painted = await render(target)
  console.log('Browser brush stroke recorded')
  assert.notDeepEqual(painted.data, base.data, 'Brush pixel must appear in normal playback')
  assert.ok((await inspect()).frames[target].overrides[layerId].cel)
  await frame(end)
  await menu('Edit bone pose')
  await modal.locator('select[name=boneId]').selectOption('torso')
  await modal.locator('[name=degrees]').fill('11')
  await button('Save', modal).click()
  await modal.waitFor({ state: 'hidden' })
  await menu('Bone curve editor')
  await modal.locator('select[name=boneId]').selectOption('torso')
  await modal.getByLabel('First frame').fill(String(start + 1))
  await modal.getByLabel('Last frame').fill(String(end + 1))
  await modal.getByLabel('Curve preset').selectOption('linear')
  await modal.getByLabel('Replace existing keys between endpoints').check()
  await button('Bake bone curve', modal).click()
  await modal.waitFor({ state: 'hidden' })

  const advanced = await inspect()
  console.log('Bone curve re-baked')
  assert.ok(advanced.frames[target].bonePose.torso.degrees > 6)
  assert.equal(advanced.frames[target].overrides[layerId].cel, true)
  assert.deepEqual(advanced.frames.filter((_, i) => !walk.includes(i)), initial.frames.filter((_, i) => !walk.includes(i)))
  await page.goto(server.url + '?asset=' + encodeURIComponent(assetId))
  await button('Animation').click()
  await page.getByLabel('Animation clip').selectOption('walk')
  await frame(target)
  await page.locator('[data-layer="' + layerId + '"]').click()
  const ver = await version()
  await menu('Compare frame pixels')
  const comparison = modal.getByRole('img', { name: 'Painted frame on the left, base pixels on the right' })
  await comparison.waitFor()
  await comparison.evaluate(img => img.decode())
  assert.equal(await version(), ver)
  const comparisonSrc = (await comparison.getAttribute('src')).split(',')[1]
  const image = fromData(comparisonSrc)
  const edited = region(image, 0, 0, base.w, base.h)
  const unpainted = region(image, base.w, 0, base.w, base.h)
  assert.notDeepEqual(edited.data, unpainted.data)
  assert.notDeepEqual(edited.data, painted.data)
  assert.deepEqual(edited, await render(target))
  writeFileSync(join(dir, 'comparison.png'), Buffer.from(comparisonSrc, 'base64'))
  await modal.screenshot({ path: join(dir, 'spriteforge-comparison.png') })
  await page.keyboard.press('Escape')

  console.log('Read-only browser comparison reached')
  const mcp = new Client({ name: 'hybrid-pilot', version: '1' })
  try {
    await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'],
      env: { ...process.env, SPRITEFORGE_DB: database } }))
    const response = await mcp.callTool({ name: 'system.invoke', arguments: {
      tool: 'timeline.preview_cel', args: { assetId, layerId, index: target },
    } })
    assert.ok(!response.isError, JSON.stringify(response.structuredContent?.error))
    const attachment = response.content.find(item => item.type === 'image')
    assert.ok(attachment, 'Compact MCP must attach the actual comparison')
    assert.deepEqual(fromData(attachment.data), image)
    assert.equal(await version(), ver)
  } finally {
    await mcp.close()
  }

  const file = await call('project.export_file')
  const restored = await call('project.import_file', { data: file.data })
  assert.deepEqual((await inspect(restored.id)).frames[target], advanced.frames[target])
  assert.deepEqual(await render(target, undefined, restored.id), edited)
  const proof = { frames: await Promise.all(walk.map(async index => ({
    rgba: (await render(index)).data.toString('hex'),
    ms: advanced.frames[index].duration,
    event: advanced.frames[index].event ?? null,
  }))) }

  // Download with the application’s Export Center, not a handwritten atlas.
  await page.locator('[data-do="export"]').first().click()
  await modal.getByLabel('Format').selectOption('godot')
  const downloadable = page.waitForEvent('download')
  await button('Download', modal).click()
  const download = await downloadable
  await download.saveAs(join(dir, 'spriteforge-godot.zip'))
  await modal.waitFor({ state: 'hidden' })

  const pack = join(dir, 'pack')
  mkdirSync(pack)
  for (const [name, bytes] of Object.entries(unzipSync(readFileSync(join(dir, 'spriteforge-godot.zip'))))) {
    assert.match(name, /^[\w.-]+$/)
    writeFileSync(join(pack, name), bytes)
  }
  writeFileSync(join(dir, 'proof.json'), JSON.stringify(proof))
  writeFileSync(join(dir, 'project.godot'), 'config_version=5\n[application]\nconfig/name="Hybrid farmer pilot"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
  copyFileSync(new URL('./fixtures/verify-hybrid-pilot.gd', import.meta.url), join(dir, 'verify.gd'))
  function runGodot(args) {
    const job = spawnSync(process.env.GODOT || 'godot', ['--headless', '--path', dir, ...args],
      { encoding: 'utf8', timeout: 90000, env: { ...process.env, XDG_CACHE_HOME: dir, XDG_DATA_HOME: dir, XDG_CONFIG_HOME: dir } })
    if (job.error) throw job.error
    assert.equal(job.status, 0, job.stdout + job.stderr)
    return job.stdout
  }
  runGodot(['--import'])
  const result = runGodot(['--fixed-fps', '60', '--quit-after', '600', '--script', 'res://verify.gd'])
  assert.match(result, /HYBRID_PILOT_OK: 8 rendered frames/)

  await menu('Restore base pixels')
  await page.waitForFunction(({ index, id }) => import('/app.js')
    .then(app => !app.asset().frames[index].overrides[id]?.cel), { index: target, id: layerId })
  assert.deepEqual(await render(target), unpainted)
  assert.deepEqual((await inspect()).frames[target].bonePose, advanced.frames[target].bonePose)
  const { data } = await call('project.export_file', { projectId: restored.id })
  writeFileSync(join(dir, 'hybrid-farmer.spriteforge'), Buffer.from(data, 'base64'))
  assert.deepEqual(errors, [])
  console.log('Browser: paint → re-bake → reopen → compare → export → pixel-only reset. ' + result.trim())
} finally {
  await browser?.close()
  await server.stop()
  console.log(dir)
}
