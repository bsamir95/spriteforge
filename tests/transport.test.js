import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { testServer } from '../scripts/test-server.js'
const run=promisify(execFile)
const REQUEST=60000, STARTUP=90000
const requestOptions={timeout:REQUEST}
const boundedFetch=(url,options={})=>fetch(url,{...options,signal:AbortSignal.timeout(REQUEST)})
const phase=async(t,name,task)=>{
  const started=Date.now()
  try{return await task()}
  catch(error){throw new Error('Transport phase failed: '+name+' — '+error.message,{cause:error})}
  finally{t.diagnostic(name+': '+(Date.now()-started)+'ms')}
}

test(
  'CLI, REST and MCP stdio share one database, schemas, image results and errors',
  { timeout: 240000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'sf-'))
    t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay:100 }))
    let env = {
      ...process.env,
      SPRITEFORGE_DB: join(dir, 'test.sqlite'),
    }
    const r=await phase(t,'CLI create tree',()=>run(process.execPath,['cli.js','generator.create_tree','{"seed":12}'],{env,timeout:STARTUP,maxBuffer:8*1024*1024}))
    const parsed=JSON.parse(r.stdout)
    assert.ok(parsed.ok,parsed.error?.message)
    const {assetId}=parsed.result
    const server=await phase(t,'REST ready',()=>testServer(env.SPRITEFORGE_DB,['server.js'],{startupTimeout:STARTUP}))
    let client = new Client({ name: 'tests', version: '1' })
    try {
      const url = server.url + '/api/'
      let res = await phase(t,'REST asset edit',()=>boundedFetch(url + 'call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: 'asset.update', args: { assetId, patch: { name: 'Transport test' } } }),
      }))
      assert.equal(res.status, 200)
      const all=await phase(t,'REST tool list',async()=>(await boundedFetch(url+'tools')).json())
      await phase(t,'MCP handshake',()=>client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js'],env}),{timeout:STARTUP}))
      const {tools}=await phase(t,'MCP tool list',()=>client.listTools(undefined,requestOptions))
      assert.deepEqual(
        tools.map((t) => t.name),
        all.map((t) => t.name),
      )
      const inspected=await phase(t,'MCP inspect',()=>client.callTool({name:'asset.inspect',arguments:{assetId}},undefined,requestOptions))
      assert.equal(inspected.structuredContent.result.asset.name, 'Transport test')
      const preview=await phase(t,'MCP preview',()=>client.callTool({name:'render.preview',arguments:{assetId}},undefined,requestOptions))
      const image = preview.content.find((c) => c.type === 'image')
      assert.equal(image.mimeType, 'image/png')
      const resources=await client.listResources(undefined,requestOptions)
      const uri = resources.resources.find((r) => r.name === 'Transport test').uri
      assert.equal((await client.readResource({ uri },requestOptions)).contents[0].blob, image.data)
      let bad=await client.callTool({name:'draw.set_pixel',arguments:{assetId,x:0,y:'bad'}},undefined,requestOptions)
      assert.ok(bad.isError)
      assert.equal(bad.structuredContent.error.code, 'VALIDATION')
      assert.equal(
        (await boundedFetch(url + 'tools', { headers: { origin: 'https://invalid.example' } })).status,
        403,
      )
    } finally {
      // Close both children even if one cleanup fails; the test must
      // not leave live DB handles for temporary-directory cleanup.
      const stopped=await Promise.allSettled([client.close(),server.stop()])
      assert.ok(stopped.every(x=>x.status==='fulfilled'),stopped.map(x=>x.reason?.message).filter(Boolean).join('; '))
    }
  },
)

test('CLI serve exposes the editor, fonts, icons and version on the assigned port', {timeout:180000}, async () => {
  const server = await testServer(':memory:', ['cli.js', 'serve'],{startupTimeout:STARTUP})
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
        const res = await boundedFetch(server.url + path)
        assert.equal(res.status, 200, path)
        assert.ok((await res.arrayBuffer()).byteLength > 100, path)
      }),
    )
    const { default: pkg } = await import('../package.json', { with: { type: 'json' } })
    const res = await boundedFetch(server.url + '/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'system.capabilities' }),
    })
    assert.equal((await res.json()).result.version, pkg.version)
  } finally {
    await server.stop()
  }
})

test('compact MCP creates the same editable character workflow with a real PNG preview', {timeout:240000}, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-character-'))
  const client = new Client({ name: 'character-workflow', version: '1' })
  t.after(async () => {
    await client.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const env = { ...process.env, SPRITEFORGE_DB: join(dir, 'test.sqlite') }
  await phase(t,'Compact MCP handshake',()=>client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact'],env}),{timeout:STARTUP}))
  const {tools}=await client.listTools(undefined,requestOptions)
  const dirs = ['down', 'left', 'right', 'up']
  const args = { name: 'MCP artist', views: Object.fromEntries(dirs.map((dir) => [dir, { kind: 'blank' }])) }
  const call=(name,arguments_)=>phase(t,'Compact MCP '+name,()=>client.callTool({name,arguments:arguments_},undefined,requestOptions))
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

test('test server startup failure is bounded and teardown is idempotent', {timeout:120000}, async()=>{
  // A real child which never reports its listening URL must fail rather
  // than wait indefinitely for readiness. testServer awaits its pipe close.
  await assert.rejects(()=>testServer(':memory:',['-e','setInterval(()=>{},1000)'],{
    startupTimeout:500,shutdownTimeout:2000,
  }),/Studio startup exceeded 500ms/)
  const server=await testServer(':memory:',['server.js'],{startupTimeout:STARTUP})
  await Promise.all([server.stop(),server.stop()])
})
