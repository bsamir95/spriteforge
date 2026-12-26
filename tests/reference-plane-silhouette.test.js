import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,decode,png,set} from '../core/raster.js'
import {control,sourceRect,target} from '../sample/pro-reference-intelligence-g/shape/control.mjs'
const PRE='reference_plane.preview',APPLY='reference_plane.apply',read=s=>decode(Buffer.from(s,'base64'))
// Forward column shift oracle, independent of production inverse sampling.
function forward(im,rect,t){
 const out={...im,data:Buffer.from(im.data)},[A,B]=t
 for(let y=0;y<rect.height;y++)for(let x=0;x<rect.width;x++)set(out,rect.x+x,rect.y+y,[0,0,0,0])
 for(let x=0;x<rect.width;x++){
  const shift=Math.ceil((B[1]-A[1])*(x+.5)/rect.width-.5)
  for(let y=0;y<rect.height;y++){const src=((rect.y+y)*im.w+rect.x+x)*4,dst=((A[1]+y+shift)*im.w+A[0]+x)*4;im.data.copy(out.data,dst,src,src+4)}
 }
 return out
}
function harness(e){
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version,snap=()=>structuredClone(e.store.load('woodland').p)
 const reject=(tool,args)=>{const v=ver(),before=snap(),r=e.call(tool,args);assert.equal(r.ok,false);assert.equal(ver(),v);assert.deepEqual(snap(),before);return r.error.message}
 const load=(im,name='Original iron transom')=>{const a=call('image.import',{name,png:png(im).toString('base64')}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 return {call,ver,snap,reject,load}
}
test('reviewed original arched metal face preserves exact negative space, native metadata, all transports and Undo',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-silhouette-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'plane-silhouette',version:'1'}),H=harness(e);let server
 try{
  const im=control(),a=H.load(im);H.call('asset.update',{assetId:a.assetId,patch:{anchor:[.5,.8],pivot:[.5,.7],collision:{x:8,y:7,width:26,height:28},license:'Original project artwork'}})
  const v=H.ver(),snap=H.snap(),args={...a,sourceRect,target,planar:true,preserveSilhouette:true,expectedVersion:v}
  assert.match(H.reject(PRE,({...args,preserveSilhouette:undefined})),/fully opaque/)
  const p=H.call(PRE,{...args,includeLostMask:true}).result
  assert.deepEqual(read(p.after),forward(im,sourceRect,target))
  assert.deepEqual(p.silhouette,{sourceOpaqueTexels:324,projectedOpaqueTexels:324,sourceTransparentTexels:404,projectedTransparentTexels:404,sourceComponents:1,projectedComponents:1,sourceEnclosedHoles:3,projectedEnclosedHoles:3})
  assert.equal(p.metrics.droppedSourceTexels,0);assert.equal(p.metrics.sourceColors,5);assert.equal(p.metrics.projectedColors,5);assert.ok(read(p.lostMask).data.every(v=>v===0))
  const before=read(p.before),after=read(p.after),mask=read(p.changedMask)
  for(let i=0;i<before.data.length;i+=4)assert.equal(mask.data[i+3],before.data.subarray(i,i+4).equals(after.data.subarray(i,i+4))?0:255)
  assert.equal(p.metadataNeedsReview,true)
  const env={...process.env,SPRITEFORGE_DB:database}
  server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  assert.deepEqual((await sdk.call(PRE,{...args,includeLostMask:true})).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify({...args,includeLostMask:true})],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args:{...args,includeLostMask:true}})});assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
  const {expectedVersion,...rest}=args,remote=await client.callTool({name:'system.invoke',arguments:{tool:PRE,args:{...rest,includeLostMask:true},expectedVersion}})
  assert.ok(remote.structuredContent.ok,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.deepEqual(new Set(images),new Set([p.before,p.after,p.changedMask,p.lostMask]))
  assert.deepEqual({...remote.structuredContent.result,before:p.before,after:p.after,changedMask:p.changedMask,lostMask:p.lostMask},p)
  assert.equal(H.ver(),v);assert.deepEqual(H.snap(),snap)
  H.reject(APPLY,{...args,approved:true,fingerprint:'0'.repeat(64)})
  const saved=H.call(APPLY,{...args,approved:true,fingerprint:p.fingerprint}),id=saved.result.assetId
  assert.equal(saved.version,v+1);assert.deepEqual(H.snap().assets[a.assetId],snap.assets[a.assetId])
  assert.equal(H.call('render.preview',{assetId:id}).result.data,p.after)
  for(const k of ['anchor','pivot','collision','license','perspective'])assert.deepEqual(H.snap().assets[id][k],snap.assets[a.assetId][k])
  // The result is an ordinary editable raster, not a baked read-only projection.
  H.call('draw.set_pixel',{assetId:id,layerId:a.layerId,x:10,y:39,color:'#ad7950'})
  assert.notEqual(H.call('render.preview',{assetId:id}).result.data,p.after)
  assert.equal(H.call('render.preview',{assetId:a.assetId}).result.data,p.before)
  H.call('history.undo');assert.equal(H.call('render.preview',{assetId:id}).result.data,p.after)
  H.call('history.undo');assert.deepEqual(H.snap(),snap);H.call('history.redo')
  const reopened=H.call('project.import_file',{data:H.call('project.export_file').result.data}).result.id
  assert.equal(H.call('render.preview',{projectId:reopened,assetId:id}).result.data,p.after)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true})}
})
test('silhouette projection refuses compression, partial alpha, occupied hidden source/destination and protected gaps atomically',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const H=harness(e)
 const im=control(),a=H.load(im),q={...a,sourceRect,target,planar:true,preserveSilhouette:true}
 assert.match(H.reject(PRE,{...q,target:[[10,12],[35,5],[10,40]],expectedVersion:H.ver()}),/original native width/)
 const partial=control();set(partial,20,20,[81,64,54,127]);const pa=H.load(partial,'Partial alpha control')
 assert.match(H.reject(PRE,{...q,...pa,expectedVersion:H.ver()}),/isolated opaque/)
 const occupied=control();set(occupied,35,8,[81,64,54,255]);const oa=H.load(occupied,'Occupied target control')
 assert.match(H.reject(PRE,{...q,...oa,expectedVersion:H.ver()}),/overwrite/)
 const other=H.call('layer.create',{assetId:a.assetId,name:'Behind gap'}).result.layerId
 H.call('draw.set_pixel',{assetId:a.assetId,layerId:other,x:20,y:8,color:'#514036'})
 assert.match(H.reject(PRE,{...q,expectedVersion:H.ver()}),/isolated opaque/)
 const pa2=H.load(im,'Protected gap control');H.call('selection.create_mask',{assetId:pa2.assetId,mode:'rectangle',x:8,y:7,width:1,height:1});H.call('protected_regions.save',{assetId:pa2.assetId,name:'Protected transparent margin'})
 assert.match(H.reject(PRE,{...q,...pa2,expectedVersion:H.ver()}),/protected/)
})
test('silhouette topology refuses connected-component merge even though all texels could be copied exactly',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const H=harness(e)
 const im=bitmap(24,24),rect={x:5,y:7,width:8,height:8}
 set(im,5,7,[81,64,54,255]);set(im,6,9,[81,64,54,255])
 const a=H.load(im,'Disconnected topology control')
 assert.match(H.reject(PRE,{...a,sourceRect:rect,target:[[10,10],[18,6],[10,18]],planar:true,preserveSilhouette:true,expectedVersion:H.ver()}),/components or enclosed holes/)
})
