import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { flatPotionReference, referenceCutout } from '../tests/fixtures/reference-cutout.js'

const output = resolve('output')
mkdirSync(output, { recursive: true })
const dir = mkdtempSync(join(output, 'reference-import-'))
const database = join(dir, 'studio.sqlite')
const server = await testServer(database)
const mcp = new Client({ name: 'reference-import-proof', version: '1' })
let browser
try {
  const flat = process.argv.includes('--flat-edge')
  const input = flat ? flatPotionReference() : referenceCutout()
  const inputFile = join(dir, flat ? 'original-solid-background-potion.png' : 'original-synthetic-lantern.png')
  writeFileSync(inputFile, input)
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'],
    env: { ...process.env, SPRITEFORGE_DB: database } }))
  const remote = await mcp.callTool({ name: 'system.invoke', arguments: {
    tool: 'reference.prepare_preview', args: { data: input.toString('base64'), ...(flat ? { background:'flat-edge' } : {}) },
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
  await page.getByRole('button', { name: 'Prepare reference PNG', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const save = dialog.getByRole('button', { name: 'Save editable sprite', exact: true })
  assert.equal(await save.isEnabled(), false)
  await dialog.getByLabel('Reference PNG file').setInputFiles(inputFile)
  await dialog.getByLabel('Asset name').fill(flat ? 'Copper potion from PNG' : 'Woodland lantern from PNG')
  if (flat) {
    await dialog.locator('[name=background]').selectOption('flat-edge')
    await dialog.getByLabel('Edge tolerance').fill('12')
  }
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
  writeFileSync(join(dir, flat ? 'copper-potion-32.png' : 'woodland-lantern-32.png'), Buffer.from(render.data, 'base64'))
  const portable = await call('project.export_file', {})
  writeFileSync(join(dir, flat ? 'copper-potion.spriteforge' : 'woodland-lantern.spriteforge'), Buffer.from(portable.data, 'base64'))
  assert.deepEqual(failures, [])
  console.log('REFERENCE_IMPORT_OK: browser and compact MCP produce the exact same PNG; read-only preview → one editable draft.')
} finally {
  await mcp.close()
  await browser?.close()
  await server.stop()
  console.log(dir)
}
