import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { bitmap, blit, decode, get, hex, png, resize } from '../core/raster.js'
import { flatPotionReference, referenceCutout, sharedSwatchPotion } from '../tests/fixtures/reference-cutout.js'

const output = resolve('output')
mkdirSync(output, { recursive: true })
const dir = mkdtempSync(join(output, 'reference-import-'))
const database = join(dir, 'studio.sqlite')
const server = await testServer(database)
const mcp = new Client({ name: 'reference-import-proof', version: '1' })
let browser
try {
  const scoped = process.argv.includes('--selection')
  const split = process.argv.includes('--by-color') || scoped
  const jpeg = process.argv.includes('--jpeg')
  assert.ok(!(jpeg && scoped), 'Use --jpeg without --selection')
  const flat = jpeg || process.argv.includes('--flat-edge') || (split && !scoped)
  const input = jpeg ? readFileSync(new URL('../tests/fixtures/reference-potion-oriented.jpg', import.meta.url)) : scoped ? sharedSwatchPotion() : flat ? flatPotionReference() : referenceCutout()
  const inputFile = join(dir, jpeg ? 'original-rotated-potion.jpg' : scoped ? 'original-shared-swatch-potion.png' : flat ? 'original-solid-background-potion.png' : 'original-synthetic-lantern.png')
  writeFileSync(inputFile, input)
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'],
    env: { ...process.env, SPRITEFORGE_DB: database } }))
  const remote = await mcp.callTool({ name: 'system.invoke', arguments: {
    tool: 'reference.prepare_preview', args: { data: input.toString('base64'), ...(flat ? { background:'flat-edge' } : {}), ...(split ? { layerMode:'by-color' } : {}) },
  } })
  assert.equal(remote.isError ?? false, false, JSON.stringify(remote.structuredContent?.error))
  const machineImage = remote.content.find(c => c.type === 'image')
  assert.ok(machineImage, 'MCP returns actual image content')
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_CHROMIUM || undefined })
  const page = await browser.newPage({ viewport: { width: 1280, height: 920 } })
  page.setDefaultTimeout(45000)
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  await page.goto(server.url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'New asset', exact: true }).click()
  await page.getByRole('button', { name: 'Prepare reference image', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const save = dialog.getByRole('button', { name: 'Save editable sprite', exact: true })
  assert.equal(await save.isEnabled(), false)
  await dialog.getByLabel('Reference PNG or JPEG file').setInputFiles(inputFile)
  await dialog.getByLabel('Asset name').fill(jpeg ? 'Copper potion from oriented JPEG' : scoped ? 'Shared-swatch potion from PNG' : flat ? 'Copper potion from PNG' : 'Woodland lantern from PNG')
  if (flat) {
    await dialog.locator('[name=background]').selectOption('flat-edge')
    await dialog.getByLabel('Edge tolerance').fill('12')
  }
  if (split) await dialog.locator('[name=layerMode]').selectOption('by-color')
  const preview = async () => {
    const response = page.waitForResponse(r => r.url().endsWith('/api/call') &&
      r.request().postDataJSON()?.tool === 'reference.prepare_preview')
    await dialog.getByRole('button', { name: 'Preview', exact: true }).click()
    const reply = await (await response).json()
    assert.ok(reply.ok, reply.error?.message)
    await dialog.getByRole('img', { name: 'Prepared sprite', exact: true }).waitFor()
    return reply
  }
  const first = await preview()
  assert.equal(first.result.data, machineImage.data)
  if (flat) assert.ok(first.result.metrics.backgroundRemovedPixels > 4000)
  if (jpeg) {
    assert.equal(first.result.metrics.inputOrientation, 6)
    assert.equal(first.result.metrics.inputFormat, 'jpeg')
    const image = dialog.getByRole('img', { name: 'Input reference', exact: true })
    assert.match(await image.getAttribute('src'), /^data:image\/jpeg;base64,/)
    assert.deepEqual(await image.evaluate(async img => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    }), [96, 80])
  }
  if (split) assert.ok(first.result.metrics.layerCount > 2)
  assert.equal(first.result.fingerprint, remote.structuredContent.result.fingerprint)
  await dialog.getByLabel('Alpha cutoff').fill('100')
  assert.equal(await save.isEnabled(), false)
  await dialog.getByLabel('Alpha cutoff').fill('128')
  const reviewed = await preview()
  assert.equal(reviewed.version, first.version)
  await dialog.getByRole('img', { name: 'Prepared sprite', exact: true }).evaluate(image => image.decode())
  const proof = dialog.locator('[data-reference-result]')
  await proof.scrollIntoViewIfNeeded()
  await proof.screenshot({ path: join(dir, 'SpriteForge-reference-preview.png') })
  const saved = page.waitForResponse(r => r.url().endsWith('/api/call') &&
    r.request().postDataJSON()?.tool === 'reference.prepare_asset')
  await save.click()
  const committed = await (await saved).json()
  assert.ok(committed.ok, committed.error?.message)
  assert.equal(committed.version, reviewed.version + 1)
  const assetId = committed.result.assetId
  const call = async (tool, args) => {
    const r = await (await page.request.post(server.url + '/api/call', { data: { tool,args } })).json()
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const render = await call('render.preview', { assetId })
  assert.equal(render.data, first.result.data)
  writeFileSync(join(dir, scoped ? 'scoped-potion-before.png' : flat ? 'copper-potion-32.png' : 'woodland-lantern-32.png'), Buffer.from(render.data, 'base64'))
  const portable = await call('project.export_file', {})
  writeFileSync(join(dir, scoped ? 'scoped-potion-before.spriteforge' : flat ? 'copper-potion.spriteforge' : 'woodland-lantern.spriteforge'), Buffer.from(portable.data, 'base64'))
  if (scoped) {
    const button = (name, root=page) => root.getByRole('button',{name,exact:true})
    const original = decode(Buffer.from(render.data,'base64'))
    const from = hex(get(original,14,5))
    assert.equal(hex(get(original,12,13)),from)
    const { style } = await call('style.get',{})
    const to = ['#7163be','#e96b36',...style.palette].find(ink=>style.palette.includes(ink)
      && !first.result.metrics.paletteUsed.includes(ink))
    assert.ok(to)
    const layer = committed.result.asset.layers.find(l=>l.name==='Source '+from)
    await page.locator('[data-layer="'+layer.id+'"]').click()
    await page.locator('[data-do="tool:select"]').click()
    const canvas = page.locator('#canvas')
    await page.waitForFunction(() => Boolean(document.querySelector('#canvas').dataset.ready))
    const box = await canvas.boundingBox()
    const pt = (x,y) => [box.x+(x+.5)*box.width/32, box.y+(y+.5)*box.height/32]
    const selected = page.waitForResponse(r => r.url().endsWith('/api/call') &&
      r.request().postDataJSON()?.tool === 'selection.create_mask')
    await page.mouse.move(...pt(12,13))
    await page.mouse.down()
    await page.mouse.move(...pt(19,22),{steps:5})
    await page.mouse.up()
    const selection = await (await selected).json()
    assert.ok(selection.ok, selection.error?.message)
    await button('Layer actions').click()
    await button('Replace a color in this layer').click()
    assert.equal(await dialog.getByLabel('Limit to the canvas selection').isChecked(),true)
    await dialog.locator('[name=to]').selectOption(to)
    const submit = page.waitForResponse(r => r.url().endsWith('/api/call') &&
      r.request().postDataJSON()?.tool === 'palette.map_layers')
    await button('Apply',dialog).click()
    const changed = await (await submit).json()
    assert.ok(changed.ok,changed.error?.message)
    assert.equal(changed.result.changedPixels,80)
    assert.equal(changed.version,selection.version+1)
    const editedPNG = (await call('export.asset',{assetId,format:'png'})).data
    const edited = decode(Buffer.from(editedPNG,'base64'))
    for (let y=0;y<32;y++) for(let x=0;x<32;x++) {
      const before=get(original,x,y), after=get(edited,x,y)
      if (x>=12 && x<=19 && y>=13 && y<=22) {
        assert.equal(hex(after),to)
        assert.equal(after[3],before[3])
      } else assert.deepEqual(after,before)
    }
    const undone = page.waitForResponse(r => r.url().endsWith('/api/call') &&
      r.request().postDataJSON()?.tool === 'history.undo')
    await button('Undo (Ctrl+Z)').click()
    assert.ok((await (await undone).json()).ok)
    assert.equal((await call('render.preview',{assetId})).data,render.data)
    const replay = await mcp.callTool({name:'system.invoke',arguments:{tool:'palette.map_layers',
      args:{assetId,layerIds:[layer.id],mapping:[{from,to}],selectionOnly:true}}})
    assert.equal(replay.isError??false,false,JSON.stringify(replay.structuredContent))
    assert.equal((await call('export.asset',{assetId,format:'png'})).data,editedPNG)
    const sheet=bitmap(71,32)
    blit(sheet,original,0,0)
    blit(sheet,edited,39,0)
    writeFileSync(join(dir,'SpriteForge-Qapaq-ve-suse.png'),png(resize(sheet,568,256)))
    writeFileSync(join(dir,'scoped-potion-after.png'),Buffer.from(editedPNG,'base64'))
    const savedProject=await call('project.export_file',{})
    writeFileSync(join(dir,'scoped-potion.spriteforge'),Buffer.from(savedProject.data,'base64'))
    console.log('SCOPED_RECOLOR_OK: changed exactly 80 glass pixels; 12 cap pixels, outline and alpha preserved; one UI undo and byte-identical MCP.')
  } else if (split) {
    const original = decode(Buffer.from(render.data,'base64'))
    const reds = new Map()
    for (let i=0;i<original.data.length;i+=4) {
      if (!original.data[i+3]) continue
      const rgb=original.data.subarray(i,i+3)
      if (rgb[0] > 175 && rgb[0] > rgb[1] + 50) {
        const key=hex(rgb)
        reds.set(key,(reds.get(key)??0)+1)
      }
    }
    const from=[...reds].sort((a,b)=>b[1]-a[1])[0][0]
    const { style } = await call('style.get',{})
    const to=['#519142', ...style.palette].find(ink=>style.palette.includes(ink) &&
      !first.result.metrics.paletteUsed.includes(ink) && parseInt(ink.slice(3,5),16)>parseInt(ink.slice(1,3),16))
    assert.ok(to && from)
    const selected = committed.result.asset.layers.find(l=>l.name==='Source '+from)
    assert.ok(selected)
    await page.locator('[data-layer="'+selected.id+'"]').click()
    const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
    await button('Layer actions').click()
    await button('Replace a color in this layer').click()
    await dialog.getByLabel('Current color').fill(from)
    await dialog.locator('[name=to]').selectOption(to)
    await button('Apply',dialog).click()
    await dialog.waitFor({state:'hidden'})
    const edited=decode(Buffer.from((await call('render.preview',{assetId})).data,'base64'))
    let changed=0
    for (let i=0;i<original.data.length;i+=4) {
      const before=original.data.subarray(i,i+4), after=edited.data.subarray(i,i+4)
      if (before[3] && hex(before)===from) {
        changed++
        assert.equal(hex(after),to)
        assert.equal(after[3],before[3])
      } else assert.deepEqual(after,before)
    }
    assert.ok(changed>0)
    const sheet=bitmap(64,32)
    blit(sheet,original,0,0)
    blit(sheet,edited,32,0)
    writeFileSync(join(dir,'Reng-qatlari-evvel-sonra.png'),png(resize(sheet,320,160)))
    const finalPNG=Buffer.from((await call('export.asset',{assetId,format:'png'})).data,'base64')
    assert.deepEqual(decode(finalPNG),edited)
    writeFileSync(join(dir,'copper-potion-recolored.png'),finalPNG)
    const changedProject=await call('project.export_file',{})
    writeFileSync(join(dir,'copper-potion-recolored.spriteforge'),Buffer.from(changedProject.data,'base64'))
    console.log('PALETTE_LAYERS_OK: '+first.result.metrics.layerCount+' independent layers; changed '+changed+' pixels of '+from+' to '+to)
  }
  assert.deepEqual(failures, [])
  console.log('REFERENCE_IMPORT_OK: browser and compact MCP produce the exact same PNG; read-only preview → one editable draft.')
} finally {
  await mcp.close()
  await browser?.close()
  await server.stop()
  console.log(dir)
}
