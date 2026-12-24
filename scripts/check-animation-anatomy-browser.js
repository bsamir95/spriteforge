import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const out = resolve(process.argv[2] ?? 'output/anatomy-browser')
await mkdir(out, { recursive: true })
const revised = ['v4', 'v5'].includes(process.env.SF_ANATOMY_FIXTURE)
const fixture = process.env.SF_ANATOMY_FIXTURE === 'v5' ? 'sample/character-final-visual-pro' : revised ? 'sample/character-motion-foundation-pro' : 'sample/character-animation-original-pro/motion'
const linkedBelow = revised ? 0 : 3, singleBelow = revised ? 0 : 1, contactEnd = revised ? 2 : 3
const source = await readFile(join(fixture,'worker-motion.spriteforge'))
const proof = JSON.parse(await readFile(join(fixture,'proof.json'), 'utf8'))
const server = await testServer()
const call = async (tool, args) => {
  const response = await fetch(server.url + '/api/call', { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close' },
    body: JSON.stringify({ tool, args }) })
  const r = await response.json()
  assert.ok(r.ok, r.error?.message)
  return r
}
let browser
const report = []
try {
  const projectId = (await call('project.import_file', { data: source.toString('base64') })).result.id
  const version = (await call('workspace.inspect', { projectId })).version
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || process.env.SPRITEFORGE_BROWSER_PATH || undefined, args: ['--no-sandbox'] })
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1040 }, hasTouch: width === 390 })
    try {
      page.setDefaultTimeout(20000)
      const errors = []; page.on('pageerror', e => errors.push(e.message))
      if (width === 390) await page.addInitScript(() => localStorage.setItem('spriteforge.preferences', JSON.stringify({ language: 'az' })))
      await page.goto(server.url + '/?project=' + projectId + '&asset=' + proof.group.down)
      await page.waitForFunction(id => import('/app.js').then(a => a.s.id === id && !!a.s.p), proof.group.down)
      const t = (key, args = {}) => page.evaluate(async ([k, a]) => (await import('/i18n.js')).t(k, a), [key, args])
      const b = async (key, root = page) => root.getByRole('button', { name: await t(key), exact: true })
      const dialog = page.getByRole('dialog')
      const field = name => dialog.locator('[name="' + name + '"]')
      await (await b('Animation')).click()
      await (await b('Timeline tools')).click()
      await page.getByText(await t('Animation quality audit'), { exact: true }).click()
      await field('tag').selectOption('walk')
      const run = async () => {
        const pending = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.tool === 'quality.audit_animation')
        await (await b('Check', dialog)).click()
        const res = await pending, r = await res.json()
        assert.ok(r.ok, r.error?.message)
        await dialog.locator('#animationAuditResult img').waitFor()
        await (await b('Check', dialog)).waitFor()
        return { args: res.request().postDataJSON().args, result: r.result }
      }
      assert.equal(await field('measureAnatomy').isChecked(), false)
      await dialog.locator('#anatomyAuditFields').waitFor({ state: 'hidden' })
      const legacy = await run()
      assert.equal(legacy.args.anatomy, undefined)
      assert.equal(legacy.args.contacts, undefined)
      assert.equal(legacy.result.validation.anatomy, undefined)
      await dialog.getByText(await t('Planted-foot drift not checked.'), { exact: true }).waitFor()
      await field('measureFoot').check()
      await field('boneId').selectOption('near-foot')
      await field('stanceEnd').fill(String(contactEnd + 1))
      await field('vy').fill('24')
      const contact = await run()
      assert.equal(contact.args.anatomy, undefined)
      assert.deepEqual(contact.args.contacts, [{ tag: 'walk', boneId: 'near-foot', start: 0, end: contactEnd, velocity: [0, 24], axis: 'xy' }])
      assert.ok(contact.result.validation.contacts[0].drift < 1e-6)
      await field('measureFoot').uncheck()
      await field('measureAnatomy').check()
      await field('anatomyLayer1').selectOption('Far boot')
      assert.equal(await field('anatomyLayer2').locator('option[value="Far boot"]').count(), 0)
      assert.equal(await field('anatomyMin').locator('option[value="2"]').isDisabled(), true)
      await field('anatomyLayer2').selectOption('Near boot')
      await field('anatomyMin').selectOption('2')
      const reviewed = await run()
      assert.equal(reviewed.args.linkedSet, true)
      assert.deepEqual(reviewed.args.anatomy, { parts: [{ name: 'Selected artwork', layerNames: ['Far boot', 'Near boot'], tags: ['walk'], minVisibleLayers: 2 }] })
      assert.equal(reviewed.result.validation.anatomy.parts[0].belowThreshold, linkedBelow)
      assert.equal(reviewed.result.validation.anatomy.parts[0].framesChecked, 32)
      await dialog.getByText(await t('Below minimum: {below}/{checked} positions; not comparable: {unavailable}.',
        { below: linkedBelow, checked: 32, unavailable: 0 }), { exact: true }).waitFor()
      if (!revised) assert.match(await dialog.locator('#anatomyAuditReview').innerText(), new RegExp(await t('fully occluded')))
      await dialog.locator('#anatomyAuditReview').scrollIntoViewIfNeeded()
      await page.screenshot({ path: join(out, 'anatomy-' + width + '.png') })
      assert.equal(await dialog.evaluate(n => n.scrollWidth > n.clientWidth + 1), false)
      await field('linkedSet').uncheck()
      let single = await run()
      assert.equal(single.result.validation.anatomy.parts[0].belowThreshold, singleBelow)
      assert.equal(single.result.validation.anatomy.parts[0].framesChecked, 8)
      await field('anatomyMin').selectOption('1')
      single = await run()
      assert.equal(single.result.validation.anatomy.parts[0].belowThreshold, 0)
      // Turning the option off returns to the unchanged original request shape.
      await field('measureAnatomy').uncheck()
      const restore = await run()
      assert.equal(restore.args.anatomy, undefined)
      assert.equal(restore.result.validation.anatomy, undefined)
      assert.equal((await call('workspace.inspect', { projectId })).version, version)
      assert.deepEqual(errors, [])
      report.push({ width, language: width === 390 ? 'az' : 'en', linked: linkedBelow + '/32', selected: singleBelow + '/8', explicitOverlap: '0/8',
        contactDrift: contact.result.validation.contacts[0].drift, noWrites: true })
    } finally { await page.close() }
  }
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} finally { await browser?.close(); await server.stop() }
