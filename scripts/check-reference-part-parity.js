import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp,readFile,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { decode,get } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'

// Synthetic transport fixture only, not representative art or an ML benchmark.
const dir=await mkdtemp(join(tmpdir(),'spriteforge-reference-part-'))
const database=join(dir,'proof.sqlite')
const server=await testServer(database)
const sdk=studio({database})
const client=new Client({name:'reference-part-parity',version:'1'})
const env={...process.env,SPRITEFORGE_DB:database}
try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {id:projectId}=(await sdk.call('project.create',{name:'Reference Part transport fixture'})).result
  const call=(tool,args={})=>sdk.call(tool,{projectId,...args})
  await call('style.update',{patch:{locked:false}})
  const {assetId,asset}=(await call('asset.create',{name:'Banded workpiece',width:28,height:24})).result
  const layerId=asset.layers[0].id
  for(const [points,color] of [
    [[[4,7],[8,14]],'#93392e'],
    [[[9,7],[13,14]],'#c95a43'],
    [[[14,7],[19,14]],'#338f99'],
    [[[21,9],[24,13]],'#93392e'],
  ])await call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,points,color})
  await call('selection.create_mask',{assetId,mode:'rectangle',x:21,y:9,width:4,height:5})
  await call('protected_regions.save',{assetId,name:'Detached latch'})
  const original=(await call('render.preview',{assetId})).result.data
  const selection=(await call('render.preview',{assetId,selection:true})).result.data
  const tool='reference_part.preview', args={assetId,layerId,x:5,y:9}
  const a=await call(tool,args)
  assert.equal(a.result.status,'candidate')
  assert.equal(a.result.candidate.material,'unknown')
  const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...args})],{env,encoding:'utf8'}))
  const rest=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool,args:{projectId,...args}})})).json()
  assert.ok(cli.ok&&rest.ok)
  assert.deepEqual(cli.result,a.result)
  assert.deepEqual(rest.result,a.result)
  const native=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args}})
  assert.equal(native.isError??false,false,JSON.stringify(native.structuredContent?.error))
  assert.deepEqual(native.content.filter(x=>x.type==='image').map(x=>x.data),[a.result.data,a.result.mask])
  assert.equal(native.structuredContent.result.fingerprint,a.result.fingerprint)
  assert.deepEqual(native.structuredContent.result.candidate,a.result.candidate)
  assert.equal((await call('workspace.inspect')).version,a.version,'Preview is read-only')
  const blocked=await call(tool,{...args,x:22,y:11})
  assert.equal(blocked.result.status,'abstain','Protected source should not offer a selection')
  assert.equal((await call('render.preview',{assetId,selection:true})).result.data,selection)
  const commit=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'reference_part.select',
    args:{...args,fingerprint:a.result.fingerprint},expectedVersion:a.version}})
  assert.equal(commit.isError??false,false,JSON.stringify(commit.structuredContent?.error))
  assert.equal(commit.structuredContent.version,a.version+1)
  const read64=x=>decode(Buffer.from(x,'base64'))
  const chosen=read64((await call('render.preview',{assetId,selection:true})).result.data)
  assert.deepEqual(chosen.data,read64(a.result.mask).data,'Saved selection matches the exact reviewed mask')
  assert.equal(get(chosen,5,9)[3],255)
  assert.equal(get(chosen,17,9)[3],0,'Different neighboring family excluded')
  assert.equal(get(chosen,22,11)[3],0,'Disconnected protected same ink excluded')
  assert.equal((await call('render.preview',{assetId})).result.data,original)
  await assert.rejects(call('reference_part.select',{...args,fingerprint:a.result.fingerprint,expectedVersion:a.version}),
    e=>e.code==='CONFLICT')
  await call('history.undo')
  assert.equal((await call('render.preview',{assetId,selection:true})).result.data,selection)
  assert.equal((await call('render.preview',{assetId})).result.data,original)
  assert.equal((await call(tool,{...args,withinSelection:true})).result.reason,'outside-selection')
  await call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:7,width:5,height:8})
  const limited={...args,withinSelection:true}, scope=await call(tool,limited)
  assert.equal(scope.result.candidate.pixels,40)
  const mask=read64(scope.result.mask)
  assert.equal(get(mask,8,9)[3],255)
  assert.equal(get(mask,9,9)[3],0,'Visible connected color cannot leave the user boundary')
  await assert.rejects(call('reference_part.select',{...args,fingerprint:scope.result.fingerprint,expectedVersion:scope.version}),
    e=>e.code==='CONFLICT')
  await call('reference_part.select',{...limited,fingerprint:scope.result.fingerprint,expectedVersion:scope.version})
  assert.equal((await call('render.preview',{assetId,selection:true})).result.data,scope.result.mask)
  assert.equal((await call('render.preview',{assetId})).result.data,original)
  const guidance={...args,exclude:[12,9],boundary:[[8,6],[8,15]]}
  const guided=await call(tool,guidance)
  assert.equal(guided.result.status,'candidate',guided.result.reason)
  assert.equal(guided.result.candidate.pixels,32)
  const guidedCli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...guidance})],{env,encoding:'utf8'}))
  const guidedRest=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool,args:{projectId,...guidance}})})).json()
  const guidedMcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:guidance}})
  assert.ok(guidedCli.ok&&guidedRest.ok)
  assert.deepEqual(guidedCli.result,guided.result)
  assert.deepEqual(guidedRest.result,guided.result)
  assert.equal(guidedMcp.isError??false,false)
  assert.deepEqual(guidedMcp.content.filter(x=>x.type==='image').map(x=>x.data),[guided.result.data,guided.result.mask])
  assert.equal(guidedMcp.structuredContent.result.fingerprint,guided.result.fingerprint)
  const disabled=await call(tool,{...guidance,boundary:[[8,7],[8,12]]})
  assert.equal(disabled.result.reason,'excluded-reachable')
  assert.equal(disabled.version,guided.version)
  console.log('Exact SDK/CLI/REST/lean MCP overlay and metadata, with or without a separator; incomplete guide refused, source PNG unchanged.')
  const png=await readFile(new URL('./fixtures/reference-multi-anchor/SteamTrunk-source.png',import.meta.url))
  const flat=(await call('image.import',{name:'Multipart transport reference',png:png.toString('base64')})).result.asset
  const multiple={assetId:flat.id,layerId:flat.layers[0].id,x:11,y:23,additionalAnchors:[[29,23]],exclude:[18,17]}
  const prior=(await call('render.preview',{assetId:flat.id})).result.data
  const exact=await call(tool,multiple)
  assert.equal(exact.result.candidate.pixels,148)
  const currentCli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,'-'],
    {input:JSON.stringify({projectId,...multiple}),env,encoding:'utf8'}))
  const currentRest=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool,args:{projectId,...multiple}})})).json()
  const currentMcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:multiple}})
  assert.ok(currentCli.ok&&currentRest.ok&&!currentMcp.isError)
  for(const remote of [currentCli,currentRest])assert.deepEqual(remote.result,exact.result)
  assert.deepEqual(currentMcp.content.filter(x=>x.type==='image').map(x=>x.data),[exact.result.data,exact.result.mask])
  assert.deepEqual(currentMcp.structuredContent.result.anchors,exact.result.anchors)
  assert.equal(currentMcp.structuredContent.result.fingerprint,exact.result.fingerprint)
  assert.equal((await call('workspace.inspect')).version,exact.version)
  const saved=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'reference_part.select',
    args:{...multiple,fingerprint:exact.result.fingerprint},expectedVersion:exact.version}})
  assert.ok(!saved.isError,JSON.stringify(saved.structuredContent?.error))
  assert.equal(saved.structuredContent.version,exact.version+1)
  assert.equal((await call('render.preview',{assetId:flat.id,selection:true})).result.data,exact.result.mask)
  await call('history.undo')
  assert.equal((await call('asset.inspect',{assetId:flat.id})).result.asset.hasSelection,false)
  assert.equal((await call('render.preview',{assetId:flat.id})).result.data,prior)
  console.log('Exact 148-pixel multi-anchor mask across SDK, CLI, REST and lean MCP; one select and one Undo preserve artwork.')

  await call('selection.create_mask',{assetId:flat.id,mode:'rectangle',x:0,y:0,width:40,height:40})
  await call('selection.create_mask',{assetId:flat.id,mode:'rectangle',x:18,y:17,width:1,height:1,combine:'subtract'})
  const previousScope=(await call('render.preview',{assetId:flat.id,selection:true})).result.data
  const swatches={...multiple,withinSelection:true,addColors:['#342633']}
  const swatchSDK=await call(tool,swatches)
  assert.equal(swatchSDK.result.status,'candidate')
  assert.ok(swatchSDK.result.refinement.addedPixels>0)
  const swatchCli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,'-'],
    {input:JSON.stringify({projectId,...swatches}),env,encoding:'utf8'}))
  const swatchRest=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({tool,args:{projectId,...swatches}})})).json()
  const swatchMcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:swatches}})
  assert.ok(swatchCli.ok&&swatchRest.ok&&!swatchMcp.isError)
  for(const remote of [swatchCli,swatchRest])assert.deepEqual(remote.result,swatchSDK.result)
  assert.deepEqual(swatchMcp.content.filter(x=>x.type==='image').map(x=>x.data),[swatchSDK.result.data,swatchSDK.result.mask])
  assert.deepEqual(swatchMcp.structuredContent.result.refinement,swatchSDK.result.refinement)
  assert.equal(swatchMcp.structuredContent.result.fingerprint,swatchSDK.result.fingerprint)
  assert.equal((await call('workspace.inspect')).version,swatchSDK.version)
  const confirmedSwatch=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'reference_part.select',
    args:{...swatches,fingerprint:swatchSDK.result.fingerprint},expectedVersion:swatchSDK.version}})
  assert.ok(!confirmedSwatch.isError,JSON.stringify(confirmedSwatch.structuredContent?.error))
  assert.equal(confirmedSwatch.structuredContent.version,swatchSDK.version+1)
  assert.equal((await call('render.preview',{assetId:flat.id,selection:true})).result.data,swatchSDK.result.mask)
  await call('history.undo')
  assert.equal((await call('render.preview',{assetId:flat.id,selection:true})).result.data,previousScope)
  assert.equal((await call('render.preview',{assetId:flat.id})).result.data,prior)
  console.log('Exact bounded addColors SDK/CLI/REST/lean MCP preview, receipt and Undo. Bounded heuristic is not material recognition.')


}finally{
  await client.close();sdk.close();await server.stop();await rm(dir,{force:true,recursive:true})
}
