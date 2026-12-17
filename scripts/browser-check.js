import { unzipSync } from 'fflate'

export default async (page, url) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const box = page.getByRole('dialog')
  const shot = async (name) => {
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.images)
          .filter((i) => i.hasAttribute('src'))
          .map((i) => i.decode()),
      ),
    )
    await page.screenshot({ path: 'output/playwright/' + name + '.png' })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  await button('Pencil (B)').waitFor()
  await shot('studio')
  await button('Generate').click()
  await box.getByLabel('Seed', { exact: true }).fill('221')
  await button('Cartoon', box).click()
  await box.locator('#art[src]').waitFor()
  await page.locator('#createArt:enabled').waitFor()
  await shot('lab')
  await button('Forest Cottage', box).click()
  await button('Compare', box).click()
  await box.locator('#createArt:enabled').waitFor()
  await shot('compare')
  await box.locator('#compareSet [data-style=watercolor]').click()
  await box.locator('#createArt:enabled').waitFor()
  await box.locator('#art').waitFor()
  await box.locator('.subjects [data-kind=oak]').click()
  await box.locator('.styleCards [data-style=cartoon]').click()
  await button('Multi-select', box).click()
  await button('Forest Cottage', box).click()
  await button('Elixir', box).click()
  await page.locator('#createArt:enabled').waitFor()
  await shot('multi')
  await button('Multi-select', box).click()
  await button('Wild Oak', box).click()
  await button('Generate', box).click()
  await box.waitFor({ state: 'hidden' })
  await page.getByText('Canopy', { exact: true }).waitFor()
  await shot('tree')
  await button('New layer').click()
  await page.getByText('Layer 4', { exact: true }).waitFor()
  const b = await page.locator('#canvas').boundingBox()
  await page.mouse.move(b.x + 20, b.y + 20)
  await page.mouse.down()
  await page.mouse.move(b.x + 120, b.y + 80, { steps: 8 })
  await page.mouse.up()
  await button('Undo (Ctrl+Z)').click()
  await button('Animation').click()
  await button('Create loop').click()
  await button('Create loop', box).click()
  await box.waitFor({ state: 'hidden' })
  await page.getByText('1 / 8', { exact: true }).waitFor()
  await button('Next frame').click()
  await page.getByText('2 / 8', { exact: true }).waitFor()
  await shot('timeline')
  await button('Export asset').click()
  await box.getByLabel('Format').selectOption('sheet')
  const file = page.waitForEvent('download')
  await button('Download').click()
  const download = await file
  const exported = download.suggestedFilename()
  if (await download.failure()) throw Error('Sheet download failed')
  await button('Studio').click()
  await button('AI Center').click()
  await button('Image providers', box).click()
  await page.getByText('OpenAI', { exact: false }).first().waitFor()
  await button('Close', box).click()
  await page.getByRole('textbox', { name: 'Describe a task' }).fill('Autumn oak tree')
  await button('Run task').click()
  await page.getByText('Wild Oak', { exact: true }).nth(2).waitFor()
  await button('Environment').click()
  await button('Create scene', box).click()
  await box.waitFor({ state: 'hidden' })
  await page.getByText('Objects', { exact: true }).waitFor()
  await shot('scene')
  await button('Paint terrain · right click for background').click()
  const map = await page.locator('#canvas').boundingBox()
  await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/api/call') && r.request().postData()?.includes('tilemap.paint') && r.ok(),
    ),
    page.mouse.click(map.x + map.width * 0.1, map.y + map.height * 0.5, { button: 'right' }),
  ])
  await button('Generate').click()
  await button('More generators', box).click()
  await box.getByLabel('Generator').selectOption('character')
  await box.getByLabel('Motion').selectOption('set')
  await button('Generate', box).click()
  await box.waitFor({ state: 'hidden' })
  await page.locator('#insBody').getByText('Scarf', { exact: true }).waitFor()
  await page.getByLabel('Animation clip').selectOption('run')
  await page.getByText('17 / 24', { exact: true }).waitFor()
  await button('Previous frame').click()
  await page.getByText('24 / 24', { exact: true }).waitFor()
  await button('Play / pause').click()
  await page.getByText('18 / 24', { exact: true }).waitFor()
  await button('Play / pause').click()
  await button('Solo selected layer').click()
  await page.waitForFunction(() =>
    new URLSearchParams(document.querySelector('#canvas').dataset.url.split('?')[1]).get('layerId'),
  )
  await button('Solo selected layer').click()
  await page.getByLabel('Animation clip').selectOption('walk')
  await shot('character')
  await button('Export asset').click()
  await box.getByLabel('Format').selectOption('sheet')
  await box.getByLabel('Animation clip').selectOption('run')
  const clipDownload = page.waitForEvent('download')
  await button('Download').click()
  const clipFile = await clipDownload
  const clipChunks = []
  for await (const chunk of await clipFile.createReadStream()) clipChunks.push(chunk)
  const clipFiles = unzipSync(Buffer.concat(clipChunks))
  const clipMeta = JSON.parse(Buffer.from(clipFiles['sheet.json']).toString())
  if (clipMeta.frames.length !== 8 || clipMeta.frames.some((f) => f.tag !== 'run'))
    throw Error('Clip export failed')
  await button('Export asset').click()
  await box.getByLabel('Format').selectOption('clips')
  const batchDownload = page.waitForEvent('download')
  await button('Download').click()
  const batchFile = await batchDownload
  const batchChunks = []
  for await (const chunk of await batchFile.createReadStream()) batchChunks.push(chunk)
  const batchFiles = unzipSync(Buffer.concat(batchChunks))
  const batchMeta = JSON.parse(Buffer.from(batchFiles['clips.json']).toString())
  if (batchMeta.clips.length !== 3) throw Error('Batch clip export failed')
  await button('Export asset').click()
  await box.getByLabel('Format').selectOption('parts')
  const parts = page.waitForEvent('download')
  await button('Download').click()
  const partFile = await parts
  if (await partFile.failure()) throw Error('Parts download failed')
  const chunks = []
  for await (const chunk of await partFile.createReadStream()) chunks.push(chunk)
  const files = unzipSync(Buffer.concat(chunks))
  const player = await page.context().browser().newPage()
  player.setDefaultTimeout(6000)
  player.on('pageerror', (e) => errors.push(e.message))
  await player.setContent(Buffer.from(files['preview.html']).toString())
  await player.locator('output').filter({ hasText: /24/ }).waitFor()
  await player.locator('select').selectOption('run')
  await player.locator('#play').click()
  await player
    .locator('output')
    .filter({ hasText: /8 · 65 ms/ })
    .waitFor()
  const pixels = () => player.locator('canvas').evaluate((c) => c.toDataURL())
  const before = await pixels()
  await player.getByLabel('Hood', { exact: true }).uncheck()
  if ((await pixels()) === before) throw Error('Parts player did not hide the hood')
  await player.locator('#reset').click()
  if ((await pixels()) !== before) throw Error('Parts player did not restore the hood')
  await player.screenshot({ path: 'output/playwright/parts.png' })
  await player.close()
  await page
    .locator('#import')
    .setInputFiles({
      name: 'test-sheet.png',
      mimeType: 'image/png',
      buffer: Buffer.from(clipFiles['sheet.png']),
    })
  await page.getByText('test-sheet', { exact: true }).first().waitFor()
  await page.keyboard.press('Control+k')
  await box.getByLabel('Search').fill('Restore sprite sheet JSON')
  await button('Restore sprite sheet JSON', box).click()
  await box
    .getByLabel('Sheet metadata JSON')
    .setInputFiles({
      name: 'sheet.json',
      mimeType: 'application/json',
      buffer: Buffer.from(clipFiles['sheet.json']),
    })
  await button('Restore animation', box).click()
  await box.waitFor({ state: 'hidden' })
  await page.getByText('1 / 8', { exact: true }).waitFor()
  await page.reload()
  await page.setViewportSize({ width: 1280, height: 720 })
  await button('Pencil (B)').waitFor()
  await shot('laptop')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  return { errors, exported }
}
