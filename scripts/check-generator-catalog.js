import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.SPRITEFORGE_CHROMIUM || undefined,
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.url)
  const generate = page.locator('#createArt:enabled')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await generate.waitFor()
  const catalog = page.locator('#generatorCatalog')
  await catalog.locator('summary').click()
  for (const source of ['Built-in procedural', 'Template-based', 'AI-assisted', 'Imported / sample artwork', 'Experimental'])
    await catalog.getByRole('heading', { name: source, exact: true }).waitFor()
  assert.match(await catalog.textContent(), /No entries currently designated/)
  assert.match(await catalog.textContent(), /width 16–1024/)
  await catalog.locator('summary').click()
  await page.getByRole('button', { name: 'Cartoon', exact: true }).click()
  await generate.waitFor()
  const art = page.locator('#art')
  assert.match(await art.getAttribute('src'), /^data:image\/svg\+xml/)
  const mutate = await page.request.post(server.url + '/api/call', {
    headers: { 'X-Studio': 'editor' },
    data: { tool: 'style.update', args: { patch: { locked: true } } },
  })
  const updated = await mutate.json()
  assert.equal(updated.ok, true)
  const create = () => page.waitForResponse((r) =>
    r.url().endsWith('/api/call') && r.request().postDataJSON().tool === 'generator.create')
  const stale = create()
  await generate.click()
  const failed = await stale
  assert.equal((await failed.json()).error.code, 'CONFLICT')
  assert.ok(failed.request().postDataJSON().args.expectedVersion < updated.version)
  await generate.waitFor()
  assert.match(await art.getAttribute('src'), /^data:image\/png/)
  const next = create()
  await generate.click()
  const final = await next
  assert.equal(final.request().postDataJSON().args.expectedVersion, updated.version)
  assert.equal((await final.json()).ok, true)
  assert.deepEqual(errors, [])
  console.log('Generator Lab source groups, limits, and conflict re-preview: PASS')
} finally {
  await browser?.close()
  await server.stop()
}
