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
import {decode,get} from '../core/raster.js'
const W=32,H=32,A='#896341',B='#c69d67',C='#63462f',D='#839761'
const point=(x,y)=>y*W+x
const pixel=(s,a=255)=>[...Buffer.from(s.slice(1),'hex'),a]
const rawPng=s=>decode(Buffer.from(s,'base64'))
const poly=(...pts)=>({start:pts[0],segments:pts.slice(1).map(to=>({kind:'line',to})),closed:true})
const rect=(x,y,w,h)=>poly([x,y],[x+w,y],[x+w,y+h],[x,y+h])
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const asset=(name,width=W,height=H)=>call('asset.create',{name,width,height}).result.asset
 const write=(a,layerId,raw)=>call('canvas.write_region',{assetId:a.id,layerId,x:0,y:0,width:a.width,height:a.height,rgba:raw.toString('base64')})
 const raw=(assetId,layerId,projectId='woodland')=>{const a=e.store.load(projectId).p.assets[assetId];return Buffer.from(e.store.pixels(a,a.layers.find(l=>l.id===layerId).pixels).data)}
 const image=(assetId,projectId='woodland')=>call('render.preview',{assetId,projectId}).result.data
 const stroke=(a,l,x,y,color=A)=>call('draw.stroke',{assetId:a.id,layerId:l,kind:'pencil',points:[[x,y]],color})
 const select=(assetId,x,y,width,height)=>call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
 return {e,call,ver,asset,write,raw,image,stroke,select}
}
const first={contours:[rect(4,5,18,17),rect(9,9,8,8)],fill:A}
const second={contours:[rect(13,8,14,12),rect(17,11,4,4)],fill:D}
function assertContour(im,outer,hole,color){
 let n=0
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
  const inRect=([rx,ry,w,h])=>x>=rx&&x<rx+w&&y>=ry&&y<ry+h
  const paint=inRect(outer)&&!inRect(hole)
  assert.deepEqual(get(im,x,y),paint?pixel(color):[0,0,0,0]);n+=Number(paint)
 }
 return n
}
function renderContour(f,a,recipe,layerId,name){
 const req={assetId:a.id,...recipe,...(layerId?{layerId}:{}),...(name?{name}:{})},v=f.ver()
 const p=f.call('native_contour.preview',{...req,expectedVersion:v}).result
 assert.equal(f.ver(),v)
 const r=f.call('native_contour.apply',{...req,expectedVersion:v,fingerprint:p.fingerprint})
 assert.equal(r.version,v+1)
 assert.equal(f.image(a.id),p.data)
 return {p,r:r.result}
}
test('native contour re-edit replaces only owned raster, reveals underlying original pixels, preserves upper layers and portable recipe',t=>{
 const f=fixture(t),a=f.asset('Previously unseen nested shape'),base=a.layers[0].id
 const raw=Buffer.alloc(W*H*4)
 for(let y=3;y<24;y++)for(let x=3;x<24;x++)if((x+y)%5===0)raw.set(pixel(B),(y*W+x)*4)
 f.write(a,base,raw)
 const v=f.ver(),before=f.image(a.id)
 const {p,r}=renderContour(f,a,first,undefined,'Editable silhouette')
 const id=r.layerId
 assert.notEqual(id,base);assert.deepEqual(f.raw(a.id,base),raw)
 const n=assertContour(rawPng(p.layerData),[4,5,18,17],[9,9,8,8],A)
 assert.equal(r.metrics.paintPixels,n);assert.deepEqual(rawPng(p.layerData).data,f.raw(a.id,id))
 const inspect=f.call('native_contour.inspect',{assetId:a.id,layerId:id}).result
 assert.equal(inspect.editable,true);assert.deepEqual(inspect.recipe,first)
 const duplicate=f.asset('Independent recipe replay')
 const replay=renderContour(f,duplicate,JSON.parse(JSON.stringify(inspect.recipe)))
 assert.equal(replay.p.layerData,p.layerData)
 // User-authored texture placed above after original contour was saved.
 const upper=f.call('layer.create',{assetId:a.id,name:'Separate existing detail'}).result.layerId
 f.stroke(a,upper,16,12,C);f.stroke(a,upper,6,6,C)
 const upperRaw=f.raw(a.id,upper),prior=f.image(a.id),oldContour=f.raw(a.id,id)
 const edited=renderContour(f,a,second,id)
 assert.equal(edited.r.layerId,id)
 assertContour(rawPng(edited.p.layerData),[13,8,14,12],[17,11,4,4],D)
 assert.deepEqual(f.raw(a.id,base),raw);assert.deepEqual(f.raw(a.id,upper),upperRaw)
 // At old-only coverage the previous lower pixels are exposed rather than erased.
 const im=rawPng(edited.p.data)
 for(let y=5;y<22;y++)for(let x=4;x<13;x++){
  if(x===6&&y===6)assert.deepEqual(get(im,x,y),pixel(C))
  else assert.deepEqual(get(im,x,y),[...raw.subarray(point(x,y)*4,point(x,y)*4+4)])
 }
 assert.deepEqual(get(im,16,12),pixel(C))
 f.call('history.undo');assert.equal(f.image(a.id),prior);assert.deepEqual(f.raw(a.id,id),oldContour)
 f.call('history.redo');assert.equal(f.image(a.id),edited.p.data)
 // The descriptor survives archive restore and remains re-editable with a clean hash.
 const zip=f.call('editable_asset.export',{assetId:a.id}).result
 const z=f.call('editable_asset.preview',{data:zip.data}).result
 const restored=f.call('editable_asset.restore',{data:zip.data,fingerprint:z.fingerprint,expectedVersion:f.ver()}).result
 assert.equal(f.image(restored.assetId),edited.p.data)
 const restoredLayer=restored.asset.layers.find(l=>l.name==='Editable silhouette')
 const restoredInspect=f.call('native_contour.inspect',{assetId:restored.assetId,layerId:restoredLayer.id}).result
 assert.equal(restoredInspect.editable,true);assert.deepEqual(restoredInspect.recipe,second)
 renderContour(f,{id:restored.assetId},first,restoredLayer.id)
 assert.equal(f.image(a.id),edited.p.data)
 const project=f.call('project.export_file').result,imported=f.call('project.import_file',{data:project.data}).result.id
 assert.equal(f.image(a.id,imported),edited.p.data)
 assert.deepEqual(f.call('native_contour.inspect',{projectId:imported,assetId:a.id,layerId:id}).result.recipe,second)
})
test('stale review, partial selection including erased old pixels, protection, palette and manually altered contour are safely refused',t=>{
 const f=fixture(t),a=f.asset('Guarded opened shape'),base=a.layers[0].id
 const {p,r}=renderContour(f,a,first);const layerId=r.layerId
 const old=f.image(a.id),raw=f.raw(a.id,layerId),v=f.ver(),req={assetId:a.id,layerId,...second}
 const reviewed=f.call('native_contour.preview',{...req,expectedVersion:v}).result
 // Selection covers new shape but omits part of old raster that replacement must erase.
 f.select(a.id,13,8,14,12);const v1=f.ver()
 for(const res of [f.e.call('native_contour.preview',{...req,expectedVersion:v1}),f.e.call('native_contour.apply',{...req,expectedVersion:v1,fingerprint:reviewed.fingerprint})])assert.equal(res.ok,false)
 assert.equal(f.ver(),v1);assert.equal(f.image(a.id),old);assert.deepEqual(f.raw(a.id,layerId),raw)
 f.call('selection.create_mask',{assetId:a.id,mode:'clear'})
 f.select(a.id,5,6,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Old contour protective point'})
 f.call('selection.create_mask',{assetId:a.id,mode:'clear'})
 const v2=f.ver();assert.equal(f.e.call('native_contour.preview',{...req,expectedVersion:v2}).ok,false);assert.equal(f.ver(),v2)
 assert.equal(f.image(a.id),old)
 const guard=f.call('protected_regions.list',{assetId:a.id}).result.regions[0].id
 f.call('protected_regions.remove',{assetId:a.id,regionId:guard})
 f.call('style.update',{patch:{palette:[A,B],locked:true}})
 const vx=f.ver(),snapped=f.call('native_contour.preview',{...req,expectedVersion:vx}).result
 for(let i=0,im=rawPng(snapped.layerData);i<im.data.length;i+=4)if(im.data[i+3])assert.ok([A,B].includes('#'+im.data.subarray(i,i+3).toString('hex')))
 assert.notEqual(snapped.fingerprint,reviewed.fingerprint)
 assert.equal(f.e.call('native_contour.apply',{...req,expectedVersion:vx,fingerprint:reviewed.fingerprint}).ok,false);assert.equal(f.ver(),vx)
 // Manual legacy brush is allowed and makes descriptor deliberately stale.
 f.stroke(a,layerId,3,3,B);const modified=f.raw(a.id,layerId),vv=f.ver(),modifiedImage=f.image(a.id)
 assert.notDeepEqual(modified,raw)
 assert.equal(f.call('native_contour.inspect',{assetId:a.id,layerId}).result.editable,false)
 assert.equal(f.e.call('native_contour.preview',{...req,expectedVersion:vv}).ok,false)
 assert.equal(f.e.call('native_contour.apply',{...req,expectedVersion:vv,fingerprint:snapped.fingerprint}).ok,false)
 assert.equal(f.ver(),vv);assert.equal(f.image(a.id),modifiedImage);assert.deepEqual(f.raw(a.id,layerId),modified)
 // Stale descriptor must not become falsely editable after archive roundtrip.
 const ar=f.call('editable_asset.export',{assetId:a.id}).result
 const pr=f.call('editable_asset.preview',{data:ar.data}).result
 const restored=f.call('editable_asset.restore',{data:ar.data,fingerprint:pr.fingerprint,expectedVersion:f.ver()}).result
 const rl=restored.asset.layers.find(l=>l.nativeContour)||restored.asset.layers.at(-1)
 assert.equal(f.call('native_contour.inspect',{assetId:restored.assetId,layerId:rl.id}).result.editable,false)
 assert.equal(f.image(restored.assetId),modifiedImage)
})

function brushFixture(f){
 const source=f.asset('Original handmade asymmetrical texture',7,6),sourceLayer=source.layers[0].id,sourceRaw=Buffer.alloc(7*6*4)
 for(const [x,y,c] of [[2,2,B],[4,2,C],[2,3,C],[3,3,B]])sourceRaw.set(pixel(c),(y*7+x)*4)
 f.write(source,sourceLayer,sourceRaw)
 const a=f.asset('Completely new eligible surface'),layer=a.layers[0].id,raw=Buffer.alloc(W*H*4)
 for(let y=3;y<29;y++)for(let x=3;x<29;x++)raw.set(pixel(A),point(x,y)*4)
 raw.set(pixel(B),point(13,13)*4);raw.set(pixel(A,128),point(15,15)*4)
 raw.fill(0,point(16,16)*4,point(16,16)*4+4)
 f.write(a,layer,raw)
 f.select(a.id,12,10,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Do not texture'})
 f.select(a.id,5,5,22,22)
 const settings={baseColors:[A],spacing:3,rotation:90,variation:'mirror-xy',seed:317,margin:1}
 const ref={sourceAssetId:source.id,sourceLayerId:sourceLayer,sourceRect:{x:2,y:2,width:3,height:2}}
 const target={assetId:a.id,layerId:layer,points:[[9,9],[14,12],[19,17],[25,24]]}
 return {source,sourceLayer,sourceRaw,a,layer,raw,settings,ref,target}
}
function presetSave(f,s,name='My authored grain'){
 const saved=f.call('material_brush_preset.save',{name,...s.ref,settings:s.settings,expectedVersion:f.ver()}).result
 return saved
}
test('reusable texture crop pin, exact rotation replay, honest stale detection and portable frozen import',t=>{
 const f=fixture(t),s=brushFixture(f),before=f.image(s.a.id),sourceBefore=f.image(s.source.id)
 const saved=presetSave(f,s),presetId=saved.preset.id
 assert.ok(presetId);assert.equal(f.image(s.a.id),before);assert.equal(f.image(s.source.id),sourceBefore)
 let v=f.ver()
 const args={presetId,...s.target,expectedVersion:v}
 const preview=f.call('material_brush_preset.preview',args).result
 const direct=f.call('material_brush.preview',{...s.target,...s.ref,...s.settings,expectedVersion:v}).result
 for(const key of ['before','after','changedMask','metrics'])assert.deepEqual(preview[key],direct[key])
 assert.equal(f.ver(),v);assert.equal(f.image(s.a.id),before)
 // Export is the independent frozen crop, not a link to original source.
 const exported=f.call('material_brush_preset.export',{presetId}).result
 const bytes=Buffer.from(exported.data,'base64'),pack=JSON.parse(bytes)
 assert.equal(pack.format,'spriteforge-material-brush');assert.deepEqual([pack.source.width,pack.source.height],[3,2])
 const exactCrop=Buffer.concat([s.sourceRaw.subarray((2*7+2)*4,(2*7+5)*4),s.sourceRaw.subarray((3*7+2)*4,(3*7+5)*4)])
 assert.deepEqual(Buffer.from(pack.source.rgba,'base64'),exactCrop)
 // Outside pin edit does not change source crop, preview pixels remain identical.
 f.stroke(s.source,s.sourceLayer,0,0,D);v=f.ver()
 const outside=f.call('material_brush_preset.preview',{...s.target,presetId,expectedVersion:v}).result
 assert.equal(outside.after,preview.after)
 // Edit inside selected crop invalidates pin. Reuse with old saved parameters must reject.
 f.stroke(s.source,s.sourceLayer,2,2,D);v=f.ver()
 const status=f.call('material_brush_preset.get',{presetId}).result
 assert.equal(status.preset.status,'stale')
 assert.equal(f.e.call('material_brush_preset.preview',{...s.target,presetId,expectedVersion:v}).ok,false)
 assert.equal(f.e.call('material_brush_preset.export',{presetId}).ok,false)
 assert.equal(f.e.call('material_brush_preset.apply',{...s.target,presetId,expectedVersion:v,fingerprint:outside.fingerprint}).ok,false)
 assert.equal(f.ver(),v);assert.equal(f.image(s.a.id),before)
 const refreshed=f.call('material_brush_preset.save',{presetId,name:'My authored grain',...s.ref,settings:s.settings,expectedVersion:v}).result.preset
 assert.equal(refreshed.status,'ready');assert.notEqual(refreshed.sourceFingerprint,saved.preset.sourceFingerprint)
 const fresh=f.call('material_brush_preset.preview',{...s.target,presetId,expectedVersion:f.ver()}).result
 assert.notEqual(fresh.after,preview.after)
 // Original source may now be removed. Native crop payload remains independent.
 f.call('asset.delete',{assetId:s.source.id});v=f.ver()
 const missing=f.call('material_brush_preset.get',{presetId}).result
 assert.equal(missing.preset.status,'missing')
 const bad={...pack,source:{...pack.source,rgba:Buffer.alloc(exactCrop.length,255).toString('base64')}}
 assert.equal(f.e.call('material_brush_preset.import',{data:Buffer.from(JSON.stringify(bad)).toString('base64'),name:'Bad forged texture',expectedVersion:v}).ok,false)
 assert.equal(f.ver(),v)
 f.call('style.update',{patch:{locked:true,palette:[A,B]}});v=f.ver()
 assert.equal(f.e.call('material_brush_preset.import',{data:exported.data,name:'Locked mismatch',expectedVersion:v}).ok,false)
 assert.equal(f.ver(),v)
 f.call('style.update',{patch:{locked:false}});v=f.ver()
 const imported=f.call('material_brush_preset.import',{data:exported.data,name:'Recovered crop',expectedVersion:v}).result
 assert.notEqual(imported.preset.id,presetId);assert.equal(f.ver(),v+1)
 const importedVersion=f.ver(),assetCount=f.call('workspace.inspect').result.assets.length
 assert.equal(f.e.call('material_brush_preset.import',{data:exported.data,name:'recovered crop',expectedVersion:importedVersion}).ok,false)
 assert.equal(f.ver(),importedVersion);assert.equal(f.call('workspace.inspect').result.assets.length,assetCount)
 const newArgs={presetId:imported.preset.id,...s.target,expectedVersion:f.ver()}
 const restored=f.call('material_brush_preset.preview',newArgs).result
 for(const key of ['before','after','changedMask','metrics'])assert.deepEqual(restored[key],preview[key])
 const applied=f.call('material_brush_preset.apply',{...newArgs,fingerprint:restored.fingerprint})
 assert.equal(applied.version,newArgs.expectedVersion+1);assert.equal(f.image(s.a.id),restored.after)
 const after=f.raw(s.a.id,s.layer)
 for(let i=3;i<after.length;i+=4)assert.equal(after[i],s.raw[i])
 assert.deepEqual([...after.subarray(point(12,10)*4,point(12,10)*4+4)],pixel(A))
 f.call('history.undo');assert.equal(f.image(s.a.id),before)
 f.call('history.redo');assert.equal(f.image(s.a.id),restored.after)
 f.call('history.undo')
 // Preset recipe/source and replay survive portable project reopen.
 const portable=f.call('project.export_file').result,project=f.call('project.import_file',{data:portable.data}).result.id
 const pv=f.call('workspace.inspect',{projectId:project}).version
 const reopened=f.call('material_brush_preset.preview',{projectId:project,...s.target,presetId:imported.preset.id,expectedVersion:pv}).result
 assert.equal(reopened.after,restored.after)
})
test('actual SDK CLI REST compact lean MCP share preview/apply on both saved contour and named texture preset',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-pilot18-independent-')),database=join(dir,'test.sqlite'),f=fixture(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const a=f.asset('Independent path route target'),contour=renderContour(f,a,first).r.layerId,s=brushFixture(f),preset=presetSave(f,s).preset.id
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'saved-drawing-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const req=async(tool,args)=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})});assert.equal(r.status,200);return (await r.json()).result}
  const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r}
  for(const [tool,q,imageKeys] of [
   ['native_contour.preview',{assetId:a.id,layerId:contour,...second},['data','layerData']],
   ['material_brush_preset.preview',{...s.target,presetId:preset},['before','after','changedMask']]
  ]){
   const version=f.ver(),args={...q,expectedVersion:version},local=f.call(tool,args).result
   assert.deepEqual((await sdk.call(tool,args)).result,local);assert.deepEqual(await req(tool,args),local)
   const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
   const remote=await invoke(tool,q,version),images=remote.content.filter(c=>c.type==='image')
   assert.equal(images.length,imageKeys.length,'MCP must emit all native review PNGs as image content')
   const merged={...remote.structuredContent.result}
   for(const [i,key] of imageKeys.entries()){assert.equal(typeof merged[key],'undefined','MCP duplicates base64 image payload');merged[key]=images[i].data}
   assert.deepEqual(merged,local);assert.equal(f.ver(),version)
   const apply=tool.replace('.preview','.apply')
   const applied=await invoke(apply,{...q,fingerprint:local.fingerprint},version)
   assert.equal(applied.structuredContent.version,version+1);assert.equal(f.ver(),version+1)
   assert.equal(f.image(q.assetId),local.data??local.after)
  }
 }finally{await client.close();await server.stop();sdk.close()}
})
