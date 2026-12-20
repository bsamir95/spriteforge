import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage()
  const call = async (tool, args) => {
    const { ok, error, result } = await (await page.request.post(server.url + '/api/call', {
      data: { tool, args },
    })).json()
    assert.ok(ok, error?.message)
    return result
  }
  const first = await call('tileset.save', { name: 'First map' })
  const second = await call('tileset.save', { name: 'Second map', grid: ['0000', '0110', '0000'] })
  const stage = await call('scene.stage.save', {
    name: 'Saved on second map', scene: { mapId: second.assetId, spawn: [2,1], props: [], blocked: [] },
  })
  await page.goto(server.url + '/?asset=' + stage.assetId)
  const dialog = page.getByRole('dialog')
  const btn = name => dialog.getByRole('button', { name, exact: true })
  const top = name => page.locator('#top').getByRole('button', { name, exact: true })
  const map = dialog.getByLabel('Scene map', { exact: true })
  const ready = () => dialog.getByText('Scene preview ready.', { exact: true }).waitFor()

  await top('Environment').click()
  await btn('Scene Editor').click()
  await ready()
  assert.equal(await map.inputValue(), first.assetId, 'standard Scene Editor should still start a fresh draft')
  await btn('Close').click()

  await top('Help').click()
  await dialog.locator('[data-guide-path=map]').click()
  const open = page.waitForResponse(r => r.request().postDataJSON()?.tool === 'scene.stage.preview' &&
    r.request().postDataJSON()?.args?.assetId === stage.assetId)
  await btn('Open saved scene').click()
  assert.ok((await (await open).json()).ok)
  await ready()
  assert.equal(await map.inputValue(), second.assetId)
  assert.equal(await dialog.getByLabel('Scene name', { exact: true }).inputValue(), 'Saved on second map')
  assert.match(await dialog.locator('[data-stage-cell="2,1"]').getAttribute('aria-label'), /Player spawn/)
  assert.ok(await btn('Download Godot scene ZIP').isEnabled())
  console.log('Quick Start opens the selected saved scene on its actual map; ordinary Scene Editor still opens a new draft.')
} finally {
  await browser?.close()
  await server.stop()
}
