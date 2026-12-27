import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,decode,png,set,get,color} from '../core/raster.js'
const ramps={wood:['#342a32','#694936','#b47b52','#eac58a'],glass:['#31535a','#47777c','#70a2a0','#a4c7b8']}
const palette=Object.values(ramps).flat()
const sourceColors=['#3a3a3a','#777777','#aaaaaa','#dddddd']
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 call('style.update',{patch:{palette,materials:ramps,locked:true}})
 const img=bitmap(16,12)
 for(const x0 of [1,7,12])for(let y=1;y<=4;y++)for(let x=x0;x<x0+4;x++)set(img,x,y,color(sourceColors[y-1]))
 const {asset}=call('image.import',{name:'Shared color material test',png:png(img).toString('base64')}).result
 const assetId=asset.id,layerId=asset.layers[0].id
 const rect=(x,y,width,height)=>call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
 const saveMask=(name,x,w)=>{
  rect(x,1,w,4)
  const args={assetId,layerIds:[layerId],colors:sourceColors,combine:'intersect',ownership:'topmost'}
  const p=call('material_masks.preview',args)
  return call('material_masks.save',{...args,name,fingerprint:p.result.fingerprint,expectedVersion:p.version}).result.maskId
 }
 const wood=saveMask('Wood',1,4),glass=saveMask('Glass',7,4),overlap=saveMask('Overlap',3,6)
 // Protection is deliberately saved after the named mask; the adaptation
 // must still exclude protected coordinates even when the stored mask includes them.
 rect(2,2,1,1);call('protected_regions.save',{assetId,name:'Fixed detail'})
 call('selection.create_mask',{assetId,mode:'clear'})
 call('asset.update',{assetId,patch:{anchor:[.5,1],pivot:[.25,.5],collision:{x:1,y:1,width:14,height:5}}})
 const parts=[{layerId,materialMaskId:wood,projectMaterial:'wood'},{layerId,materialMaskId:glass,projectMaterial:'glass'}]
 return {e,call,assetId,layerId,wood,glass,overlap,parts,img}
}
test('disjoint named roles share one raster layer while same RGB elsewhere and protected pixels stay exact',t=>{
 const {e,call,assetId,layerId,wood,glass,parts,img}=fixture(t)
 const source=structuredClone(e.store.load('woodland').p.assets[assetId]),version=e.store.row('woodland').version
 const s=call('reference_style.swatches',{assetId,layerId,materialMaskId:wood}).result
 assert.equal(s.uniqueColors,4);assert.equal(s.swatches.reduce((n,x)=>n+x.pixels,0),15)
 assert.equal(call('reference_style.swatches',{assetId,layerId,materialMaskId:glass}).result.swatches.reduce((n,x)=>n+x.pixels,0),16)
 const args={assetId,parts,expectedVersion:version},r=call('reference_style.adapt_preview',args).result
 assert.equal(e.store.row('woodland').version,version)
 const after=decode(Buffer.from(r.after,'base64')),changed=decode(Buffer.from(r.changedMask,'base64'))
 assert.deepEqual(r.parts.map(p=>p.materialMaskId),[wood,glass])
 assert.deepEqual(r.parts.map(p=>p.metrics.editablePixels),[15,16])
 assert.deepEqual(r.parts.map(p=>p.metrics.protectedPixels),[1,0])
 for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++){
  const at=(y*img.w+x)*4,inWood=x>=1&&x<=4&&y>=1&&y<=4&&!(x===2&&y===2),inGlass=x>=7&&x<=10&&y>=1&&y<=4
  const pixel=after.data.subarray(at,at+4)
  if(inWood||inGlass)assert.ok((inWood?ramps.wood:ramps.glass).includes('#'+pixel.subarray(0,3).toString('hex')))
  else assert.deepEqual(pixel,img.data.subarray(at,at+4))
  assert.equal(changed.data[at+3],pixel.equals(img.data.subarray(at,at+4))?0:255)
 }
 assert.notDeepEqual(get(after,1,3),get(after,7,3))
 assert.equal(r.changedPixels,31)
 const saved=call('reference_style.adapt_apply',{...args,fingerprint:r.fingerprint,approved:true}).result.assetId
 const a=e.store.load('woodland').p.assets[saved]
 assert.equal(e.store.row('woodland').version,version+1)
 assert.equal(a.layers.length,source.layers.length);assert.equal(a.layers[0].id,source.layers[0].id)
 for(const k of ['anchor','pivot','collision','materialMasks','protectedRegions'])assert.deepEqual(a[k],source[k])
 assert.deepEqual(e.store.load('woodland').p.assets[assetId],source)
 assert.deepEqual(e.store.render(a).data,after.data)
 const portable=call('project.export_file',{assetIds:[saved]}).result.data,reopened=call('project.import_file',{data:portable}).result.id
 assert.deepEqual(e.store.render(e.store.load(reopened).p.assets[saved]).data,after.data)
 assert.deepEqual(e.store.load(reopened).p.assets[saved].materialMasks,source.materialMasks)
 call('history.undo')
 assert.equal(e.store.load('woodland').p.assets[saved],undefined)
 assert.deepEqual(e.store.load('woodland').p.assets[assetId],source)
})
test('same-layer whole scope, duplicate, overlapping, absent and stale named scopes fail closed',t=>{
 const {e,call,assetId,layerId,wood,glass,overlap,parts}=fixture(t)
 const version=e.store.row('woodland').version,raw=(ps,v=version)=>e.call('reference_style.adapt_preview',{assetId,parts:ps,expectedVersion:v})
 const p=raw(parts);assert.ok(p.ok)
 for(const ps of [
   [parts[0],{...parts[0],projectMaterial:'glass'}],
   [parts[0],{layerId,projectMaterial:'glass'}],
   [{layerId,projectMaterial:'wood'},parts[1]],
   [parts[0],{layerId,materialMaskId:overlap,projectMaterial:'glass'}],
   [{layerId,materialMaskId:'absent-mask',projectMaterial:'wood'}],
 ]){assert.equal(raw(ps).ok,false);assert.equal(e.store.row('woodland').version,version)}
 assert.equal(e.call('reference_style.swatches',{assetId,layerId,materialMaskId:'absent-mask'}).ok,false)
 const forged=e.call('reference_style.adapt_apply',{assetId,parts:[{...parts[0],materialMaskId:glass}],expectedVersion:version,approved:true,fingerprint:p.result.fingerprint})
 assert.equal(forged.ok,false);assert.equal(forged.error.code,'CONFLICT')
 call('material_masks.remove',{assetId,maskId:wood})
 assert.equal(e.call('reference_style.adapt_apply',{assetId,parts,expectedVersion:version,approved:true,fingerprint:p.result.fingerprint}).ok,false)
 const v2=e.store.row('woodland').version
 assert.equal(raw(parts,v2).ok,false);assert.equal(e.store.row('woodland').version,v2)
})
test('a previously reviewed mask does not override partial alpha, overlapped ownership, locked or offset layer guards',t=>{
 const {e,call,assetId,layerId,parts}=fixture(t)
 call('style.update',{patch:{locked:false}})
 call('draw.stroke',{assetId,layerId,kind:'eraser',points:[[1,1]]})
 call('draw.set_pixel',{assetId,layerId,x:1,y:1,color:'#342a3280'})
 const upper=call('layer.create',{assetId,name:'Independent cover'}).result.layerId
 call('draw.set_pixel',{assetId,layerId:upper,x:4,y:4,color:'#dddddd'})
 const version=e.store.row('woodland').version
 const review=call('reference_style.adapt_preview',{assetId,parts,expectedVersion:version}).result
 assert.equal(review.parts[0].metrics.partialAlphaPixels,1)
 assert.equal(review.parts[0].metrics.nonIsolatedPixels,1)
 const before=decode(Buffer.from(review.before,'base64')),after=decode(Buffer.from(review.after,'base64'))
 for(const [x,y] of [[1,1],[4,4],[2,2]])assert.deepEqual(get(before,x,y),get(after,x,y))
 assert.equal(e.store.row('woodland').version,version)
 for(const patch of [{locked:true},{x:1}]){
  if(patch.x)call('layer.update',{assetId,layerId,patch:{locked:false}})
  call('layer.update',{assetId,layerId,patch})
  const v=e.store.row('woodland').version
  assert.equal(e.call('reference_style.adapt_preview',{assetId,parts,expectedVersion:v}).ok,false)
  assert.equal(e.store.row('woodland').version,v)
 }
})


test('named-mask preview SDK CLI REST and compact lean MCP exact, MCP applies one editable copy',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-style-mask-parity-')),database=join(dir,'proof.sqlite')
 const {e,call,assetId,parts}=fixture(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 const sdk=studio({database}),client=new Client({name:'scoped-material-mask-parity',version:'1'})
 let server
 try{
  const v=e.store.row('woodland').version,state=structuredClone(e.store.load('woodland').p)
  const args={assetId,parts,expectedVersion:v},p=call('reference_style.adapt_preview',args).result
  const env={...process.env,SPRITEFORGE_DB:database}
  assert.deepEqual((await sdk.call('reference_style.adapt_preview',args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js','reference_style.adapt_preview',JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:2_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  server=await testServer(database)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'reference_style.adapt_preview',args})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,p)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const invoke=(tool,params,expectedVersion=v)=>client.callTool({name:'system.invoke',arguments:{tool,args:params,expectedVersion}})
  const remote=await invoke('reference_style.adapt_preview',{assetId,parts})
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.deepEqual(images,[p.before,p.after,p.changedMask])
  for(const key of ['before','after','changedMask'])assert.equal(remote.structuredContent.result[key],undefined)
  assert.deepEqual({...remote.structuredContent.result,before:images[0],after:images[1],changedMask:images[2]},p)
  assert.equal(e.store.row('woodland').version,v);assert.deepEqual(e.store.load('woodland').p,state)
  const result=await invoke('reference_style.adapt_apply',{assetId,parts,fingerprint:p.fingerprint,approved:true})
  assert.equal(result.structuredContent.ok,true,JSON.stringify(result.structuredContent.error))
  assert.equal(result.structuredContent.version,v+1)
  const id=result.structuredContent.result.assetId,current=e.store.load('woodland').p
  assert.deepEqual(current.assets[assetId],state.assets[assetId])
  assert.deepEqual(e.store.render(current.assets[id]).data,decode(Buffer.from(p.after,'base64')).data)
  assert.deepEqual(current.assets[id].materialMasks,state.assets[assetId].materialMasks)
  call('history.undo');assert.deepEqual(e.store.load('woodland').p,state)
 }finally{await client.close();await server?.stop();sdk.close()}
})
