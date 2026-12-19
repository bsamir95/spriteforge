import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { brickPair } from './brick.js'
import { png, set } from '../../../core/raster.js'

const temp = await mkdtemp(join(tmpdir(),'spriteforge-base-tiles-'))
const client = new Client({ name: 'base-tiles-smoke', version: '1' })
try {
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: ['mcp.js','--compact'],
    env: { ...process.env, SPRITEFORGE_DB: join(temp,'demo.sqlite') },
  }))
  async function call(tool,args={}) {
    const res = await client.callTool({name:'system.invoke', arguments:{tool,args}})
    assert.ok(!res.isError && res.structuredContent?.ok, JSON.stringify(res.structuredContent?.error))
    return { ...res.structuredContent.result,
      image: res.content.find(item => item.type === 'image')?.data }
  }
  const { foreground, background, baseTiles } = brickPair()
  const enhanced = process.argv.includes('--repair-and-vary')
  if (enhanced) {
    set(foreground,31,10,[242,183,111,255])
    set(foreground,19,31,[242,183,111,255])
    baseTiles.foregroundPng = png(foreground).toString('base64')
  }
  const options = enhanced ? { repairEdges:true, variants:true } : {}
  // Create and draw both source assets through MCP, with no image imports.
  for (const [id, tile] of [['demo-brick', foreground],['demo-dirt',background]]) {
    await call('asset.create',{id,name:id,width:32,height:32})
    await call('canvas.write_region',{assetId:id,x:0,y:0,width:32,height:32,rgba:tile.data.toString('base64')})
  }
  const args = {baseTiles:{foregroundAssetId:'demo-brick',backgroundAssetId:'demo-dirt',...options}}
  const preview = await call('tileset.preview',args)
  assert.equal(preview.validation.status,'Passed')
  assert.equal(preview.tileset.authored.assignments.length,47)
  assert.ok(preview.image)
  if (enhanced) {
    assert.equal(preview.baseTileRepair.foreground.changedPixels,2)
    assert.equal(preview.baseTileRepair.background.changedPixels,0)
    assert.equal(preview.tileset.authored.variants.length,6)
  }
  const fromPng = await call('tileset.preview',{baseTiles:{...baseTiles,...options}})
  assert.equal(fromPng.image,preview.image)
  assert.equal(fromPng.sourceAtlasData,preview.sourceAtlasData)
  const saved = await call('tileset.save',{...args,name:'Brick and earth'})
  const exported = await call('tileset.export',{assetId:saved.assetId})
  const zip = Buffer.from(exported.data,'base64')
  const files = unzipSync(zip)
  assert.deepEqual(Buffer.from(files['preview.png']),Buffer.from(preview.image,'base64'))
  assert.deepEqual(Buffer.from(files['source-atlas.png']),Buffer.from(preview.sourceAtlasData,'base64'))
  const output = process.argv[2]
  if (output) {
    await mkdir(output,{recursive:true})
    await writeFile(join(output,'brick-and-earth.zip'),zip)
    await writeFile(join(output,'brick-and-earth-preview.png'),files['preview.png'])
    await writeFile(join(output,'brick-foreground.png'),Buffer.from(baseTiles.foregroundPng,'base64'))
    await writeFile(join(output,'earth-background.png'),Buffer.from(baseTiles.backgroundPng,'base64'))
    if (enhanced) await writeFile(join(output,'brick-foreground-repaired.png'),Buffer.from(preview.baseTileRepair.foreground.afterPng,'base64'))
  }
  console.log('MCP stdio: created and drew both 32px tiles, generated all 47 masks, previewed, saved, and exported the same map.' + (enhanced ? ' Repaired 2 edge pixels and kept 6 alternate tiles.' : ''))
} finally {
  await client.close()
  await rm(temp,{recursive:true,force:true})
}
