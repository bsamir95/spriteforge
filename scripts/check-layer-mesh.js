import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
const browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const run = async (tool, args) => {
    const res = await page.request.post(server.url + '/api/call', {
      data: { tool, args }, headers: { 'X-Studio': 'editor' },
    })
    const r = await res.json()
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  const { assetId, asset } = await run('asset.create', { name: 'Mesh browser pilot', width: 24, height: 20 })
  const layerId = asset.layers[0].id
  await run('skeleton.add_bone', { assetId, boneId: 'upper', offset: [5, 5] })
  await run('skeleton.add_bone', { assetId, boneId: 'lower', parentId: 'upper', offset: [5, 3] })
  await run('skeleton.bind_layer', { assetId, layerId, boneId: 'upper', pivot: [5, 5] })
  await run('draw.set_pixel', { assetId, layerId, x: 20, y: 5, color: '#0000ff' })
  await run('skeleton.pose', { assetId, index: 0, boneId: 'lower', y: 5 })
  await page.goto(server.url)
  await page.locator('.asset[data-id="' + assetId + '"]').click()
  await page.locator('[data-layer="' + layerId + '"]').first().click()
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  await button('Animation').click()
  const open = async () => {
    await button('Timeline tools').click()
    await page.locator('#popover [data-do=layerMesh]').click()
  }
  await open()
  const dialog = page.getByRole('dialog', { name: 'Layer mesh' })
  await dialog.getByLabel('Secondary bone').selectOption('lower')
  await button('Left to right', dialog).click()
  const version = async () => (await (await page.request.get(server.url + '/api/version')).json()).version
  const before = await version()
  await button('Preview this frame', dialog).click()
  const image = dialog.getByRole('img', { name: 'Proposed mesh' })
  await image.waitFor()
  const rigid = dialog.getByRole('img', { name: 'Rigid comparison' })
  assert.notEqual(await image.getAttribute('src'), await rigid.getAttribute('src'))
  assert.equal(await version(), before)
  await button('Save mesh', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(await version() > before)
  await open()
  assert.equal(await dialog.getByLabel('Weight row 2, column 3').inputValue(), '1')
  await button('Return to rigid binding', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await open()
  assert.equal(await button('Return to rigid binding', dialog).count(), 0)
  assert.deepEqual(errors, [])
  console.log('Layer mesh browser preview, save, reopen and rigid reset passed.')
} finally { await browser.close(); await server.stop() }
