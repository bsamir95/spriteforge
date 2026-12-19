import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { decode } from '../../../core/raster.js'
import { courtGrid, makeTextures } from './materials.js'

const temp = await mkdtemp(join(tmpdir(), 'spriteforge-court-mcp-'))
const client = new Client({ name: 'editable-terrain-scene-proof', version: '1' })
const b64 = bytes => bytes.toString('base64')
const parse = bytes => JSON.parse(Buffer.from(bytes).toString('utf8'))
try {
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: ['mcp.js','--compact'],
    env: { ...process.env, SPRITEFORGE_DB: join(temp, 'court.sqlite') },
  }))
  async function call(tool, args={}) {
    const res = await client.callTool({ name: 'system.invoke', arguments: { tool, args } })
    assert.ok(!res.isError && res.structuredContent?.ok, tool + ': ' + JSON.stringify(res.structuredContent?.error))
    return { ...res.structuredContent.result, image: res.content.find(item => item.type === 'image')?.data }
  }
  const { foreground, background, prop } = makeTextures()
  for (const [id, bytes] of [['quay-terracotta',foreground], ['quay-gravel',background]]) {
    await call('asset.create', { id, name: id, width: 32, height: 32 })
    await call('canvas.write_region', { assetId: id, x: 0, y: 0, width: 32, height: 32, rgba: b64(decode(bytes).data) })
  }
  const draft = {
    baseTiles: { foregroundAssetId: 'quay-terracotta', backgroundAssetId: 'quay-gravel', variants: true },
    grid: courtGrid,
  }
  const prepared = await call('tileset.preview', draft)
  assert.equal(prepared.validation.status, 'Passed')
  assert.equal(prepared.tileset.authored.assignments.length, 47)
  assert.ok(prepared.image)
  const { assetId: mapId } = await call('tileset.save', { ...draft, name: 'Harbor Court terrain' })
  // Continue with a real map editing tool, not only the supplied sample grid.
  await call('tilemap.paint', { assetId: mapId, points: [[7,4],[7,3]], terrain: 1, continuous: true })
  const updated = await call('tileset.preview', { assetId: mapId })
  assert.equal(updated.map.grid[3][7], '1')
  assert.equal(updated.map.grid[4][7], '1')
  assert.notEqual(updated.map.sha256.rgba, prepared.map.sha256.rgba)
  const { assetId: propId } = await call('image.import', { name: 'Harbor tree', png: b64(prop), category: 'Decor' })
  const scene = { mapId, spawn: [2,5], blocked: [[15,4],[15,5]], props: [
    { assetId: propId, x: 224, y: 144, collision: { width: 14, height: 12 } },
  ] }
  const draftScene = await call('scene.stage.preview', { scene })
  const saved = await call('scene.stage.save', { scene, name: 'Harbor Court MCP' })
  const reopened = await call('scene.stage.preview', { assetId: saved.assetId })
  assert.deepEqual(reopened.scene, scene)
  assert.equal(draftScene.image, reopened.image)
  const exported = await call('scene.stage.export', { assetId: saved.assetId })
  assert.equal(exported.terrainMode, 'tilemap')
  const archive = Buffer.from(exported.data, 'base64'), files = unzipSync(archive)
  const meta = parse(files['scene.json'])
  assert.equal(meta.terrainMode, 'tilemap')
  assert.deepEqual(meta.spawn, scene.spawn)
  assert.deepEqual(meta.blocked, scene.blocked)
  assert.deepEqual(meta.props.map(({ x, y, collision })=>({x,y,collision})),
    scene.props.map(({ x, y, collision })=>({x,y,collision})))
  assert.deepEqual(parse(files['map.json']), updated.map)
  assert.deepEqual(parse(files['tileset.json']), updated.tileset)
  assert.equal(b64(Buffer.from(files['preview.png'])), reopened.image)
  assert.equal(b64(Buffer.from(files['terrain.png'])), updated.image)
  assert.ok(files['terrain-editable.tres']?.length && files['terrain-editable.tscn']?.length)
  const output = process.argv[2] || 'output/editable-terrain-scene'
  await mkdir(output,{ recursive:true })
  for (const [name, data] of [['harbor-court-mcp.zip', archive], ['harbor-court-mcp-preview.png', files['preview.png']],
    ['quay-terracotta.png', foreground],['quay-gravel.png', background],['quay-tree.png', prop]])
    await writeFile(join(output,name), data)
  console.log('Real MCP stdio: painted two 32px inputs, generated 47 masks, edited grid, saved/reopened anchors and blockers, and exported an exact editable Godot package.')
} finally {
  await client.close()
  await rm(temp, { recursive: true, force: true })
}
