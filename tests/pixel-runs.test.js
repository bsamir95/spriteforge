import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {performance} from 'node:perf_hooks'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'

function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const create=(name)=>{
  const a=call('asset.create',{name,width:64,height:64}).result.asset
  const input={assetId:a.id,layerId:a.layers[0].id}
  // Native editable polygon and wood panel, not a prebuilt PNG.
  call('draw.stroke',{...input,kind:'polygon',filled:true,color:'#563a2e',points:[[9,17],[52,17],[54,20],[54,44],[9,44]]})
  call('draw.stroke',{...input,kind:'rectangle',filled:true,color:'#9c683f',points:[[12,20],[50,41]]})
  return input
 }
 return {e,call,create}
}
const runs=Array.from({length:96},(_,i)=>({x:12+i%12*3,y:20+Math.floor(i/12)*3,length:i%2+1,color:i%11===0?null:i%3===0?'#bd8956':'#744c34'}))
function steps(input,runs){
 return runs.map(r=>({tool:'draw.stroke',args:{...input,kind:r.color===null?'eraser':'line',color:r.color??'#ffffff',
  points:[[r.x,r.y],[r.x+r.length-1,r.y]]}}))
}
test('native sparse runs match old separate brush strokes and one atomic Undo with factual benchmark',t=>{
 const {e,call,create}=fixture(t)
 const a=create('Old batch'),b=create('Sparse runs'),before=call('render.preview',{assetId:b.assetId}).result.data
 const old=steps(a,runs)
 const time=performance.now();call('workflow.batch',{steps:old});const batchMs=performance.now()-time
 const version=call('workspace.inspect').version,start=performance.now()
 const result=call('draw.pixel_runs',{...b,runs,expectedVersion:version})
 const runMs=performance.now()-start
 assert.equal(result.version,version+1)
 assert.equal(result.result.runs,96);assert.equal(result.result.changedPixels,runs.reduce((n,r)=>n+r.length,0))
 assert.equal(call('render.preview',{assetId:a.assetId}).result.data,call('render.preview',{assetId:b.assetId}).result.data)
 const p=e.store.load('woodland').p
 const raw=input=>e.store.pixels(p.assets[input.assetId],p.assets[input.assetId].layers[0].pixels).data
 assert.deepEqual(raw(a),raw(b))
 const oldBytes=Buffer.byteLength(JSON.stringify({steps:old})),newBytes=Buffer.byteLength(JSON.stringify({...b,runs}))
 console.log(JSON.stringify({benchmark:{oldApiRequests:1,newApiRequests:1,oldLocalOps:96,newLocalOps:1,oldBytes,newBytes,batchMs:+batchMs.toFixed(2),runsMs:+runMs.toFixed(2)}}))
 call('history.undo');assert.equal(call('render.preview',{assetId:b.assetId}).result.data,before)
})
test('palette lock, clipping and offsets preserve exact old stroke RGBA; invalid/guarded/no-op requests are atomic',t=>{
 const {e,call,create}=fixture(t)
 const a=create('Legacy masked'),b=create('Sparse masked')
 call('style.update',{patch:{locked:true,palette:['#563a2e','#9c683f','#bd8956','#744c34']}})
 for(const input of [a,b]){
  call('layer.update',{...input,patch:{x:2,y:1}})
  call('selection.create_mask',{assetId:input.assetId,mode:'rectangle',x:14,y:22,width:8,height:5})
 }
 const sparse=[{x:13,y:23,length:4,color:'#c18a5c'},{x:20,y:24,length:4,color:'#795033'},
  {x:16,y:25,length:2,color:null}]
 call('workflow.batch',{steps:steps(a,sparse)})
 const result=call('draw.pixel_runs',{...b,runs:sparse})
 assert.equal(result.result.clippedPixels,3)
 assert.equal(call('render.preview',{assetId:a.assetId}).result.data,call('render.preview',{assetId:b.assetId}).result.data)
 call('selection.create_mask',{assetId:b.assetId,mode:'rectangle',x:17,y:22,width:1,height:1})
 call('protected_regions.save',{assetId:b.assetId,name:'Guarded pixel'})
 call('selection.create_mask',{assetId:b.assetId,mode:'clear'})
 const v=call('workspace.inspect').version,before=call('render.preview',{assetId:b.assetId}).result.data
 for(const [rs,expected] of [
  [[{x:16,y:22,length:3,color:'#744c34'}],/protected/],
  [[{x:16,y:26,length:3,color:'#744c34'},{x:18,y:26,length:2,color:'#bd8956'}],/overlap/],
  [[{x:63,y:26,length:2,color:'#744c34'}],/outside/]
 ]){
  const r=e.call('draw.pixel_runs',{...b,runs:rs})
  assert.equal(r.ok,false);assert.match(r.error.message,expected)
  assert.equal(call('workspace.inspect').version,v);assert.equal(call('render.preview',{assetId:b.assetId}).result.data,before)
 }
 call('draw.pixel_runs',{...b,runs:[{x:25,y:28,length:2,color:'#bd8956'}]})
 assert.match(e.call('draw.pixel_runs',{...b,runs:[{x:25,y:28,length:2,color:'#bd8956'}]}).error.message,/No selected pixels would change/)
})
test('native SDK CLI REST and compact MCP sparse runs produce identical exact PNG and metrics',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-pixel-runs-')),database=join(dir,'pixels.sqlite')
 const {call,create}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 const assets=['sdk','cli','rest','mcp'].map(name=>create(name)),env={...process.env,SPRITEFORGE_DB:database}
 const sdk=studio({database}),client=new Client({name:'pixel-run-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const requests=[
   ()=>sdk.call('draw.pixel_runs',{...assets[0],runs}),
   ()=>{const r=spawnSync(process.execPath,['cli.js','draw.pixel_runs',JSON.stringify({...assets[1],runs})],{encoding:'utf8',env,maxBuffer:16_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)},
   async()=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'draw.pixel_runs',args:{...assets[2],runs}})});assert.equal(r.status,200);return r.json()},
   async()=>{const r=await client.callTool({name:'system.invoke',arguments:{tool:'draw.pixel_runs',args:{...assets[3],runs}}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r.structuredContent}
  ]
  let expected
  for(const execute of requests){
   const r=await execute();assert.ok(r.ok,JSON.stringify(r.error))
   const stats=['runs','requestedPixels','clippedPixels','changedPixels'].map(k=>r.result[k])
   if(!expected)expected=stats;else assert.deepEqual(stats,expected)
  }
  const hashes=assets.map(a=>call('render.preview',{assetId:a.assetId}).result.data)
  assert.ok(hashes.every(x=>x===hashes[0]))
 }finally{await client.close();await server.stop();sdk.close()}
})
