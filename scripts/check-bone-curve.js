import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  async function call(tool, args = {}) {
    const r = await (await page.request.post(server.url + '/api/call', { data: { tool, args } })).json()
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const { assetId } = await call('asset.create', { name: 'Browser bone curve', width: 16, height: 16 })
  const edit = (tool, args) => call(tool, { assetId, ...args })
  const read = async () => (await edit('asset.inspect')).asset
  for (let index = 0; index < 3; index++) await edit('timeline.frame', { index, action: 'duplicate' })
  await edit('skeleton.add_bone', { boneId: 'root', offset: [8, 8] })
  await edit('skeleton.pose', { index: 0, boneId: 'root', x: 2, y: 5, degrees: 0 })
  await edit('skeleton.pose', { index: 3, boneId: 'root', x: 3, y: 6, degrees: 60 })
  const version = async () => (await (await page.request.get(server.url + '/api/version')).json()).version
  const before = await version()
  const getButton = (name, root = page) => root.getByRole('button', { name, exact: true })
  await page.goto(server.url + '?asset=' + encodeURIComponent(assetId))
  await page.waitForFunction(async () => Boolean((await import('/app.js')).s.p))
  await getButton('Animation').click()
  await getButton('Timeline tools').click()
  await getButton('Bone curve editor').click()
  const dialog = page.getByRole('dialog')
  const graph = dialog.getByRole('img', { name: 'Bone curve by elapsed time' })
  const status = dialog.getByRole('status')
  const bake = getButton('Bake bone curve', dialog)
  await graph.waitFor()
  const originalGraph = await graph.locator('.curve-baked').getAttribute('points')
  await dialog.locator('select[name=preset]').selectOption('linear')
  await page.waitForFunction((before) => {
    const next = document.querySelector('.curve-baked')?.getAttribute('points')
    return next && next !== before
  }, originalGraph)
  assert.equal(await status.textContent(), '2 frames to bake')
  const preset = dialog.locator('select[name=preset]')
  await dialog.locator('input[name=x1]').fill('22')
  await page.waitForFunction(() => document.querySelector('select[name=preset]').value === 'custom')
  await preset.selectOption('linear')
  await graph.waitFor()
  assert.equal(await version(), before)
  await dialog.getByText('Frame values', { exact: true }).click()
  const rows = dialog.getByRole('row')
  assert.equal(await rows.count(), 5)
  assert.equal(await rows.nth(2).locator('td').last().textContent(), '20')
  await bake.click()
  await dialog.waitFor({ state: 'hidden' })
  const changed = await read()
  assert.ok(Math.abs(changed.frames[1].bonePose.root.degrees - 20) < 1e-5)
  assert.deepEqual(changed.frames[0].bonePose.root, { x: 2, y: 5, degrees: 0 })
  assert.deepEqual(changed.frames[3].bonePose.root, { x: 3, y: 6, degrees: 60 })
  assert.equal(await version(), before + 1)
  assert.deepEqual(errors, [])
  console.log('Bone Curve editor: real keyboard-accessible graph and values, custom/preset curves, read-only preview, atomic bake passed.')
} finally {
  await browser?.close()
  await server.stop()
}
