import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap, decode, png, set } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'

test('vision packet and label review have exact CLI SDK REST and MCP parity', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'spriteforge-vision-surface-'))
  const database = join(dir, 'vision-parity.sqlite')
  const env = { ...process.env, SPRITEFORGE_DB: database }
  const sdk = studio({ database })
  const client = new Client({ name:'vision-parity', version:'1' })
  let server
  t.after(async () => {
    await client.close()
    await server?.stop()
    sdk.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const { id: projectId } = (await sdk.call('project.create', {name:'Invisible mask parity'})).result
  const run = (tool,args) => sdk.call(tool,{projectId,...args})
  const img=bitmap(37,19)
  for(let y=2;y<11;y++) for(let x=1;x<13;x++) set(img,x,y,[36,72,148,x===1?127:x===2?128:255])
  for(let y=3;y<15;y++) for(let x=17;x<32;x++) set(img,x,y,[168,152,40,255])
  const source=png(img).toString('base64')
  const {asset}=(await run('image.import',{name:'Odd aspect and fringe',png:source})).result
  const args={assetId:asset.id,layerId:asset.layers[0].id}
  const calls = {
    sdk:run,
    cli:(tool,args)=> {
      const v=spawnSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...args})],{encoding:'utf8',env,maxBuffer:16_000_000})
      assert.equal(v.status,0,v.stderr||v.stdout)
      return JSON.parse(v.stdout)
    },
    rest:async(tool,args)=> {
      const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args:{projectId,...args}})})
      assert.equal(response.status,200)
      return response.json()
    },
    mcp:async(tool,args)=> {
      const {expectedVersion,...rest}=args
      const result=await client.callTool({name:'system.invoke',arguments:{projectId,
        ...(expectedVersion===undefined?{}:{expectedVersion}),tool,args:rest}})
      assert.ok(!result.isError,JSON.stringify(result.structuredContent?.error))
      return { ...result.structuredContent, result:{...result.structuredContent.result,
        data:result.content.find(p=>p.type==='image').data} }
    },
  }
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const packet=await run('material_regions.analysis_packet',args)
  assert.deepEqual(packet.result.regions.map(r=>r.pixels),[180,99])
  const tile=decode(Buffer.from(packet.result.data,'base64'))
  assert.deepEqual([tile.w,tile.h],[492,87])
  const labelArgs={...args,fingerprint:packet.result.fingerprint,expectedVersion:packet.version,
    labels:[{number:1,material:'wood',component:'Ağacın şüası'}]}
  const preview=await run('material_regions.review_labels',labelArgs)
  assert.equal(preview.result.assigned,1)
  assert.equal(preview.result.regions[1].material,'unknown')
  for(const [origin,invoke] of Object.entries(calls)){
    const p=await invoke('material_regions.analysis_packet',args)
    assert.equal(p.version,packet.version,origin)
    assert.deepEqual(p.result,packet.result,origin)
    const r=await invoke('material_regions.review_labels',labelArgs)
    assert.equal(r.version,packet.version,origin)
    assert.deepEqual(r.result,preview.result,origin)
  }
  const after=(await run('render.preview',{assetId:asset.id})).result.data
  assert.equal(after,source)
  assert.equal((await run('asset.inspect',{assetId:asset.id})).result.asset.hasSelection,false)
  const invalid=[
    [{number:0,material:'wood'}],
    [{number:3,material:'wood'}],
    [{number:1,material:'invented'}],
    [{number:1,material:'wood',component:'x'.repeat(49)}],
    [{number:1,material:'wood',assetId:asset.id}],
    [{number:1,material:'wood'},{number:1,material:'glass'}],
  ]
  for(const labels of invalid){
    const body={...labelArgs,projectId,labels}
    const bad=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({tool:'material_regions.review_labels',args:body})})
    assert.equal(bad.status,400)
    assert.equal((await bad.json()).ok,false)
  }
  const unchanged=await run('material_regions.analysis_packet',args)
  assert.deepEqual(unchanged.result,packet.result)
  assert.equal(unchanged.version,packet.version)
  await run('selection.create_mask',{assetId:asset.id,mode:'alpha'})
  const stale=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool:'material_regions.review_labels',args:{projectId,...labelArgs}})})
  assert.equal(stale.status,409)
})
