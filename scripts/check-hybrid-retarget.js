import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { framePlacements } from '../core/layer-placement.js'
import { blit, bitmap, bounds, decode, png, region, resize } from '../core/raster.js'
import { skeletonPixel, skeletonToWorld } from '../core/skeleton.js'
import { testServer } from './test-server.js'

const output = resolve('output')
mkdirSync(output, { recursive: true })
const dir = mkdtempSync(join(output, 'hybrid-retarget-'))
const database = join(dir, 'studio.sqlite')
const engine = new Engine(database)
const call = (tool, args = {}) => {
  const r = engine.call(tool, args)
  assert.ok(r.ok, tool + ': ' + r.error?.message)
  return r.result
}
const { assetId } = call('generator.create_character', { archetype: 'farmer', motion: 'modular-study', facing: 'right' })
const source = engine.store.load('woodland').p.assets[assetId]
const walk = source.frames.flatMap(({ tag }, i) => tag === 'walk' ? [i] : [])
const index = walk[2]
const { id: layerId } = source.layers.find(({ name }) => name === 'Tunic')
const placement = framePlacements(source, source.frames[index], source.layers.find(({ id }) => id === layerId))[0]
const world = (x,y) => skeletonPixel(...skeletonToWorld(placement.bone, x + placement.x, y + placement.y))
call('draw.stroke', { assetId, layerId, frame: index, kind: 'pencil', points: [world(13,17)], color: '#f7c453' })
// Keep a second point visibly outside the sleeve for the composite contact sheet.
call('draw.stroke', { assetId, layerId, frame: index, kind: 'pencil', points: [world(17,20)], color: '#f7c453' })
call('draw.stroke', { assetId, layerId, frame: index, kind: 'eraser', points: [world(19,18)] })
const draft = engine.store.load('woodland').p.assets[assetId]
engine.store.db.close()

const server = await testServer(database)
let browser
const mcp = new Client({ name: 'hybrid-retarget-proof', version: '1' })
async function invoke(tool, args) {
  const res = await mcp.callTool({ name: 'system.invoke', arguments: { tool, args } })
  assert.equal(res.isError ?? false, false, JSON.stringify(res.structuredContent?.error))
  return res.structuredContent.result
}
try {
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'],
    env: { ...process.env, SPRITEFORGE_DB: database } }))
  // MCP and UI use the same database. Create the MCP profile before opening
  // the browser to avoid mixing independent stale project revisions.
  const tall = await invoke('skeleton.retarget_dimensions', { assetId, name: 'Taller farmer', scaleX: .94, scaleY: 1.04 })
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_CHROMIUM || undefined })
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 } })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const request = async (tool,args) => {
    const r = await (await page.request.post(server.url + '/api/call', { data: { tool, args } })).json()
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  await page.goto(server.url + '?asset=' + assetId, { waitUntil: 'domcontentloaded' })
  await button('Properties').click()
  await button('Custom body proportions').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Asset name').fill('Compact farmer')
  await form.getByLabel('Width ratio').fill('.82')
  await form.getByLabel('Height ratio').fill('.82')
  const saved = page.waitForResponse(r => r.url().endsWith('/api/call') &&
    r.request().postDataJSON()?.tool === 'skeleton.retarget_dimensions')
  await button('Create variant', form).click()
  const reply = await (await saved).json()
  assert.ok(reply.ok, reply.error?.message)
  const compact = reply.result
  await form.waitFor({ state: 'hidden' })
  assert.deepEqual((await request('asset.inspect', { assetId })).asset.frames.map(f => [f.tag, f.duration, f.event]),
    draft.frames.map(f => [f.tag, f.duration, f.event]))
  const sourceFrame = decode(Buffer.from((await request('render.preview', { assetId, frame: index })).data, 'base64'))
  const sheet = bitmap(sourceFrame.w * 3, sourceFrame.h * 2)
  blit(sheet, sourceFrame, 0, 0)
  const baseOriginal = decode(Buffer.from((await request('timeline.preview_cel', {assetId, layerId, index})).data, 'base64'))
  blit(sheet, region(baseOriginal,sourceFrame.w,0,sourceFrame.w,sourceFrame.h),0,sourceFrame.h)
  for (const [pos, variant] of [compact, tall].entries()) {
    const id = variant.assetId
    const frames = []
    for (const i of walk) {
      const img = decode(Buffer.from((await request('render.preview', { assetId: id, frame: i })).data, 'base64'))
      const extent = bounds(img)
      assert.ok(extent.x > 0 && extent.y > 0 && extent.x + extent.w < img.w && extent.y + extent.h < img.h)
      const { contacts } = await request('skeleton.inspect_pose', { assetId: id, index: i })
      assert.ok(contacts.length > 0 && contacts.every(c => c.error < 1e-5))
      frames.push({ rgba: img.data.toString('hex'), ms: draft.frames[i].duration, event: draft.frames[i].event ?? null })
    }
    const cel = await request('timeline.preview_cel', { assetId: id, layerId, index })
    assert.equal(cel.hasOverride, true)
    const cmp = decode(Buffer.from(cel.data, 'base64'))
    const { w, h } = sourceFrame
    assert.notDeepEqual(region(cmp, 0, 0, w, h), region(cmp, w, 0, w, h), 'Manual cel should remain visible')
    blit(sheet, region(cmp, 0, 0, w, h), w * (pos+1), 0)
    blit(sheet, region(cmp, w, 0, w, h), w * (pos+1), h)
    const bundle = await request('export.engine', { engine: 'godot', ids: [id] })
    const project = join(dir, pos === 0 ? 'compact' : 'taller')
    const pack = join(project, 'pack')
    mkdirSync(pack, { recursive: true })
    for (const [name, bytes] of Object.entries(unzipSync(Buffer.from(bundle.data, 'base64')))) {
      assert.match(name,/^[\w.-]+$/)
      writeFileSync(join(pack,name),bytes)
    }
    copyFileSync(new URL('./fixtures/verify-hybrid-pilot.gd', import.meta.url), join(project,'verify.gd'))
    writeFileSync(join(project,'proof.json'), JSON.stringify({ frames }))
    writeFileSync(join(project,'project.godot'),'config_version=5\n[application]\nconfig/name="Farmer retarget pilot"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
    const godot = args => {
      const result = spawnSync(process.env.GODOT || 'godot', ['--headless','--path',project,...args],
        { timeout: 90000, encoding: 'utf8', env: { ...process.env, XDG_CACHE_HOME: dir, XDG_CONFIG_HOME: dir, XDG_DATA_HOME: dir } })
      if (result.error) throw result.error
      assert.equal(result.status, 0, result.stdout + result.stderr)
      return result.stdout
    }
    godot(['--import'])
    const log = godot(['--fixed-fps','60','--quit-after','600','--script','res://verify.gd'])
    assert.match(log,/HYBRID_PILOT_OK: 8 rendered frames/)
    console.log(variant.asset.name + ': ' + log.trim())
  }
  const preview = png(resize(sheet, sheet.w * 5, sheet.h * 5))
  writeFileSync(join(dir, 'fermer-proporsiyalar.png'), preview)
  writeFileSync(join(dir, 'fermer-proporsiyalar.spriteforge'), Buffer.from((await request('project.export_file',{})).data,'base64'))
  assert.deepEqual(errors, [])
} finally {
  await mcp.close()
  await browser?.close()
  await server.stop()
  console.log(dir)
}
