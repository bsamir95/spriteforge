import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { bitmap, decode, png, region, set } from '../core/raster.js'
import { testServer } from './test-server.js'

export default async function creatorFirstRun(page, url) {
  await page.setViewportSize({ width: 1440, height: 900 })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const clickDownload = async (trigger) => {
    const [file] = await Promise.all([page.waitForEvent('download'), trigger()])
    const chunks = []
    for await (const chunk of await file.createReadStream()) chunks.push(chunk)
    return Buffer.concat(chunks)
  }

  // Fresh browser and database. Everything from Help to download uses browser controls.
  await page.goto(url)
  await button('Help').click()
  await button('Make a playable character From poses to a game-ready sheet', dialog).click()
  await dialog.getByRole('heading', { name: 'Make a playable character' }).waitFor()
  assert.equal(await button('Open export center', dialog).count(), 0, 'starter sample must not qualify as character')
  assert.equal(await button('Open Animation', dialog).count(), 0)
  await dialog.getByText('Create a character first, or select a character from the Asset Library.', { exact: true }).waitFor()
  await button('Open Character Creator', dialog).click()
  await dialog.getByRole('heading', { name: 'Build your character' }).waitFor()
  await dialog.getByLabel('Asset name').fill('First-run character')
  await dialog.locator('[name=directionCount]').selectOption('8')
  const art = bitmap(32, 32)
  for (let y = 15; y <= 23; y++) for (let x = 13; x <= 19; x++) set(art, x, y, [227, 174, 73, 255])
  await dialog.locator('[name=png_down-left]').setInputFiles({
    name: 'front-left.png', mimeType: 'image/png', buffer: png(art),
  })
  await button('Preview eight views', dialog).click()
  await dialog.getByRole('img', { name: 'All eight directions' }).waitFor()
  await button('Create editable set', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await button('Properties').click()
  await button('Down-left').click()
  await button('Help').click()
  await button('Open Animation', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await button('Duplicate frame').click()
  await button('Frame 2').click()
  const canvas = await page.locator('#canvas').boundingBox()
  assert.ok(canvas)
  await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/api/call') &&
      response.request().postData()?.includes('draw.stroke') && response.ok()),
    page.mouse.click(canvas.x + canvas.width * .43, canvas.y + canvas.height * .43),
  ])
  for (const [frame, duration, event] of [[1, 150, ''], [2, 220, 'step']]) {
    await button('Frame ' + frame).click()
    await page.locator('[data-do=time]').click()
    await dialog.locator('[name=duration]').fill(String(duration))
    await dialog.getByLabel('Tag', { exact: true }).fill('Idle')
    await dialog.getByLabel('Event', { exact: true }).fill(event)
    await button('Save', dialog).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  await button('Clip settings').click()
  await dialog.getByLabel('Facing').selectOption('down-left')
  await button('Save', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await button('Clip settings').click()
  assert.equal(await dialog.getByLabel('Facing').inputValue(), 'down-left')
  await page.keyboard.press('Escape')
  await button('Animation preview board').click()
  assert.equal(await dialog.locator('figure').count(), 8)
  await page.keyboard.press('Escape')

  await button('Help').click()
  await button('Open export center', dialog).click()
  await dialog.getByText(/First-run character.*Front-left/).first().waitFor()
  assert.equal(await dialog.getByText(/Forest Cottage/).count(), 0)
  await dialog.getByLabel('Format').selectOption('directions')
  await dialog.getByText('A directional sheet needs the same clip tags in every view.', { exact: false }).waitFor()
  const pack = unzipSync(await clickDownload(() => button('Download', dialog).click()))
  await dialog.waitFor({ state: 'hidden' })
  const atlas = JSON.parse(Buffer.from(pack['animations.json']))
  const diagonal = atlas.frames.filter(({ direction }) => direction === 'down-left')
  assert.deepEqual(diagonal.map(({ duration, event }) => [duration, event || '']), [[150, ''], [220, 'step']])
  const sheet = decode(Buffer.from(pack['sheet.png']))
  assert.notDeepEqual(region(sheet, ...diagonal[0].rect).data, region(sheet, ...diagonal[1].rect).data)
  assert.equal(new Set(atlas.frames.map(({ direction }) => direction)).size, 8)

  await page.locator('[data-do="project"]').click()
  const project = await clickDownload(() => button('Save editable project').click())
  await page.locator('[data-do="project"]').click()
  await button('Open editable project').click()
  await dialog.getByLabel('Spriteforge project file').setInputFiles({
    name: 'first-run.spriteforge', mimeType: 'application/json', buffer: project,
  })
  await button('Open project', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('First-run character · Front-left', { exact: true }).first().waitFor()
  assert.deepEqual(errors, [])
  return { errors, creatorFirstRun: 'authored views, hand-edit, clip metadata, PNG+JSON and editable reopen' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await testServer()
  let browser
  try {
    browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined, executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
    console.log(await creatorFirstRun(await browser.newPage(), server.url))
  } finally {
    await browser?.close()
    await server.stop()
  }
}
