import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { bitmap, blit, color, decode, get, png, set } from '../core/raster.js'
import { testServer } from './test-server.js'

const output = resolve(process.argv[2] || 'output/editor-qol')
await mkdir(output, { recursive: true })
const server = await testServer()
let browser
const figure = [
  '.......###......', '.......#L#......', '....#####.......', '...#SSSS####....',
  '..#SSLLLLSS#....', '..#SLHHHSSSD#...', '..#SLSGSSSSD#...', '..#SSSSSSSDD#...',
  '...###SDD###....', '....#SSSD#......', '..###SSSD###....', '..#DSSGSSDDD#...',
  '..#DSSSSSDDD#...', '..###SDD####....', '....#SSD#.......', '...##SDD##......',
  '...#SS#DD#......', '...#L##DD##.....', '...########.....',
]
const machine = (reference = false) => {
  const art = bitmap(32, 32)
  const swatches = reference
    ? { '#': '#252b47', S: '#68a89e', L: '#c9e5c5', H: '#f3f6ce', D: '#376779', G: '#e49563' }
    : { '#': '#251e33', S: '#bf7d4b', L: '#f5c380', H: '#ffe0a3', D: '#734f55', G: '#73c3a5' }
  for (const [y, row] of figure.entries()) for (const [x, key] of [...row].entries())
    if (swatches[key]) set(art, x + 7, y + 6, color(swatches[key]))
  if (!reference) {
    set(art, 2, 2, [199, 124, 80, 25])
    set(art, 28, 29, [180, 130, 77, 48])
  }
  return png(art)
}
try {
  const api = async (tool, args = {}) => {
    const r = await fetch(server.url + '/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, args }) }).then(res => res.json())
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r
  }
  const { result: { assetId } } = await api('image.import', {
    name: 'Copper Courier · Author test', png: machine().toString('base64'), category: 'Characters',
  })
  for (let index = 0; index < 4; index++) await api('timeline.frame', { assetId, index, action: 'duplicate' })
  for (let index = 0; index < 5; index++) await api('timeline.frame', {
    assetId, index, action: 'update', tag: 'Idle', duration: [150, 100, 90, 100, 170][index],
    ...(index === 2 ? { event: 'courier_glance' } : {}),
  })
  const workspace = () => api('workspace.inspect')
  const inspect = async (id) => (await api('asset.inspect', { assetId: id })).result.asset
  const render = async (id, frame=0) => Buffer.from((await api('render.preview', { assetId: id, frame })).result.data,'base64')
  browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(16000)
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  const button = (name, root=page) => root.getByRole('button',{name,exact:true})
  const original = await Promise.all(Array.from({length:5},(_,i)=>render(assetId,i)))
  const animation = async (id=assetId) => {
    await page.goto(server.url+'?asset='+encodeURIComponent(id))
    await button('Animation').click()
  }
  const open = async (label) => {
    await button('Timeline tools').click()
    await page.getByText(label,{exact:true}).click()
  }
  const action = async (tool, trigger) => {
    const pending = page.waitForResponse(res => res.url().endsWith('/api/call') &&
      res.request().postDataJSON()?.tool === tool)
    await trigger()
    const json = await (await pending).json()
    assert.ok(json.ok, tool + ': ' + json.error?.message)
    return json
  }

  // Setup / endpoint-specific checks go below. This fixture has true low-alpha fringe
  // samples and a visible authored frame event; neither should be hidden by the test.
  assert.equal(get(decode(original[0]),2,2)[3],25)
  assert.equal((await inspect(assetId)).frames[2].event,'courier_glance')
  await animation()
  const initial = await workspace()

  await button('Reference image').click()
  const floating = page.locator('#floating-reference')
  await floating.getByLabel('Choose local reference image').setInputFiles({
    name: 'Courier alloy swatch.png', mimeType: 'image/png', buffer: machine(true),
  })
  await floating.getByText('Courier alloy swatch.png', { exact: true }).waitFor()
  await floating.getByLabel('Reference zoom').press('End')
  assert.equal(await floating.locator('output').textContent(), '400%')
  const startPosition = await floating.boundingBox()
  await floating.getByRole('button', { name: 'Move reference window using pointer or arrow keys' }).press('ArrowLeft')
  assert.ok((await floating.boundingBox()).x < startPosition.x)
  const pin = floating.getByRole('button', { name: 'Pin reference window' })
  await pin.click()
  assert.equal(await pin.getAttribute('aria-pressed'), 'true')
  assert.equal(await floating.locator('[data-ref=move]').isDisabled(), true)
  await floating.getByLabel('Color sample X').fill('12')
  await floating.getByLabel('Color sample Y').fill('11')
  await floating.getByRole('button', { name: 'Sample foreground color' }).click()
  await floating.getByText('Foreground sampled: #f3f6ce', { exact: true }).waitFor()
  assert.equal(await page.getByLabel('Color hex').inputValue(), '#f3f6ce')
  assert.equal((await workspace()).version, initial.version)
  assert.deepEqual(await render(assetId), original[0])
  await page.screenshot({ path: join(output, 'floating-reference.png'), animations: 'disabled' })
  await floating.getByRole('button', { name: 'Close reference window' }).click()
  await floating.waitFor({ state: 'detached' })

  await open('Batch cleanup')
  const cleanup = page.getByRole('dialog', { name: 'Batch trim and cleanup' })
  await cleanup.getByLabel('Animation clip').selectOption('Idle')
  await cleanup.getByLabel('Alpha cleanup threshold').fill('64')
  await cleanup.getByLabel('Padding (px)').fill('2')
  const reviewed = await action('clip_cleanup.preview', () => button('Preview cleanup', cleanup).click())
  const m = reviewed.result.metadata
  assert.deepEqual(m.beforeSize, [32, 32])
  assert.ok(m.afterSize.every(n => n < 32))
  assert.equal(m.removedPixels, 10)
  assert.equal(m.uniqueFrames, 5)
  assert.equal((await workspace()).version, initial.version)
  const art = cleanup.getByRole('img', { name: 'Before and after cleanup' })
  await art.evaluate(image => image.decode())
  await page.screenshot({ path: join(output, 'batch-cleanup.png'), animations: 'disabled' })
  const { result: { assetId: cleanedId } } = await action('clip_cleanup.create_copy',
    () => button('Create cleaned clip copy', cleanup).click())
  await cleanup.waitFor({ state: 'hidden' })
  assert.notEqual(cleanedId, assetId)
  const clean = await inspect(cleanedId)
  assert.deepEqual([clean.width, clean.height],m.afterSize)
  assert.equal(clean.layers.length, 1)
  assert.equal(clean.frames[2].event,'courier_glance')
  assert.deepEqual(await render(assetId),original[0])

  await animation()
  const originalTimeline = await inspect(assetId)
  const beforeBounce = await workspace()
  await open('Idle bounce')
  const bounce = page.getByRole('dialog', { name: 'Idle bounce' })
  await bounce.locator('[name=pixels]').selectOption('2')
  assert.equal(await button('Apply idle bounce', bounce).isDisabled(), true)
  const draft = await action('timeline.preview_idle_bounce', () => button('Preview idle bounce', bounce).click())
  assert.equal((await workspace()).version, beforeBounce.version)
  const values = draft.result.frames.map(({ lift }) => lift)
  assert.equal(values[0], 0)
  assert.equal(values.at(-1), 0)
  assert.ok(values.includes(2) && values.filter(Boolean).length > 1)
  await bounce.getByRole('img', { name: 'Idle bounce preview' }).evaluate(image => image.decode())
  await page.screenshot({ path: join(output, 'idle-bounce.png'), animations: 'disabled' })
  await action('timeline.idle_bounce', () => button('Apply idle bounce', bounce).click())
  await bounce.waitFor({ state: 'hidden' })
  assert.equal((await workspace()).version, beforeBounce.version + 1)
  const applied = await Promise.all(original.map((_,i) => render(assetId,i)))
  for (const [i, lift] of values.entries()) {
    const exact = blit(bitmap(32,32),decode(original[i]),0,-lift)
    assert.deepEqual(decode(applied[i]),exact)
  }
  const fields = a => a.frames.map(({tag,duration,event}) => ({tag,duration,event}))
  assert.deepEqual(fields(await inspect(assetId)),fields(originalTimeline))
  await action('history.undo', () => button('Undo (Ctrl+Z)').click())
  for (const [i, before] of original.entries()) assert.deepEqual(await render(assetId,i),before)
  assert.equal((await workspace()).result.head,beforeBounce.result.head)

  assert.deepEqual(pageErrors, [])
  console.log('PASS Chromium: Floating Reference, batch cleanup, and Idle Bounce.')
} finally {
  await browser?.close()
  await server.stop()
}
