import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,decode,get,hex,png,color,set} from '../core/raster.js'

const raw=d=>decode(Buffer.from(d,'base64'))
const root=new URL('../sample/blank-asset-benchmark/',import.meta.url)
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const go=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const {id:projectId}=go('project.create',{name:'Material ownership fixture'}).result
 const run=(tool,o={})=>go(tool,{projectId,...o})
 const imp=(name,img)=>run('image.import',{name,png:png(img).toString('base64')}).result.asset
 return {e,go,run,imp,projectId}
}
test('topmost ownership distinguishes identical lower color, same-RGB transparent upper overlap, holes and protection',t=>{
 const {e,run,imp,projectId}=fixture(t)
 const a=imp('Base',bitmap(8,8,color('#664432'))),assetId=a.id,base=a.layers[0].id
 // Import gives one blank canvas; use SDK native filled rectangle for complete base.
 const draw=(id,points,ink='#664432')=>run('draw.stroke',{assetId,layerId:id,kind:'rectangle',filled:true,color:ink,points})
 draw(base,[[1,1],[6,6]])
 const mid=run('layer.create',{assetId,name:'Explicit selected wood overlay'}).result.layerId
 draw(mid,[[2,2],[5,5]])
 run('draw.stroke',{assetId,layerId:mid,kind:'eraser',points:[[3,3]]})
 // One transparent same-RGB covering pixel (still looks identical) and one
 // opaque same-RGB covering pixel; actual effective upper order respected.
 const top=run('layer.create',{assetId,name:'Upper same-RGB'}).result.layerId
 draw(top,[[4,4],[4,4]],'#66443280')
 draw(top,[[5,5],[5,5]])
 // This offset layer covers canvas(2,3), distinct RGB so current selection
 // cannot claim it. Then hide it and verify ownership reappears.
 const shifted=run('layer.create',{assetId,name:'Offset opaque cover'}).result.layerId
 draw(shifted,[[1,2],[1,2]],'#664432')
 run('layer.update',{assetId,layerId:shifted,patch:{x:1,y:1}})
 run('selection.create_mask',{assetId,mode:'rectangle',x:2,y:2,width:1,height:1})
 run('protected_regions.save',{assetId,name:'Protected highlight'})
 const before=run('render.preview',{assetId}).result.data
 const args={assetId,layerIds:[mid],colors:['#664432']}
 const old=run('material_masks.preview',args)
 assert.deepEqual(run('material_masks.preview',{...args,ownership:'contribution'}).result,old.result)
 assert.equal(old.result.selectedPixels,0)
 const preview=()=>run('material_masks.preview',{...args,ownership:'topmost'})
 const p=preview(),mask=raw(p.result.mask)
 assert.equal(p.result.ownership,'topmost')
 assert.equal(p.result.selectedPixels,11)
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const hit=x>=2&&x<=5&&y>=2&&y<=5&& ![[2,2],[3,3],[4,4],[5,5],[2,3]].some(([u,v])=>x===u&&y===v)
  assert.equal(get(mask,x,y)[3],hit?255:0)
 }
 const reject=e.call('material_masks.save',{projectId,...args,name:'Wrong mode',fingerprint:p.result.fingerprint,expectedVersion:p.version})
 assert.equal(reject.ok,false);assert.equal(reject.error.code,'CONFLICT')
 // Multiple explicitly selected owners are a union, no overlying duplicate.
 const both=run('material_masks.preview',{...args,ownership:'topmost',layerIds:[mid,base]})
 assert.ok(both.result.selectedPixels>p.result.selectedPixels)
 assert.equal(get(raw(both.result.mask),3,3)[3],255)
 assert.equal(get(raw(both.result.mask),5,5)[3],0)
 // Scope seed cannot point to an unrelated covered or protected coordinate.
 for(const pt of [[2,2],[3,3],[4,4],[5,5],[2,3]])assert.equal(e.call('material_masks.preview',{projectId,...args,ownership:'topmost',seeds:[pt]}).ok,false)
 run('layer.update',{assetId,layerId:shifted,patch:{visible:false}})
 const noOffset=preview();assert.equal(noOffset.result.selectedPixels,12)
 assert.equal(get(raw(noOffset.result.mask),2,3)[3],255)
 // Pin version before any save. Cross-mode fingerprints always conflict.
 const save=run('material_masks.save',{...args,ownership:'topmost',name:'Explicit ownership',fingerprint:noOffset.result.fingerprint,expectedVersion:noOffset.version})
 run('material_masks.activate',{assetId,maskId:save.result.maskId})
 assert.deepEqual(raw(run('render.preview',{assetId,selection:true}).result.data),raw(noOffset.result.mask))
 assert.equal(run('render.preview',{assetId}).result.data,before)
 run('history.undo');run('history.undo')
 assert.equal(run('material_masks.list',{assetId}).result.masks.length,0)
})
test('three real blank-benchmark archives recover top-owned pixels exactly, preserve original and undo',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const [folder,slug,layerNo,baseline,expected] of [
   ['architecture','greenhouse',4,1994,2088],['architecture','anvil-tongs',2,148,150],['botany','willow',3,1338,2007]
 ]){
  const archive=readFileSync(new URL(folder+'/'+slug+'.sfasset.zip',root)).toString('base64')
  const projectId=(await app.call('project.create',{name:slug})).result.id
  const run=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const p=await run('editable_asset.preview',{data:archive})
  const assetId=(await run('editable_asset.restore',{data:archive,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
  const a=(await run('asset.inspect',{assetId})).result.asset,before=(await run('render.preview',{assetId})).result.data,im=raw(before)
  const ls=await Promise.all(a.layers.map(async l=>raw((await run('render.preview',{assetId,layerId:l.id})).result.data)))
  const colors=new Set(),gt=bitmap(im.w,im.h)
  for(let i=0;i<im.w*im.h;i++){
   if(ls[layerNo].data[4*i+3]===255&&!ls.slice(layerNo+1).some(l=>l.data[4*i+3])){
    colors.add(hex(ls[layerNo].data.subarray(i*4,i*4+4)));gt.data.writeUInt32BE(0xffffffff,i*4)
   }
  }
  const args={assetId,layerIds:[a.layers[layerNo].id],colors:[...colors]},ownership='topmost'
  const old=await run('material_masks.preview',args);assert.equal(old.result.selectedPixels,baseline)
  const next=await run('material_masks.preview',{...args,ownership})
  assert.equal(next.result.selectedPixels,expected);assert.deepEqual(raw(next.result.mask),gt)
  const saved=await run('material_masks.save',{...args,ownership,name:'Reviewed ownership',fingerprint:next.result.fingerprint,expectedVersion:next.version})
  assert.equal((await run('render.preview',{assetId})).result.data,before)
  await run('material_masks.activate',{assetId,maskId:saved.result.maskId})
  assert.deepEqual(raw((await run('render.preview',{assetId,selection:true})).result.data),gt)
  const copy=(await run('editable_asset.export',{assetId})).result.data
  const review=await run('editable_asset.preview',{data:copy})
  const fork=(await run('editable_asset.restore',{data:copy,fingerprint:review.result.fingerprint,expectedVersion:review.version})).result.assetId
  await run('material_masks.activate',{assetId:fork,maskId:saved.result.maskId})
  assert.deepEqual(raw((await run('render.preview',{assetId:fork,selection:true})).result.data),gt)
  assert.equal((await run('render.preview',{assetId:fork})).result.data,before)
  const portable=(await run('project.export_file')).result.data,imported=(await app.call('project.import_file',{data:portable})).result.id
  assert.equal((await app.call('material_masks.list',{projectId:imported,assetId})).result.masks[0].pixels,expected)
  assert.equal((await app.call('render.preview',{projectId:imported,assetId})).result.data,before)
  // One controlled native paint action and Undo, not a visual proposal.
  const changed='#f1d79a'
  await run('draw.stroke',{assetId,layerId:args.layerIds[0],kind:'rectangle',filled:true,color:changed,points:[[0,0],[im.w-1,im.h-1]]})
  const after=raw((await run('render.preview',{assetId})).result.data)
  for(let i=0;i<im.w*im.h;i++){
   if(!gt.data[4*i+3])assert.equal(after.data.readUInt32BE(4*i),im.data.readUInt32BE(4*i))
   else assert.equal(hex(after.data.subarray(i*4,i*4+4)),changed)
  }
  await run('history.undo');assert.equal((await run('render.preview',{assetId})).result.data,before)
 }
})
test('explicit topmost mask preview SDK, CLI and compact MCP exact parity',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-mask-owner-')),database=join(dir,'proof.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'material-owner-test',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 const go=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 try{
  const archive=readFileSync(new URL('botany/willow.sfasset.zip',root)).toString('base64')
  const p=go('editable_asset.preview',{data:archive}),assetId=go('editable_asset.restore',{data:archive,fingerprint:p.result.fingerprint,expectedVersion:p.version}).result.assetId
  const a=go('asset.inspect',{assetId}).result.asset,layerId=a.layers[3].id
  const args={assetId,layerIds:[layerId],colors:['#28483d','#3e6548','#58804d','#79a15a'],ownership:'topmost'}
  const expected=go('material_masks.preview',args)
  assert.equal(expected.result.selectedPixels,2007)
  assert.deepEqual((await sdk.call('material_masks.preview',args)).result,expected.result)
  const cli=spawnSync(process.execPath,['cli.js','material_masks.preview',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected.result)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const m=await client.callTool({name:'system.invoke',arguments:{tool:'material_masks.preview',args,expectedVersion:expected.version}})
  assert.ok(m.structuredContent.ok)
  assert.deepEqual(new Set(m.content.filter(c=>c.type==='image').map(c=>c.data)),new Set([expected.result.data,expected.result.mask]))
  assert.deepEqual({...m.structuredContent.result,data:expected.result.data,mask:expected.result.mask},expected.result)
  assert.equal(go('workspace.inspect').version,expected.version)
 }finally{await client.close();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('topmost coverage follows masked upper layer and per-frame layer order; no stale same-color replay',t=>{
 const {e,run,imp,projectId}=fixture(t)
 const a=imp('Layer order',bitmap(8,8)),assetId=a.id,base=a.layers[0].id
 const draw=layerId=>run('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,color:'#664432',points:[[1,1],[6,6]]})
 draw(base)
 const top=run('layer.create',{assetId,name:'Same-color cover'}).result.layerId
 draw(top)
 run('selection.create_mask',{assetId,mode:'rectangle',x:2,y:2,width:2,height:2})
 run('layer.mask',{assetId,layerId:top})
 const args={assetId,layerIds:[base],colors:['#664432'],ownership:'topmost'}
 const p=run('material_masks.preview',args);assert.equal(p.result.selectedPixels,32)
 const before=run('render.preview',{assetId}).result.data
 const baseOld=run('material_masks.preview',{...args,ownership:'contribution'})
 assert.equal(baseOld.result.selectedPixels,32)
 run('timeline.layer_order',{assetId,layerId:top,referenceId:base,index:0,position:'behind'})
 const q=run('material_masks.preview',args);assert.equal(q.result.selectedPixels,36)
 assert.notEqual(q.result.fingerprint,p.result.fingerprint)
 // Same visible composite and identical lower color, but new owner.
 assert.equal(run('render.preview',{assetId}).result.data,before)
 assert.equal(e.call('material_masks.save',{projectId,...args,name:'stale',expectedVersion:q.version,fingerprint:p.result.fingerprint}).error.code,'CONFLICT')
 run('timeline.layer_order',{assetId,layerId:top,index:0,position:'reset'})
 assert.equal(run('material_masks.preview',args).result.selectedPixels,32)
})
