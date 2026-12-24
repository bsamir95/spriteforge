import assert from 'node:assert/strict'
import test from 'node:test'
import { z, list, tools } from '../core/index.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const bytes = value => Buffer.byteLength(JSON.stringify(value))

test('lazy discovery preserves every validated input contract and caches materialized schemas', () => {
  for (const info of list()) {
    const contract = tools.get(info.name)
    const expected = z.toJSONSchema(contract.schema, { target: 'draft-7', io: 'input' })
    delete expected.$schema
    expected.examples = info.inputSchema.examples
    assert.deepEqual(info.inputSchema, expected, info.name)
    assert.strictEqual(info.inputSchema, info.inputSchema, info.name)
  }
})

test('actual compact MCP discovery stays within 64 KiB and every other tool remains discoverable', async () => {
  const client = new Client({ name: 'discovery-budget', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath,
    args: ['mcp.js', '--compact', '--lean'], env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  try {
    const compact = (await client.listTools()).tools
    assert.ok(bytes(compact) <= 64 * 1024, `compact catalog: ${bytes(compact)} bytes`)
    assert.ok(compact.length <= 24, `compact catalog: ${compact.length} tools`)
    const full = list()
    for (const info of compact) assert.deepEqual(info, full.find(item => item.name === info.name), info.name)
    const discovered = []
    for (let offset = 0; offset !== null;) {
      const reply = await client.callTool({ name: 'system.search', arguments: { offset, limit: 120 } })
      assert.equal(reply.structuredContent.ok, true)
      const { tools, next } = reply.structuredContent.result
      discovered.push(...tools.map(tool => tool.name))
      offset = next
    }
    assert.deepEqual(discovered.sort(), full.map(tool => tool.name).sort())
    const described = await client.callTool({ name: 'system.describe', arguments: { tool: 'asset.create' } })
    assert.deepEqual(described.structuredContent.result.inputSchema, full.find(tool => tool.name === 'asset.create').inputSchema)
    console.log(`Compact discovery: ${compact.length} tools, ${bytes(compact)} bytes; full: ${full.length} tools, ${bytes(full)} bytes`)
  } finally { await client.close() }
})
