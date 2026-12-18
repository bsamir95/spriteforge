import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { testServer } from '../scripts/test-server.js'
test(
  'CLI, REST and MCP stdio share one database, schemas, image results and errors',
  { timeout: 25000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'sf-'))
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
    let env = {
      ...process.env,
      SPRITEFORGE_DB: join(dir, 'test.sqlite'),
    }
    let r = spawnSync(process.execPath, ['cli.js', 'generator.create_tree', '{"seed":12}'], { env })
    assert.equal(r.status, 0, r.stderr.toString())
    const { assetId } = JSON.parse(r.stdout).result
    const server = await testServer(env.SPRITEFORGE_DB)
    let client = new Client({ name: 'tests', version: '1' })
    try {
      const url = server.url + '/api/'
      let res = await fetch(url + 'call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: 'asset.update', args: { assetId, patch: { name: 'Transport test' } } }),
      })
      assert.equal(res.status, 200)
      const all = await (await fetch(url + 'tools')).json()
      await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js'], env }))
      const { tools } = await client.listTools()
      assert.deepEqual(
        tools.map((t) => t.name),
        all.map((t) => t.name),
      )
      const inspected = await client.callTool({ name: 'asset.inspect', arguments: { assetId } })
      assert.equal(inspected.structuredContent.result.asset.name, 'Transport test')
      const preview = await client.callTool({ name: 'render.preview', arguments: { assetId } })
      const image = preview.content.find((c) => c.type === 'image')
      assert.equal(image.mimeType, 'image/png')
      const resources = await client.listResources()
      const uri = resources.resources.find((r) => r.name === 'Transport test').uri
      assert.equal((await client.readResource({ uri })).contents[0].blob, image.data)
      let bad = await client.callTool({ name: 'draw.set_pixel', arguments: { assetId, x: 0, y: 'bad' } })
      assert.ok(bad.isError)
      assert.equal(bad.structuredContent.error.code, 'VALIDATION')
      assert.equal(
        (await fetch(url + 'tools', { headers: { origin: 'https://invalid.example' } })).status,
        403,
      )
    } finally {
      await server.stop()
      await client.close()
    }
  },
)

test('CLI serve exposes the editor, fonts, icons and version on the assigned port', async () => {
  const server = await testServer(':memory:', ['cli.js', 'serve'])
  try {
    await Promise.all(
      [
        '/',
        '/icons.js',
        '/spriteforge.svg',
        '/touch-icon.png',
        '/inter.woff2',
        '/inter-cyrillic.woff2',
        '/inter-latin-ext.woff2',
        '/app.js',
        '/generator.js',
        '/preferences.css',
        '/locales.js',
      ].map(async (path) => {
        const res = await fetch(server.url + path)
        assert.equal(res.status, 200, path)
        assert.ok((await res.arrayBuffer()).byteLength > 100, path)
      }),
    )
    const { default: pkg } = await import('../package.json', { with: { type: 'json' } })
    const res = await fetch(server.url + '/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'system.capabilities' }),
    })
    assert.equal((await res.json()).result.version, pkg.version)
  } finally {
    await server.stop()
  }
})

test('compact MCP creates the same editable character workflow with a real PNG preview', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-character-'))
  const client = new Client({ name: 'character-workflow', version: '1' })
  t.after(async () => {
    await client.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const env = { ...process.env, SPRITEFORGE_DB: join(dir, 'test.sqlite') }
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'], env }))
  const { tools } = await client.listTools()
  const dirs = ['down', 'left', 'right', 'up']
  const args = { name: 'MCP artist', views: Object.fromEntries(dirs.map((dir) => [dir, { kind: 'blank' }])) }
  const call = (name, arguments_) => client.callTool({ name, arguments: arguments_ })
  assert.ok(tools.some(({ name }) => name === 'character.preview_direction_set'))
  const preview = await call('character.preview_direction_set', args)
  assert.ok(!preview.isError, JSON.stringify(preview.structuredContent))
  assert.equal(preview.content.find(({ type }) => type === 'image')?.mimeType, 'image/png')
  assert.deepEqual(preview.structuredContent.result.diagnostics.views.map(({ direction }) => direction), dirs)
  const created = await call('character.create_direction_set', { ...args, expectedVersion: preview.structuredContent.version })
  assert.ok(!created.isError, JSON.stringify(created.structuredContent))
  assert.deepEqual(Object.keys(created.structuredContent.result.directionSet.members), dirs)
  const stale = await call('character.create_direction_set', { ...args, expectedVersion: preview.structuredContent.version })
  assert.equal(stale.structuredContent.error.code, 'CONFLICT')
  assert.ok(tools.length < 20)
  const sheet = await call('system.invoke', { tool: 'character.export_direction_set', args: { assetId: created.structuredContent.result.assetId } })
  assert.ok(!sheet.isError, JSON.stringify(sheet.structuredContent))
  assert.equal(sheet.structuredContent.result.metadata.frames.length, 4)
})
