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
import {bitmap,color,decode,get,hex,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'

const ramps={wood:['#382b24','#875638','#b58760','#dbc7a3'],glass:['#254351','#4f7c88','#83b1b2','#cbe9df']}
const palette=Object.values(ramps).flat()
const pin='#e16ab8',outline='#302431'
const read=data=>decode(Buffer.from(data,'base64'))
const encode=b=>png(b).toString('base64')
const previewTool='reference_style.adapt_preview',applyTool='reference_style.adapt_apply'

function createFixture(call) {
 call('style.update',{patch:{palette,materials:ramps,locked:false}})
 const src=bitmap(44,24),masks=[bitmap(44,24),bitmap(44,24)]
 // An independently drawn stylized composite with 32 adjacent warm tones:
 // an intentionally challenging high-tone-count material, not an art-quality benchmark.
 for(let y=2;y<10;y++)for(let x=3;x<35;x++){
   const v=24+(x-3)*6
   set(src,x,y,[v,Math.max(0,v-11),Math.max(0,v-20),255])
   set(masks[0],x,y,[255,255,255,255])
 }
 for(let y=13;y<20;y++)for(let x=5;x<25;x++){
   const v=35+(x-5)*8
   set(src,x,y,[Math.floor(v*.75),v,Math.min(255,v+20),255]);set(masks[1],x,y,[255,255,255,255])
 }
 // Pins are explicitly off the locked project palette; they must be retained without falsely claiming conformity.
 set(src,8,5,color(pin));set(src,5,13,color(outline))
 // A truly untouched residual with partial alpha and a detached opaque pixel.
 set(src,40,20,[173,112,66,71]);set(src,41,21,[93,44,99,255])
 const original=call('image.import',{name:'Independent held-out tone fixture',png:encode(src)}).result.asset
 const proposal={assetId:original.id,layerId:original.layers[0].id,
  parts:[{name:'Warm wooden part',mask:encode(masks[0])},{name:'Cool glass part',mask:encode(masks[1])}],expectedVersion:call('workspace.inspect').version}
 const reviewed=call('reference_component.multi_preview',proposal)
 const separated=call('reference_component.multi_apply',{...proposal,fingerprint:reviewed.result.fingerprint})
 const assetId=separated.result.assetId
 call('asset.update',{assetId,patch:{pivot:[.33,.82],anchor:[.58,.93],collision:{x:3,y:2,width:32,height:18},license:'CC0'}})
 call('selection.create_mask',{assetId,mode:'rectangle',x:9,y:5,width:1,height:1})
 call('protected_regions.save',{assetId,name:'Keep grain pixel'})
 call('selection.create_mask',{assetId,mode:'clear'})
 call('style.update',{patch:{locked:true}})
 const parts=separated.result.parts.map((p,i)=>({layerId:p.layerId,projectMaterial:i?'glass':'wood',
  ...(i?{outlineColors:[outline]}:{pinnedColors:[pin]})}))
 return {assetId,parts,sourceAssetId:original.id,src}
}
test('actual full-tone adaptation SDK CLI REST and compact lean MCP preserve exact three preview PNGs and editable copy',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-style-adapt-parity-')),database=join(dir,'parity.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'independent-style-adapt-parity',version:'1'})
 let server
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,name+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const snapshot=()=>structuredClone(e.store.load('woodland').p)
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 try{
  const fixture=createFixture(call),{assetId,parts,sourceAssetId,src}=fixture
  assert.deepEqual(read(render(assetId)),src);assert.deepEqual(read(render(sourceAssetId)),src)
  const expectedVersion=ver(),args={assetId,parts,expectedVersion},old=snapshot()
  const p=call(previewTool,args).result,after=read(p.after),before=read(p.before),changed=read(p.changedMask)
  assert.deepEqual(before,src)
  assert.equal(p.canApply,true);assert.ok(p.changedPixels>0)
  assert.ok(p.parts[0].mappedColors>=30);assert.ok(p.parts[0].mappingOmitted>0)
  assert.ok(p.collapsedEdges.count>0);assert.ok(p.collapseFraction>=.25)
  assert.ok(p.warnings.includes('high-adjacent-contrast-collapse'))
  assert.equal(p.paletteLocked,true);assert.equal(p.paletteConforming,false)
  assert.ok(p.warnings.includes('retained-colors-outside-locked-palette'))
  let count=0,outside=0
  for(let i=0;i<src.w*src.h;i++){
    const at=i*4,a=after.data.subarray(at,at+4),b=before.data.subarray(at,at+4)
    assert.equal(a[3],b[3])
    const differs=!a.equals(b)
    assert.equal(changed.data[at+3],differs?255:0)
    if(differs){count++;assert.ok(palette.includes(hex(a.subarray(0,3))))}
    if(a[3]&&!palette.includes(hex(a.subarray(0,3))))outside++
  }
  assert.equal(p.changedPixels,count);assert.equal(p.outsideProjectPalettePixels,outside)
  assert.equal(p.outputSha256,digest(after.data))
  for(const [x,y] of [[8,5],[5,13],[9,5],[40,20],[41,21]])assert.deepEqual(get(after,x,y),get(before,x,y))
  assert.deepEqual(snapshot(),old);assert.equal(ver(),expectedVersion)
  const env={...process.env,SPRITEFORGE_DB:database}
  assert.deepEqual((await sdk.call(previewTool,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',previewTool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout)
  assert.deepEqual(JSON.parse(cli.stdout).result,p)
  server=await testServer(database)
  let res=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:previewTool,args})})
  assert.equal(res.status,200);assert.deepEqual((await res.json()).result,p)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const invoke=(tool,params,v)=>client.callTool({name:'system.invoke',arguments:{tool,args:params,expectedVersion:v}})
  const rest={assetId,parts}
  const remote=await invoke(previewTool,rest,expectedVersion)
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.deepEqual(images,[p.before,p.after,p.changedMask])
  for(const key of ['before','after','changedMask'])assert.equal(remote.structuredContent.result[key],undefined)
  assert.deepEqual({...remote.structuredContent.result,before:images[0],after:images[1],changedMask:images[2]},p)
  const text=remote.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  for(const png of images)assert.ok(!text.includes(png.slice(0,180)),'PNG duplicated in MCP text')
  assert.equal(ver(),expectedVersion);assert.deepEqual(snapshot(),old)
  for(const invalid of [
    {...rest,expectedVersion,fingerprint:p.fingerprint},
    {...rest,expectedVersion,fingerprint:'0'.repeat(64),approved:true},
    {...rest,parts:[{...parts[0],pinnedColors:[]},parts[1]],expectedVersion,fingerprint:p.fingerprint,approved:true}
  ]){assert.equal(e.call(applyTool,invalid).ok,false);assert.equal(ver(),expectedVersion);assert.deepEqual(snapshot(),old)}
  // Edit a metadata-only field after review, preventing stale application even with fresh current version.
  call('asset.update',{assetId,patch:{description:'Review revision changed'}})
  const newer=ver()
  for(const version of [expectedVersion,newer]){
    const stale=await invoke(applyTool,{...rest,fingerprint:p.fingerprint,approved:true},version)
    assert.equal(stale.structuredContent.ok,false);assert.equal(stale.structuredContent.error.code,'CONFLICT');assert.equal(ver(),newer)
  }
  const state=snapshot(),fresh=call(previewTool,{...rest,expectedVersion:newer}).result
  const made=await invoke(applyTool,{...rest,fingerprint:fresh.fingerprint,approved:true},newer)
  assert.equal(made.structuredContent.ok,true,JSON.stringify(made.structuredContent.error));assert.equal(made.structuredContent.version,newer+1)
  const copyId=made.structuredContent.result.assetId,copy=snapshot().assets[copyId],source=state.assets[assetId]
  assert.notEqual(copyId,assetId);assert.equal(render(copyId),fresh.after);assert.equal(render(assetId),p.before);assert.equal(render(sourceAssetId),p.before)
  assert.deepEqual(snapshot().assets[assetId],source)
  for(const key of ['pivot','anchor','collision','protectedRegions','width','height','license'])assert.deepEqual(copy[key],source[key])
  assert.equal(copy.layers.length,3)
  assert.ok(copy.layers.every(l=>l.id))
  call('history.undo');assert.deepEqual(snapshot(),state)
  call('history.redo');assert.equal(render(copyId),fresh.after)
  const data=call('project.export_file').result.data,opened=call('project.import_file',{data}).result.id
  assert.equal(render(copyId,opened),fresh.after)
  const reopened=e.store.load(opened).p.assets[copyId]
  assert.equal(reopened.layers.length,3);assert.deepEqual(reopened.protectedRegions,copy.protectedRegions)
 }finally{
  await client.close()
  await server?.stop()
  await sdk.close()
  e.store.db.close()
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
 }
})
