import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'

const dir=await mkdtemp(join(tmpdir(),'spriteforge-reference-draft-'))
const database=join(dir,'proof.sqlite')
const server=await testServer(database)
const sdk=studio({database})
const client=new Client({name:'reference-draft-parity',version:'1'})
const env={...process.env,SPRITEFORGE_DB:database}
const draw=(b,x,y,w,h,ink)=>{
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(b,i,j,color(ink))
}
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {id:projectId}=(await sdk.call('project.create',{name:'Draft refinement transport proof'})).result
  const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
  const input=bitmap(24,24)
  draw(input,4,5,6,6,'#9e462f')
  draw(input,10,5,4,6,'#2d7e8b') // intentionally different color on the same visible connected side
  draw(input,18,15,4,4,'#aa824a') // separated, protected accent outside the selected part
  const {assetId,asset}=(await run('image.import',{name:'Adjacent clamped colors',png:png(input).toString('base64')})).result
  const layerId=asset.layers[0].id
  await run('selection.create_mask',{assetId,mode:'rectangle',x:18,y:15,width:4,height:4})
  await run('protected_regions.save',{assetId,name:'Keep isolated accent'})
  const previous=(await run('render.preview',{assetId,selection:true})).result.data
  const original=(await run('render.preview',{assetId})).result.data
  const tool='reference_part.preview', seed={assetId,layerId,x:5,y:7}
  const calls=async(tool,args)=>await client.callTool({name:'system.invoke',arguments:{projectId,tool,args}})
  const base=await run(tool,seed)
  assert.equal(base.result.candidate.pixels,36)
  const args={...seed,corrections:[
    {mode:'add',points:rect(9,5,15,19)},
    {mode:'subtract',points:rect(6,6,3,2)},
  ]}
  const a=await run(tool,args)
  assert.equal(a.result.status,'candidate',a.result.reason)
  assert.equal(a.result.candidate.pixels,54)
  assert.equal(a.result.refinement.addedPixels,24)
  assert.equal(a.result.refinement.removedPixels,6)
  assert.ok(a.result.refinement.blockedPixels>=16)
  const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...args})],{env,encoding:'utf8'}))
  const rest=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool,args:{projectId,...args}})})).json()
  const remote=await calls(tool,args)
  assert.ok(cli.ok&&rest.ok)
  assert.deepEqual(cli.result,a.result)
  assert.deepEqual(rest.result,a.result)
  assert.equal(remote.isError??false,false)
  assert.deepEqual(remote.content.filter(x=>x.type==='image').map(x=>x.data),[a.result.data,a.result.mask])
  assert.deepEqual(remote.structuredContent.result.refinement,a.result.refinement)
  assert.equal(remote.structuredContent.result.fingerprint,a.result.fingerprint)
  assert.equal((await run('render.preview',{assetId,selection:true})).result.data,previous)
  assert.equal((await run('workspace.inspect')).version,a.version)
  await assert.rejects(run('reference_part.select',{...seed,fingerprint:a.result.fingerprint,expectedVersion:a.version}),
    e=>e.code==='CONFLICT')
  const committed=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'reference_part.select',
    args:{...args,fingerprint:a.result.fingerprint},expectedVersion:a.version}})
  assert.equal(committed.isError??false,false,JSON.stringify(committed.structuredContent?.error))
  assert.equal(committed.structuredContent.version,a.version+1)
  const final=(await run('render.preview',{assetId,selection:true})).result.data
  assert.equal(final,a.result.mask)
  const img=decode(Buffer.from(final,'base64'))
  assert.equal(get(img,12,7)[3],255)
  assert.equal(get(img,7,7)[3],0)
  assert.equal(get(img,19,16)[3],0)
  assert.equal((await run('render.preview',{assetId})).result.data,original)
  assert.equal((await run('protected_regions.list',{assetId})).result.regions[0].pixels,16)
  await run('history.undo')
  assert.equal((await run('render.preview',{assetId,selection:true})).result.data,previous)
  assert.equal((await run('render.preview',{assetId})).result.data,original)
  console.log('Preview corrections: 24 added, 6 removed, protected area unchanged. SDK/CLI/REST/compact lean MCP exact. Stale recipe rejected. One write and one Undo.')
}finally{
  await client.close();sdk.close();await server.stop();await rm(dir,{force:true,recursive:true})
}
