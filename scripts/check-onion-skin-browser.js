import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { decode, get } from '../core/raster.js'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  const call = async (tool, args = {}) => {
    const r = await fetch(server.url + '/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, args }) }).then((response) => response.json())
    assert.ok(r.ok, r.error?.message)
    return r
  }
  const { result: { assetId, asset } } = await call('asset.create', { name: 'Onion playback fixture', width: 16, height: 16 })
  const layerId = asset.layers[0].id
  for (let index = 0; index < 3; index++) await call('timeline.frame', { assetId, index, action: 'insert' })
  for (const [frame, [x, y]] of [[8, 8], [12, 12], [4, 4], [1, 14]].entries()) {
    await call('timeline.frame', { assetId, index: frame, action: 'update', tag: frame === 3 ? 'Other' : 'Study' })
    await call('timeline.cel', { assetId, layerId, index: frame, op: 'clear' })
    await call('draw.set_pixel', { assetId, layerId, frame, x, y, color: '#46e62a' })
  }
  await call('timeline.clip', { assetId, tag: 'Study', direction: 'right', loop: true, order: [2, 0, 1, 0] })
  const framePng = async () => (await call('render.preview', { assetId, frame: 0 })).result.data
  const initialPng = await framePng()
  const start = (await call('workspace.inspect')).version
  browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(14000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const ghosts = async () => page.locator('#onion .onion-ghost').evaluateAll((elements) => elements.map(
    (el) => [el.dataset.frame, el.classList[1], Number(el.style.opacity)]))
  const ready = () => page.waitForFunction(() => {
    const cv = document.querySelector('#canvas')
    return cv?.dataset.url && cv.dataset.url === cv.dataset.ready
  })
  await page.goto(server.url + '?asset=' + encodeURIComponent(assetId))
  await button('Animation').click()
  await page.getByLabel('Animation clip').selectOption('Study')
  await button('Onion skin').click()
  assert.deepEqual(await ghosts(), [['0', 'onion-next', .35]])
  await button('Next frame').click()
  await ready()
  assert.deepEqual(await ghosts(), [['2', 'onion-previous', .35], ['1', 'onion-next', .35]])
  await button('Onion skin settings').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Ghost opacity %').fill('80')
  await dialog.getByLabel('Previous ghosts (red)').fill('2')
  await dialog.getByLabel('Next ghosts (blue)').fill('3')
  await button('Apply', dialog).click()
  assert.deepEqual(await ghosts(), [['2', 'onion-previous', .8], ['1', 'onion-next', .8]])

  // Verify the tints are actually composited by Chromium and were not drawn into the active drawing canvas.
  const board = page.locator('#board')
  if (!(await board.evaluate(el => el.classList.contains('solid')))) await button('Toggle checkerboard').click()
  const capture = decode(await board.screenshot())
  const pixel = (x, y) => get(capture, Math.floor((x + .5) * capture.w / 16), Math.floor((y + .5) * capture.h / 16))
  assert.ok(pixel(4, 4)[0] > pixel(4, 4)[2], 'previous silhouette is red')
  assert.ok(pixel(12, 12)[2] > pixel(12, 12)[0], 'next silhouette is blue')
  const canvas = await page.locator('#canvas').evaluate((cv) => [...cv.getContext('2d').getImageData(4, 4, 1, 1).data])
  assert.equal(canvas[3], 0)
  await button('Next frame').click()
  await button('Next frame').click()
  assert.deepEqual(await ghosts(), [['1', 'onion-previous', .8]])
  assert.equal((await call('workspace.inspect')).version, start)
  assert.equal(await framePng(), initialPng)

  // Slow the incoming active image, then click the board. A stale canvas must not accept that click.
  let announce, release
  const seen = new Promise(resolve => { announce = resolve })
  const wait = new Promise(resolve => { release = resolve })
  await page.route('**/api/preview?**', async (route) => {
    const url = new URL(route.request().url())
    if (url.searchParams.get('assetId') === assetId && url.searchParams.get('frame') === '2') {
      announce()
      await wait
    }
    await route.continue()
  })
  await ready()
  const b = await board.boundingBox()
  await page.mouse.move(b.x + b.width * .56, b.y + b.height * .69)
  await page.mouse.down()
  // Drive the control without stealing the real pointer from the in-progress gesture.
  await button('Next frame').evaluate(el => el.click())
  await seen
  try {
    await page.mouse.up()
    await page.mouse.click(b.x + b.width * .56, b.y + b.height * .69)
    assert.equal((await call('workspace.inspect')).version, start)
  } finally { release() }
  await ready()
  await button('Play / pause').click()
  assert.deepEqual(await ghosts(), [])
  await button('Play / pause').click()
  assert.deepEqual(errors, [])
  assert.equal((await call('workspace.inspect')).version, start)
  console.log('PASS Chromium: playback order and repeat boundaries, independent ghost settings, actual red/blue compositing, no paint while stale and no document/export change.')
} finally {
  await browser?.close()
  await server.stop()
}
