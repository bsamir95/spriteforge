import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { bitmap, decode, png, region, set } from '../core/raster.js'

export default async (page, url) => {
  const browserErrors = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  await button('New asset').click()
  await page.getByText('Build your character', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Asset name').fill('Workshop pilot')
  const sourceCount = dialog.locator('#custom-sources')
  assert.match(await sourceCount.textContent(), /0\/4/)
  await dialog.locator('[name=directionCount]').selectOption('8')
  assert.match(await sourceCount.textContent(), /0\/8/)
  await dialog.locator('[name=directionCount]').selectOption('4')
  const art = bitmap(32, 32)
  set(art, 16, 21, [225, 105, 25, 255])
  await dialog.locator('[name=png_down]').setInputFiles({
    name: 'front.png', mimeType: 'image/png', buffer: png(art),
  })
  assert.match(await sourceCount.textContent(), /1\/4/)
  await dialog.locator('[name=png_up]').setInputFiles({ name: 'back.png', mimeType: 'image/png', buffer: png(art) })
  assert.match(await sourceCount.textContent(), /2\/4/)
  const version = async () => (await (await page.request.get(url + '/api/version')).json()).version
  const before = await version()
  await button('Preview four views', dialog).click()
  await dialog.getByRole('img', { name: 'Front, left, right and back' }).waitFor()
  assert.equal(await version(), before)
  await dialog.getByText('1/4 distinct, nonempty first views').waitFor()
  await dialog.getByText('Same first frame as Front', { exact: false }).waitFor()
  await dialog.getByText('Editable draft:', { exact: false }).waitFor()
  await dialog.getByLabel('Asset name').fill('Workshop pilot revised')
  await button('Preview four views', dialog).click()
  await button('Create editable set', dialog).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(await version() > before)
  const canvas = await page.locator('#canvas').boundingBox()
  assert.ok(canvas)
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/call') && r.request().postData()?.includes('draw.stroke') && r.ok()),
    page.mouse.click(canvas.x + canvas.width * 0.45, canvas.y + canvas.height * 0.45),
  ])
  await button('Properties').click()
  await button('Right').click()
  await button('Export asset').click()
  await dialog.getByLabel('Format').selectOption('directions')
  const downloaded = page.waitForEvent('download')
  await button('Download', dialog).click()
  const file = await downloaded
  const chunks = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  const files = unzipSync(Buffer.concat(chunks))
  const metadata = JSON.parse(Buffer.from(files['animations.json']))
  assert.deepEqual(metadata.frames.map(({ direction }) => direction), ['down', 'left', 'right', 'up'])
  assert.equal(metadata.clips.length, 4)
  const sheet = decode(Buffer.from(files['sheet.png']))
  const front = region(sheet, ...metadata.frames[0].rect)
  const editedPixels = front.data.filter((value, index) => index % 4 === 3 && value !== 0).length
  assert.ok(editedPixels > 1, 'manual paint did not reach the exported front view')
  return { browserErrors, customCharacter: file.suggestedFilename() }
}
