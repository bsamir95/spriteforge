import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,color,decode,png,set} from '../core/raster.js'
const PRE='reference_plane.preview',APPLY='reference_plane.apply'
const fixture=n=>readFileSync(new URL('../sample/guided-shape-reconstruction/plane/'+n,import.meta.url))
const read=s=>decode(Buffer.from(s,'base64'))
const geometry={planar:true,sourceRect:{x:5,y:7,width:24,height:18},target:[[6,11],[28,6],[6,29]]}
function h(e){
 const call=(tool,args={})=>{const r=e.call(tool,args); assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const snap=()=>structuredClone(e.store.load('woodland').p),ver=()=>call('workspace.inspect').version
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 const refuse=(tool,args)=>{const prev=snap(),v=ver(),r=e.call(tool,args);assert.equal(r.ok,false,tool+' accepted unsafe input');assert.deepEqual(snap(),prev);assert.equal(ver(),v);return r}
 const load=()=>{const data=fixture('source.sfasset.zip').toString('base64'),preview=call('editable_asset.preview',{data}),id=call('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version}).result.assetId
 const a=call('asset.inspect',{assetId:id}).result.asset;return {assetId:id,layerId:a.layers[0].id}}
 return {call,ver,snap,render,refuse,load}
}
function oracle(im,rect,target){
 const out={...im,data:Buffer.from(im.data)},sampled=new Set(),[A,B,C]=target
 const ux=B[0]-A[0],uy=B[1]-A[1],height=C[1]-A[1]
 for(let y=rect.y;y<rect.y+rect.height;y++)for(let x=rect.x;x<rect.x+rect.width;x++)set(out,x,y,[0,0,0,0])
 let projected=0
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
  const u=(x+.5-A[0])/ux,v=(y+.5-A[1]-u*uy)/height
  if(u<0||u>=1||v<0||v>=1)continue
  // Independent floating-point inverse; boundary at integer source coordinate stable.
  const sx=rect.x+Math.floor(u*rect.width+1e-10),sy=rect.y+Math.floor(v*rect.height+1e-10)
  const i=sy*im.w+sx;sampled.add(i);projected++
  im.data.copy(out.data,(y*im.w+x)*4,i*4,i*4+4)
 }
 return {out,projected,sampled}
}
function verify(p,expected){
 const before=read(p.before),after=read(p.after),mask=read(p.changedMask)
 assert.deepEqual(after,expected.out);assert.equal(p.metrics.projectedTexels,expected.projected);assert.equal(p.metrics.distinctSourceTexelsSampled,expected.sampled.size)
 let changed=0
 for(let i=0;i<before.data.length;i+=4){const diff=!before.data.subarray(i,i+4).equals(after.data.subarray(i,i+4));assert.equal(mask.data[i+3],diff?255:0);if(diff)changed++}
 assert.equal(p.metrics.changedPixels,changed);assert.equal(p.metadataNeedsReview,true)
}
test('actual plaque native planar projection matches oracle and frozen target on all transports; reviewed duplicate, metadata, source, Undo and reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-plane-independent-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'plane-independent',version:'1'}),H=h(e);let server
 try{
  const target=H.load(),{assetId}=target
  H.call('asset.update',{assetId,patch:{pivot:[.31,.81],anchor:[.5,.93],collision:{x:5,y:7,width:24,height:18},license:'CC0'}})
  const v=H.ver(),old=H.snap(),args={...target,...geometry,expectedVersion:v},p=H.call(PRE,args).result
  assert.deepEqual(read(p.before),decode(fixture('source.png')))
  assert.deepEqual(read(p.after),decode(fixture('planar-nn.png')))
  verify(p,oracle(read(p.before),geometry.sourceRect,geometry.target))
  assert.equal(p.metrics.sourceTexels,432);assert.equal(p.metrics.projectedTexels,396);assert.equal(p.metrics.entireColorsLost,0)
  const env={...process.env,SPRITEFORGE_DB:database}
  server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
  assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
  const {expectedVersion,...rest}=args,invoke=(tool,args,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}})
  const remote=await invoke(PRE,rest,v)
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.equal(images.length,3);assert.deepEqual(new Set(images),new Set([p.before,p.after,p.changedMask]))
  for(const k of ['before','after','changedMask'])assert.equal(remote.structuredContent.result[k],undefined)
  assert.deepEqual({...remote.structuredContent.result,before:p.before,after:p.after,changedMask:p.changedMask},p)
  for(const img of images)assert.ok(!remote.content.filter(c=>c.type==='text').map(c=>c.text).join('').includes(img.slice(0,160)))
  assert.equal(H.ver(),v);assert.deepEqual(H.snap(),old)
  H.refuse(APPLY,{...args,approved:false,fingerprint:p.fingerprint});H.refuse(APPLY,{...args,approved:true,fingerprint:'0'.repeat(64)})
  H.call('asset.update',{assetId,patch:{description:'new reviewed state'}})
  H.refuse(APPLY,{...args,approved:true,fingerprint:p.fingerprint});H.refuse(APPLY,{...args,expectedVersion:H.ver(),approved:true,fingerprint:p.fingerprint})
  const nv=H.ver(),prior=H.snap(),fresh=H.call(PRE,{...args,expectedVersion:nv}).result,saved=await invoke(APPLY,{...rest,approved:true,fingerprint:fresh.fingerprint},nv)
  assert.equal(saved.structuredContent.ok,true,JSON.stringify(saved.structuredContent.error));assert.equal(saved.structuredContent.version,nv+1)
  const id=saved.structuredContent.result.assetId;assert.equal(H.render(id),fresh.after);assert.equal(H.render(assetId),fresh.before)
  assert.deepEqual(H.snap().assets[assetId],prior.assets[assetId]);assert.equal(saved.structuredContent.result.metadataNeedsReview,true)
  for(const k of ['anchor','pivot','collision','license','perspective','width','height'])assert.deepEqual(H.snap().assets[id][k],prior.assets[assetId][k])
  H.call('history.undo');assert.deepEqual(H.snap(),prior);H.call('history.redo');assert.equal(H.render(id),fresh.after)
  const restored=H.call('project.import_file',{data:H.call('project.export_file').result.data}).result.id
  assert.equal(H.render(id,restored),fresh.after)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('independent original native timber panel with negative shear and positive shear, retained unrelated pixels; unsafe geometries and partial alpha refuse',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const H=h(e)
 const rect={x:7,y:8,width:15,height:10},im=bitmap(32,28),palette=['#513829','#92664a','#bc8d62','#d9aa79']
 for(let y=0;y<rect.height;y++)for(let x=0;x<rect.width;x++)set(im,rect.x+x,rect.y+y,color(palette[y===0||y===9?0:x%5===0?1:x%5===1?3:2]))
 set(im,31,27,[15,23,37,255])
 const a=H.call('image.import',{name:'Independent native timber panel',png:png(im).toString('base64')}).result.asset,q={assetId:a.id,layerId:a.layers[0].id,planar:true,sourceRect:rect}
 for(const target of [[[9,9],[22,4],[9,19]],[[6,4],[19,9],[6,14]]]){
  const args={...q,target,expectedVersion:H.ver()},p=H.call(PRE,args).result
  verify(p,oracle(im,rect,target));assert.deepEqual(read(p.after).data.subarray(-4),Buffer.from([15,23,37,255]))
 }
 const args={...q,target:[[9,9],[22,4],[9,19]]}
 for(const patch of [{planar:false},{planar:undefined},{target:[[9,9],[22,4],[10,19]]},{target:[[25,9],[38,4],[25,19]]},{target:[[2,2],[15,0],[2,13]]}])
  H.refuse(PRE,{...args,...patch,expectedVersion:H.ver()})
 const partial={...im,data:Buffer.from(im.data)};set(partial,8,9,[80,50,30,127])
 const b=H.call('image.import',{name:'Nonopaque plane',png:png(partial).toString('base64')}).result.asset
 H.refuse(PRE,{...args,assetId:b.id,layerId:b.layers[0].id,expectedVersion:H.ver()})
 H.call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:9,y:18,width:1,height:1})
 H.call('protected_regions.save',{assetId:a.id,name:'Destination pixel'})
 H.refuse(PRE,{...args,expectedVersion:H.ver()})
})
