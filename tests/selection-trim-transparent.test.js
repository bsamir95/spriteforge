import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from '../scripts/test-server.js'
import { studio } from '../sdk.js'
import { decode, get } from '../core/raster.js'

test('trim selection by composite alpha on the requested frame, with one Undo and explicit empty result',async t=>{
  const sdk=studio({database:':memory:'})
  t.after(()=>sdk.close())
  const {result:{assetId,asset}}=await sdk.call('asset.create',{name:'Trim',width:8,height:8})
  const layerId=asset.layers[0].id
  const act=(tool,args={})=>sdk.call(tool,{assetId,...args})
  const paint=(x,y,frame,color)=>act('draw.stroke',{layerId,frame,kind:'rectangle',filled:true,color,points:[[x,y],[x,y]]})
  await paint(1,1,0,'#654c2580')
  await act('timeline.frame',{index:0,action:'duplicate'})
  await paint(2,1,1,'#443322')
  const image=async(frame,selection=false)=>(await act('render.preview',{frame,selection})).result.data
  async function exact(points){
    const data=decode(Buffer.from(await image(0,true),'base64'))
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)
      assert.equal(get(data,x,y)[3],points.some(([u,v])=>x===u&&y===v)?255:0)
  }
  const trim=(frame)=>act('selection.trim_transparent',frame===undefined?{}:{frame})
  await assert.rejects(trim(),/Create a selection first/)
  const original=[await image(0),await image(1)]
  await act('selection.create_mask',{mode:'rectangle',x:0,y:0,width:8,height:8})
  const result=await trim(1)
  assert.deepEqual([result.result.frame,result.result.removedPixels,result.result.retainedPixels],[1,62,2])
  await exact([[1,1],[2,1]])
  await assert.rejects(trim(1),/No fully transparent pixels/)
  assert.equal((await sdk.call('workspace.inspect')).version,result.version)
  await sdk.call('history.undo')
  assert.equal((await trim()).result.retainedPixels,1)
  await exact([[1,1]])
  await act('selection.create_mask',{mode:'rectangle',x:7,y:7,width:1,height:1})
  assert.equal((await trim()).result.retainedPixels,0)
  await exact([])
  assert.equal((await act('asset.inspect')).result.asset.hasSelection,true)
  assert.deepEqual([await image(0),await image(1)],original)
})

test('CLI, REST, SDK and compact lean MCP trim the same mask and undo without changing art', async t => {
  const dir=mkdtempSync(join(tmpdir(),'spriteforge-trim-parity-'))
  const database=join(dir,'state.sqlite')
  const sdk=studio({database})
  const projectId=(await sdk.call('project.create',{name:'Selection trim parity'})).result.id
  const env={...process.env,SPRITEFORGE_DB:database}
  const client=new Client({name:'trim-parity',version:'1'})
  let server
  t.after(async()=>{
    await client.close()
    await server?.stop()
    sdk.close()
    rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
  })
  const direct=(tool,args)=>sdk.call(tool,{projectId,...args})
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const surfaces={
    SDK:direct,
    CLI:(tool,args)=>JSON.parse(execFileSync(process.execPath,
      ['cli.js',tool,JSON.stringify({projectId,...args})],{encoding:'utf8',env})),
    REST:async(tool,args)=>{
      const response=await fetch(server.url+'/api/call',{method:'POST',
        headers:{'content-type':'application/json'},body:JSON.stringify({tool,args:{projectId,...args}})})
      assert.equal(response.status,200)
      return response.json()
    },
    MCP:async(tool,args)=>{
      const {expectedVersion,...rest}=args
      const r=await client.callTool({name:'system.invoke',arguments:{tool,projectId,expectedVersion,args:rest}})
      assert.equal(r.isError??false,false,JSON.stringify(r.structuredContent))
      return r.structuredContent
    },
  }
  let expectedMask
  for(const [name,invoke] of Object.entries(surfaces)){
    const {result:{assetId,asset}}=await direct('asset.create',{name,width:8,height:8})
    const call=(tool,args={})=>direct(tool,{assetId,...args})
    const paint=(frame,x,y,color)=>call('draw.stroke',{layerId:asset.layers[0].id,frame,
      kind:'rectangle',filled:true,color,points:[[x,y],[x,y]]})
    await paint(0,1,1,'#654c2501')
    await call('timeline.frame',{index:0,action:'duplicate'})
    await paint(1,2,1,'#443322')
    const preview=async(frame,selection=false)=>(await call('render.preview',{frame,selection})).result.data
    const art=[await preview(0),await preview(1)]
    const {version}=await call('selection.create_mask',{mode:'rectangle',x:0,y:0,width:8,height:8})
    const originalMask=await preview(0,true)
    const trimmed=await invoke('selection.trim_transparent',{assetId,frame:1,expectedVersion:version})
    assert.equal(trimmed.ok,true,name)
    assert.equal(trimmed.version,version+1,name)
    assert.deepEqual([trimmed.result.frame,trimmed.result.removedPixels,trimmed.result.retainedPixels],[1,62,2],name)
    const mask=await preview(0,true)
    const raster=decode(Buffer.from(mask,'base64'))
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)
      assert.equal(get(raster,x,y)[3],y===1&&(x===1||x===2)?255:0,name)
    expectedMask??=mask
    assert.equal(mask,expectedMask,name)
    assert.deepEqual([await preview(0),await preview(1)],art,name)
    const undo=await invoke('history.undo',{expectedVersion:trimmed.version})
    assert.equal(undo.ok,true,name)
    assert.equal(await preview(0,true),originalMask,name)
    assert.deepEqual([await preview(0),await preview(1)],art,name)
  }
})
