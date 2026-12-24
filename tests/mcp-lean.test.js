import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { responseProfileKey } from '../core/mcp-response.js'

const bytes = (value) => Buffer.byteLength(JSON.stringify(value))
const images = (response) => response.content.filter(item => item.type === 'image')
const full = { [responseProfileKey]: 'full' }

async function client(...flags) {
  const c = new Client({ name: 'lean-mcp-test', version: '1.0' })
  await c.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', ...flags],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  return c
}

test('actual stdio lean summaries remove repeated rig frames and atlasData without losing IDs or images', async () => {
  const normal = await client()
  const lean = await client('--lean')
  try {
    const create = { name: 'system.invoke', arguments: { tool: 'generator.create_character',
      args: { character: 'forest-traveler', motion: 'modular-study', facing: 'all', actionPack: 'extended' } } }
    const base = await normal.callTool(create)
    const out = await lean.callTool(create)
    for (const all of [base, out]) {
      assert.equal(all.structuredContent.ok, true, JSON.stringify(all.structuredContent.error))
      assert.equal(images(all).length, 1)
    }
    const meta = out.structuredContent
    assert.equal(meta.responseProfile, 'lean')
    assert.ok(meta.operationId && meta.version)
    assert.equal(meta.result.assets.length, 4)
    assert.match(meta.detailOmitted.join(' '), /asset.inspect/)
    assert.equal(images(base)[0].data, images(out)[0].data)
    assert.deepEqual(Object.values(meta.result.directionSet.members), meta.result.assets.map(a => a.id))
    assert.ok(meta.result.assets.every(a => !('frames' in a) && a.frameCount > 1))
    assert.ok(bytes(meta) < 50_000)
    assert.ok(bytes(out) < bytes(base) / 4)
    const read = await lean.callTool({ name: 'asset.inspect', arguments: { assetId: meta.result.assetId } })
    assert.equal(read.structuredContent.result.asset.frames.length, meta.result.asset.frameCount)
    const req = { name: 'system.invoke', arguments: { tool: 'tileset.preview', args: {} } }
    const simple = await lean.callTool(req)
    const detailed = await lean.callTool({ ...req, _meta: full })
    assert.equal(images(simple).length, 1)
    assert.equal(images(simple)[0].data, images(detailed)[0].data)
    assert.equal(simple.structuredContent.result.atlasData, undefined)
    assert.ok(detailed.structuredContent.result.atlasData.length > 10_000)
    assert.deepEqual(simple.structuredContent.result.validation, detailed.structuredContent.result.validation)
    assert.ok(bytes(simple) < bytes(detailed))
    console.log('Directions bytes default / lean wire / lean structured:', bytes(base), bytes(out), bytes(meta))
    console.log('Tileset bytes default / lean wire / lean structured:', bytes(detailed), bytes(simple), bytes(simple.structuredContent))
  } finally { await normal.close(); await lean.close() }
})

test('lean preserves downloadable ZIP bytes and full structured errors', async () => {
  const lean = await client('--lean')
  try {
    const request = { name: 'system.invoke', arguments: { tool: 'tileset.export', args: {} } }
    const a = await lean.callTool(request)
    const b = await lean.callTool({ ...request, _meta: full })
    assert.equal(a.structuredContent.result.data, b.structuredContent.result.data)
    const zip = unzipSync(Buffer.from(a.structuredContent.result.data, 'base64'))
    assert.ok(zip['atlas.png'] && zip['map.json'])
    assert.ok(!a.content[0].text.includes(a.structuredContent.result.data.slice(0, 200)))
    const err = await lean.callTool({ name: 'render.preview', arguments: { assetId: 'no-such-asset' } })
    assert.equal(err.isError, true)
    assert.equal(err.structuredContent.error.code, 'NOT_FOUND')
    assert.deepEqual(JSON.parse(err.content[0].text).error, err.structuredContent.error)
  } finally { await lean.close() }
})

test('lean selected editable project export keeps exact archive once and exposes compact selection counts', async () => {
  const lean=await client('--lean')
  try{
    const invoke=(tool,args={})=>lean.callTool({name:'system.invoke',arguments:{tool,args}})
    const create=await invoke('asset.create',{name:'Selection export test',width:8,height:8})
    assert.ok(create.structuredContent.ok)
    const assetId=create.structuredContent.result.assetId
    assert.ok(assetId)
    const before=await invoke('workspace.brief',{})
    const req={name:'system.invoke',arguments:{tool:'project.export_file',args:{assetIds:[assetId]}}}
    const response=await lean.callTool(req),fullResponse=await lean.callTool({...req,_meta:full})
    assert.ok(response.structuredContent.ok)
    assert.equal(response.structuredContent.result.data,fullResponse.structuredContent.result.data)
    const {data,selection}=response.structuredContent.result
    const portable=JSON.parse(Buffer.from(data,'base64'))
    assert.deepEqual(Object.keys(portable.project.assets),[assetId])
    assert.equal(selection.portableBytes,Buffer.from(data,'base64').length)
    const summary=JSON.parse(response.content[0].text).result.selection
    assert.deepEqual(summary,{
      selectedCount:selection.selectedCount,retainedCount:selection.retainedCount,
      omittedCount:selection.omittedCount,rawBytes:selection.rawBytes,portableBytes:selection.portableBytes,
    })
    assert.ok(!response.content[0].text.includes(data.slice(0,200)))
    assert.equal((await invoke('workspace.brief',{})).structuredContent.version,before.structuredContent.version)
  }finally{await lean.close()}
})
