import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const dir = await mkdtemp(join(tmpdir(), 'spriteforge-authored-browser-'))
const fixture = join(dir, 'source-atlas.png')
let server, browser
try {
  execFileSync(process.execPath, ['scripts/fixtures/authored-atlas/make-fixture.js', fixture])
  server = await testServer()
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const d = page.getByRole('dialog')
  const button = name => d.getByRole('button', { name, exact: true })
  const ready = () => d.getByText('Preview ready.', { exact: true }).waitFor()
  const picture = d.locator('#terrain-preview img')
  const role = d.getByLabel('Tile role', { exact: true })
  const slot = id => d.locator('[data-authored-cell="' + id + '"]')
  async function open() {
    await page.getByRole('button', { name: 'Environment', exact: true }).click()
    await button('Tileset Creator').click()
    await ready()
  }
  await page.goto(server.url)
  await open()
  await d.getByText('Import own atlas PNG', { exact: true }).click()
  const input = d.getByLabel('Open atlas PNG', { exact: true })
  await input.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('invalid') })
  await d.getByText('Choose a valid 256 × 224 PNG atlas.', { exact: true }).waitFor()
  await input.setInputFiles(fixture)
  await d.getByText('Surface: Authored atlas · Renderer revision: 4', { exact: true }).waitFor()
  await ready()
  assert.equal(await d.locator('[data-authored-cell]').count(), 56)
  assert.equal(await role.locator('option').count(), 48)
  assert.match(await slot(48).getAttribute('aria-label'), /Background/)
  await d.getByText('Edit map rows (0 or 1)', { exact: true }).click()
  await d.getByLabel('Map rows').fill('011\n111\n111')
  await button('Preview terrain').click()
  await ready()
  const original = await picture.getAttribute('src')
  const originalSlot = Number(await d.getByRole('button', { name: /^Slot \d+: Inner corner NW \(mask 127\)$/ }).getAttribute('data-authored-cell'))
  await slot(49).click()
  await role.selectOption('127')
  await button('Assign selected cell').click()
  await ready()
  const authored = await picture.getAttribute('src')
  assert.notEqual(authored, original)
  const [zip] = await Promise.all([page.waitForEvent('download'), button('Download tileset ZIP').click()])
  const files = unzipSync(await readFile(await zip.path()))
  assert.ok(files['source-atlas.png']?.length)
  const meta = JSON.parse(Buffer.from(files['tileset.json']))
  assert.equal(meta.authored.backgroundTileId, 48)
  assert.equal(meta.authored.assignments.find(a => a.mask === 127).tileId, 49)
  await button('Save editable tileset').click()
  await d.getByText('Editable tileset saved to Asset Library.', { exact: true }).waitFor()
  await button('Close').click()
  await open()
  await button('Use selected tilemap layout').click()
  await d.getByText('Surface: Authored atlas · Renderer revision: 4', { exact: true }).waitFor()
  await ready()
  assert.equal(await picture.getAttribute('src'), authored)
  await slot(originalSlot).click()
  await role.selectOption('127')
  await button('Assign selected cell').click()
  await ready()
  assert.equal(await picture.getAttribute('src'), original)
  assert.deepEqual(errors, [])
  console.log('Authored Atlas Chromium: PNG validation, 47 roles, inner-corner reassign, ZIP, save, linked reopening and reassign passed.')
} finally {
  await browser?.close()
  await server?.stop()
  await unlink(fixture).catch(() => {})
  await rmdir(dir)
}
