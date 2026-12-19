import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { makeTextures } from './fixtures/editable-terrain-scene/materials.js'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const api = async (tool, args) => {
    const body = await (await page.request.post(server.url + '/api/call', { data: { tool, args } })).json()
    assert.ok(body.ok, JSON.stringify(body.error))
    return body.result
  }

  // Prepare unrelated nonanimated and insufficient-walk controls in the project too.
  const png = makeTextures().prop.toString('base64')
  const { assetId } = await api('generator.create_character', { name: 'Harbor keeper', character: 'orchard-keeper', motion: 'modular-study', facing: 'down' })
  const { assetId: insufficient } = await api('image.import', { name: 'One walk frame only', png })
  await api('image.import', { name: 'Static scenery', png })
  async function frames(id, count) {
    for (let i = 1; i < count; i++) await api('timeline.frame', { assetId: id, action: 'duplicate', index: i - 1 })
    for (let i = 0; i < count; i++) await api('timeline.frame', {
      assetId: id, action: 'update', index: i, tag: i === 0 ? 'Idle' : 'Walk', duration: 180 - i * 30,
    })
  }
  await frames(insufficient, 2)
  await api('tileset.save', { name: 'Actor map 1' })
  await api('tileset.save', { name: 'Actor map 2' })

  await page.goto(server.url)
  const dialog = page.getByRole('dialog')
  const button = name => dialog.getByRole('button', { name, exact: true })
  const ready = () => dialog.getByText('Scene preview ready.', { exact: true }).waitFor()
  async function open() {
    await page.getByRole('button', { name: 'Environment', exact: true }).click()
    await button('Scene Editor').click()
    await ready()
  }
  const actor = dialog.getByLabel('Scene player', { exact: true })
  const picture = dialog.locator('#stage-board img')
  await open()
  assert.equal(await actor.inputValue(), '')
  assert.ok(await actor.getByRole('option', { name: 'Harbor keeper', exact: true }).count())
  for (const name of ['One walk frame only', 'Static scenery', 'Actor map 1'])
    assert.equal(await actor.getByRole('option', { name, exact: true }).count(), 0)
  const fallback = await picture.getAttribute('src')
  await actor.selectOption(assetId)
  await ready()
  assert.ok(await picture.getAttribute('src') !== fallback, 'chosen actor must appear in preview')
  await dialog.getByLabel('Scene map', { exact: true }).selectOption({ label: 'Actor map 2' })
  await ready()
  assert.equal(await actor.inputValue(), assetId, 'changing the map must retain player choice')
  await actor.selectOption('')
  await ready()
  assert.equal(await actor.inputValue(), '')
  await actor.selectOption(assetId)
  await ready()
  const actorPreview = await picture.getAttribute('src')
  await dialog.getByLabel('Scene name', { exact: true }).fill('Courier scene')
  await button('Save scene').click()
  await dialog.getByText('Scene saved to Asset Library.', { exact: true }).waitFor()
  await button('Close').click()
  await open()
  await dialog.getByLabel('Saved scene', { exact: true }).selectOption({ label: 'Courier scene' })
  await button('Open saved scene').click()
  await ready()
  assert.equal(await actor.inputValue(), assetId)
  assert.ok(await picture.getAttribute('src') === actorPreview, 'reopened actor preview differs')

  async function exports(name, prefix) {
    const [download] = await Promise.all([page.waitForEvent('download'), button(name).click()])
    const files = unzipSync(await readFile(await download.path()))
    const { player } = JSON.parse(Buffer.from(files[prefix + 'scene.json']))
    assert.ok(player)
    assert.equal(player.clips.idle.length, 4)
    assert.equal(player.clips.walk.length, 8)
    for (const frame of [...player.clips.idle, ...player.clips.walk]) assert.ok(files[prefix + frame.image]?.length)
    return { files, player }
  }
  const godot = await exports('Download Godot scene ZIP', '')
  const phaser = await exports('Download Phaser scene ZIP', 'assets/')
  assert.deepEqual(godot.player, phaser.player)
  for (const { image } of [...godot.player.clips.idle, ...godot.player.clips.walk])
    assert.deepEqual(godot.files[image], phaser.files['assets/' + image])
  assert.deepEqual(errors, [])
  console.log('Scene player Chromium: eligible actor, fallback, map switch, saved preview, same Idle/Walk manifest and PNGs in Godot and Phaser.')
} finally {
  await browser?.close()
  await server.stop()
}
