import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { render } from '../sdk.js'
import { testServer } from './test-server.js'

const output = 'output/style-pilot/browser-proof'
const server = await testServer()
const hash = b => createHash('sha256').update(b).digest('hex')
const b64 = data => Buffer.from(data, 'base64')
const report = { comparisons: [], blockedRequests: [] }
let browser
try {
  await mkdir(output, { recursive: true })
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' })
  page.setDefaultTimeout(25000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url.startsWith(server.url + '/') || /^(data|blob):/.test(url)) return route.continue()
    report.blockedRequests.push(url)
    return route.abort()
  })
  const api = async (tool, args) => {
    const body = await (await page.request.post(server.url + '/api/call', { data: { tool, args } })).json()
    assert.ok(body.ok, JSON.stringify(body.error))
    return body
  }
  const { id: projectId } = (await api('project.create', { name: 'Six styles local browser proof' })).result
  const workspace = () => api('workspace.inspect', { projectId })
  const before = await workspace()
  assert.deepEqual(before.result.assets, [])
  await page.goto(server.url + '/?project=' + projectId)
  const dialog = page.getByRole('dialog')
  const button = name => dialog.getByRole('button', { name, exact: true })
  const request = (tool, matcher) => page.waitForResponse(r => {
    if (!r.url().endsWith('/api/call') || r.request().method() !== 'POST') return false
    const p = r.request().postDataJSON()
    return p.tool === tool && matcher(p.args)
  })
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  for (const kind of ['cottage', 'oak', 'potion']) {
    await dialog.locator('.subjects [data-kind="' + kind + '"]').click()
    await dialog.locator('[name=width]').fill('128')
    await dialog.locator('[name=height]').fill('128')
    await dialog.locator('[name=seed]').fill('221')
    const compared = request('generator.compare', a => a.items?.length === 6 &&
      a.items.every(i => i.kind === kind && i.width === 128 && i.height === 128 && i.seed === 221))
    await button('Compare').click()
    const response = await compared
    const args = response.request().postDataJSON().args
    const { result, ok, error } = await response.json()
    assert.ok(ok, JSON.stringify(error))
    await button('Create all 6').waitFor()
    await dialog.locator('#createArt:enabled').waitFor()
    assert.equal(await dialog.locator('#compareSet button:visible').count(), 6)
    assert.equal(new Set(result.items.map(i => i.recipe.style)).size, 6)
    for (const i of args.items) {
      for (const [key, value] of Object.entries({ seed:221,width:128,height:128,season:'summer',mood:'day',light:'left',shadow:true,detail:1,resolution:80 }))
        assert.equal(i[key], value, kind + ' ' + i.style + ' ' + key)
    }
    const entries = result.items.map((item, i) => {
      const sdk = render(args.items[i], before.result.style)
      assert.deepEqual(item.recipe, sdk.recipe)
      return { ...item, pngSha256: hash(sdk.png), recipeSha256: hash(JSON.stringify(item.recipe)) }
    })
    assert.equal(new Set(entries.map(i => i.pngSha256)).size, 6)
    report.comparisons.push({ kind, args: args.items, items: entries, contactSheetSha256: hash(b64(result.data)) })
    await page.screenshot({ path: output + '/' + kind + '-compare.png' })
    assert.equal((await workspace()).version, before.version)
    if (kind !== 'potion') await button('Compare').click()
  }

  const picked = request('generator.preview', a => a.kind === 'potion' && a.style === 'pixel' && a.width === 128)
  await dialog.locator('#compareSet [data-style=pixel]').click()
  const chosen = await picked
  const chosenArgs = chosen.request().postDataJSON().args
  const preview = (await chosen.json()).result
  await dialog.locator('#createArt:enabled').waitFor()
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.locator('#savePng').click()])
  const png = await readFile(await file.path())
  assert.deepEqual(png, b64(preview.data))
  assert.deepEqual(png, render(chosenArgs, before.result.style).png)
  assert.equal((await workspace()).version, before.version)
  const created = request('generator.create', a => a.kind === 'potion' && a.style === 'pixel')
  await button('Generate').click()
  const returned = await (await created).json()
  assert.ok(returned.ok, JSON.stringify(returned.error))
  await dialog.waitFor({ state: 'hidden' })
  const after = await workspace()
  assert.equal(after.version, before.version + 1)
  assert.equal(after.result.assets.length, 1)
  assert.equal(after.result.assets[0].id, returned.result.assetId)
  assert.ok(after.result.assets[0].layers.length > 1)
  report.saved = { assetId: returned.result.assetId, layers: after.result.assets[0].layers.length, pngSha256: hash(png) }
  await page.locator('#insTabs').getByRole('button', { name: 'Properties', exact: true }).click()
  await page.locator('[data-asset-origin]').getByText(/Generated locally from a SpriteForge recipe/).waitFor()
  await page.screenshot({ path:output + '/procedural-asset-origin.png' })
  await page.goto(server.url + '/?project=woodland&asset=cottage')
  await page.locator('#insTabs').getByRole('button', { name: 'Properties', exact: true }).click()
  await page.locator('[data-asset-origin]').getByText(/Imported demo sample \(AI-generated original\)/).waitFor()
  assert.equal(await page.getByText('This bundled illustration is not a local generator result.', { exact:true }).count(),1)
  await page.screenshot({ path:output + '/ai-demo-asset-origin.png' })
  report.originLabels = { procedural:true, aiDemo:true }
  if (process.env.SPRITEFORGE_STYLE_BASELINE) {
    const baseline = JSON.parse(await readFile(process.env.SPRITEFORGE_STYLE_BASELINE, 'utf8'))
    for (const {kind,items} of report.comparisons) for (const item of items) {
      const base = baseline.results.find(row => row.kind === kind && row.style === item.recipe.style)
      assert.ok(base, 'Missing local baseline entry')
      assert.deepEqual(base.recipe,item.recipe)
      assert.equal(base.rgba128,item.validation.sha256)
    }
    report.crossInterfaceParity = true
  }
  assert.deepEqual(errors, [])
  await writeFile(output + '/chosen-potion.png', png)
  await writeFile(output + '/results.json', JSON.stringify(report, null, 2) + '\n')
  console.log('Style compare Chromium: 18 local previews, no writes before Generate, one layered asset, exact PNG parity.')
} finally {
  await browser?.close()
  await server.stop()
}
