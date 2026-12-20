import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  const call = async (tool, args) => {
    const res = await fetch(server.url + '/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, args }) })
    const result = await res.json()
    assert.ok(result.ok, result.error?.message)
    return result
  }
  const { result: { assetId } } = await call('generator.create_character', {
    motion: 'modular-study', facing: 'all', archetype: 'orc', scale: 1,
  })
  const { result: { asset } } = await call('asset.inspect', { assetId })
  const before = (await call('workspace.inspect', {})).version
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  await page.goto(server.url + '?asset=' + encodeURIComponent(asset.directionSet.members.right))
  await button('Animation').click()
  await button('Timeline tools').click()
  await page.getByText('Animation quality audit', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Animation clip').selectOption('walk')
  const run = async () => {
    const pending = page.waitForResponse((res) => res.url().endsWith('/api/call') &&
      res.request().postDataJSON()?.tool === 'quality.audit_animation')
    await button('Check', dialog).click()
    const response = await pending
    const result = await response.json()
    assert.ok(result.ok, result.error?.message)
    return { result: result.result, args: response.request().postDataJSON().args }
  }
  const unchecked = await run()
  assert.equal(unchecked.args.contacts, undefined)
  await dialog.getByText('Planted-foot drift not checked.', { exact: true }).waitFor()
  await dialog.getByLabel('Measure planted-foot drift').check()
  await dialog.getByLabel('Planted bone').selectOption('near-foot')
  await dialog.getByLabel('Last planted position').fill('5')
  await dialog.getByLabel('Drift axis').selectOption('x')
  const sliding = await run()
  assert.equal(sliding.args.linkedSet, true)
  assert.deepEqual(sliding.args.contacts, [{
    tag: 'walk', boneId: 'near-foot', start: 0, end: 4, velocity: [0, 0], axis: 'x',
  }])
  assert.equal(sliding.result.validation.contacts.length, 1)
  assert.equal(sliding.result.validation.contacts[0].direction, 'right')
  assert.ok(sliding.result.validation.contacts[0].drift > 3.99)
  await dialog.getByText(/Planted-foot drift: 4 px \/ 0\.5 px/).waitFor()
  await dialog.getByLabel('World speed X · px/s').fill(String(8 / .76))
  await dialog.getByText(/Planted-foot drift: 4 px/).waitFor({ state: 'hidden' })
  const planted = await run()
  assert.ok(planted.result.validation.contacts[0].drift < 1e-6)
  await dialog.getByText(/Planted-foot drift: 0 px \/ 0\.5 px/).waitFor()
  assert.equal((await call('workspace.inspect', {})).version, before)
  assert.deepEqual(errors, [])
  console.log('PASS Chromium: explicit not measured, 4 px drift at zero speed, near-zero at authored speed, selected view only, no writes.')
} finally {
  await browser?.close()
  await server.stop()
}
