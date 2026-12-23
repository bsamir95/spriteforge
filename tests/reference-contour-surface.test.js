import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap, png, set } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'

test('opt-in vision contour review is read-only and identical across SDK, CLI, REST and compact lean MCP', async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-refinement-parity-')),database=join(dir,'parity.sqlite')
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database})
 const client=new Client({name:'contour-parity',version:'1'})
 let server
 t.after(async()=>{await client.close();await server?.stop();sdk.close();rmSync(dir,{recursive:true,force:true})})
 const projectId=(await sdk.call('project.create',{name:'Exact contour parity'})).result.id
 const sdkRun=(tool,args={})=>sdk.call(tool,{projectId,...args})
 const image=bitmap(32,24)
 for(const [x,y,w,h,rgba] of [[3,4,9,10,[120,78,43,255]],[19,5,9,10,[54,133,151,255]]]){
  for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++)set(image,i,j,rgba)
 }
 const original=png(image).toString('base64')
 const {asset}=(await sdkRun('image.import',{name:'Two authored surfaces',png:original})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const packet=await sdkRun('reference_vision.packet',root)
 const parts=[{name:'Wood',materialHint:'wood',geometry:[{shape:'rect',op:'add',x:4,y:4,width:8,height:10}]},
  {name:'Glass',materialHint:'glass',geometry:[{shape:'rect',op:'add',x:19,y:6,width:9,height:9}]}]
 const args={...root,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,parts}
 const unchanged=await sdkRun('reference_vision.review',args)
 const refined=await sdkRun('reference_vision.review',{...args,refineContours:true})
 assert.ok(refined.result.refinement)
 assert.ok(refined.result.refinement.addedPixels>0,'positive contour refinement expected')
 assert.ok(refined.result.selectedPixels>unchanged.result.selectedPixels)
 assert.equal(refined.version,packet.version)
 assert.notEqual(refined.result.fingerprint,unchanged.result.fingerprint)
 assert.equal((await sdkRun('render.preview',{assetId:asset.id})).result.data,original)
 server=await testServer(database)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const req={...args,refineContours:true}
 const cli=spawnSync(process.execPath,['cli.js','reference_vision.review',JSON.stringify({projectId,...req})],{env,encoding:'utf8',maxBuffer:16_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout)
 assert.deepEqual(JSON.parse(cli.stdout).result,refined.result)
 const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'reference_vision.review',args:{projectId,...req}})})
 assert.equal(response.status,200)
 assert.deepEqual((await response.json()).result,refined.result)
 const {expectedVersion,...mcpArgs}=req
 const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,expectedVersion,tool:'reference_vision.review',args:mcpArgs}})
 assert.ok(!mcp.isError,JSON.stringify(mcp.structuredContent))
 assert.ok(mcp.content.find(p=>p.type==='image'))
 assert.deepEqual({...mcp.structuredContent.result,data:mcp.content.find(p=>p.type==='image').data},refined.result)
 await assert.rejects(sdkRun('reference_vision.apply',{...args,approved:true,fingerprint:refined.result.fingerprint}),/review/i)
 const saved=await sdkRun('reference_vision.apply',{...req,approved:true,fingerprint:refined.result.fingerprint})
 assert.equal(saved.version,packet.version+1)
 assert.equal((await sdkRun('render.preview',{assetId:saved.result.assetId})).result.data,original)
 await sdkRun('history.undo')
 assert.equal((await sdkRun('render.preview',{assetId:asset.id})).result.data,original)
})
