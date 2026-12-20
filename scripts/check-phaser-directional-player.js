import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { PNG } from 'pngjs'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { scenePhaserProjectFiles } from '../core/scene-phaser-project.js'
import { spawn } from 'node:child_process'
import { watchProofServer } from './scene-proof-cleanup.js'

const folder = await mkdtemp(join(tmpdir(), 'spriteforge-phaser-player-'))
let browser, stopServer
try {
  const archive = process.argv[2] ? unzipSync(await readFile(process.argv[2])) : null
  const allowed = new Set(['README.md','index.html','game.js','serve.mjs','vendor/phaser.min.js','vendor/PHASER-LICENSE.md',
    'assets/scene.json','assets/map.json','assets/tileset.json','assets/atlas.png'])
  if(archive) for(const name of Object.keys(archive))
    assert.ok(allowed.has(name) || /^assets\/(?:player-[0-9]+|prop-[a-z0-9-]+)\.png$/i.test(name), 'Unexpected scene file: ' + name)
  const playerFrames = {}
  const create = (duration, event) => {
    const number = Object.keys(playerFrames).length
    const image = 'player-' + number + '.png'
    const png = new PNG({ width: 12, height: 12 })
    for (let i = 0; i < png.data.length; i += 4) png.data.set([number * 9, 100, 75, 255], i)
    playerFrames[image] = PNG.sync.write(png)
    return { image, duration, ...(event ? { event } : {}) }
  }
  const facings = ['down', 'left', 'right', 'up']
  const syntheticViews = Object.fromEntries(facings.map(facing => [facing, {
    idle: [create(150)], walk: [create(90), create(180)],
    ...(facing === 'up' ? {} : { dig: [create(180, 'start'), create(180, 'contact'), create(180, 'finish')] }),
  }]))
  const shared = { schemaVersion: 1, tileSize: 32 }
  const manifest = archive ? JSON.parse(Buffer.from(archive['assets/scene.json'])) :
    { ...shared, width: 256, height: 256, props: [], blocked: [], spawn: [3, 3],
      player: { width: 12, height: 12, anchor: [6, 10], views: syntheticViews, clips: syntheticViews.down } }
  const views = manifest.player.views
  const files = archive ?? scenePhaserProjectFiles({ manifest,
    map: { ...shared, width: 8, height: 8, cells: Array(64).fill('ground') },
    tileset: { ...shared, columns: 1, tiles: [{ id: 'ground', col: 0, row: 0 }] },
    atlas: PNG.sync.write(new PNG({ width: 32, height: 32 })), playerFrames })
  if(archive){
    const rasters = Object.fromEntries(Object.entries(archive).filter(([name])=>name.startsWith('assets/'))
      .map(([name,bytes])=>[name.slice(7),bytes]))
    const expected = scenePhaserProjectFiles({manifest,map:JSON.parse(Buffer.from(rasters['map.json'])),
      tileset:JSON.parse(Buffer.from(rasters['tileset.json'])),atlas:rasters['atlas.png'],props:rasters,playerFrames:rasters})
    for(const name of Object.keys(expected)) assert.ok(archive[name] &&
      Buffer.from(archive[name]).equals(Buffer.from(expected[name])), 'Scene export differs from trusted runtime: '+name)
  }
  for (const clips of Object.values(views))
    for(const frames of Object.values(clips))
      for(const {image} of frames) assert.ok(files['assets/' + image])
  for (const [name, data] of Object.entries(files)) {
    const location = join(folder, name)
    await mkdir(dirname(location), { recursive: true })
    await writeFile(location, data)
  }
  const child = spawn(process.execPath, ['serve.mjs'], { cwd: folder, env: { ...process.env, PORT: '0' }, stdio: ['ignore','pipe','inherit'] })
  stopServer = watchProofServer(child)
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Exported scene did not start')), 6000)
    child.once('error', error => { clearTimeout(timer); reject(error) })
    child.once('exit', code => { clearTimeout(timer); reject(Error('Scene server exited: ' + code)) })
    child.stdout.once('data', value => { clearTimeout(timer); resolve(String(value).trim()) })
  })
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url + '?proof')
  await page.waitForFunction(() => window.spriteforgeProof || document.querySelector('#status')?.dataset.state === 'error')
  assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').textContent())
  await page.locator('canvas').focus()
  const sample = () => page.evaluate(() => window.spriteforgeProof.sample())
  const waitFor = (values) => page.waitForFunction(params => {
    const player = window.spriteforgeProof.sample().player
    return Object.entries(params).every(([key, value]) => player[key] === value)
  }, values)
  for (const [key, facing] of [['ArrowDown','down'], ['ArrowLeft','left'], ['ArrowRight','right'], ['ArrowUp','up']]) {
    await page.keyboard.down(key)
    await waitFor({ facing, clip: 'walk' })
    const walk = await sample()
    assert.ok(views[facing].walk.some(({ image }) => image === walk.player.image))
    await page.keyboard.up(key)
    await waitFor({ facing, clip: 'idle', image: views[facing].idle[0].image })
  }
  if (!views.up.dig) {
    await page.keyboard.press('e')
    assert.equal((await sample()).player.acting, false, 'no dig available while facing up')
  }
  await page.keyboard.down('ArrowRight')
  await waitFor({ facing: 'right', clip: 'walk' })
  await page.keyboard.up('ArrowRight')
  await waitFor({ facing: 'right', clip: 'idle' })
  await page.keyboard.down('e')
  await waitFor({ facing: 'right', clip: 'dig', acting: true })
  const start = await sample()
  await page.keyboard.down('ArrowLeft')
  await waitFor({ facing: 'right', clip: 'dig', frame: 1 })
  const middle = await sample()
  assert.deepEqual([middle.x, middle.y], [start.x, start.y])
  await page.keyboard.up('ArrowLeft')
  await waitFor({ facing: 'right', clip: 'idle', acting: false })
  const expected = views.right.dig.flatMap(({event})=>event ? [event] : [])
  assert.ok(expected.length > 0, 'Proof needs a Dig frame event')
  assert.deepEqual((await sample()).player.events.map(({ event }) => event), expected)
  await page.waitForTimeout(600)
  assert.equal((await sample()).player.events.length, expected.length, 'holding E must not repeat')
  await page.keyboard.up('e')
  delete manifest.player.views
  await writeFile(join(folder, 'assets/scene.json'), JSON.stringify(manifest))
  await page.reload()
  await page.waitForFunction(() => window.spriteforgeProof)
  assert.deepEqual(Object.keys((await sample()).player).sort(), ['anchor', 'clip', 'frame', 'image'])
  await page.locator('canvas').focus()
  await page.keyboard.down('ArrowRight')
  await waitFor({ clip: 'walk' })
  await page.keyboard.up('ArrowRight')
  await waitFor({ clip: 'idle' })
  await page.keyboard.press('e')
  assert.equal((await sample()).player.clip, 'idle')
  assert.deepEqual(errors, [])
  console.log('Phaser directional runtime in Chromium: four walk/idle facings, missing action fallback, E motion lock, non-looping frames, exactly-once authored events, and legacy player proof unchanged.')
} finally {
  await browser?.close()
  await stopServer?.()
  await rm(folder, { force: true, recursive: true })
}
