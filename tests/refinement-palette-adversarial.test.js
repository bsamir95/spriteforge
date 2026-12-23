import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { digest } from "../core/store.js"
import { bitmap, color, decode, png, set } from '../core/raster.js'

const tool = 'pixel_refinement.palette_'
const pins = ['#d7bd68']
const shades = ['#4a3027','#694735','#886348','#ad825b','#3e5c4c','#59755c','#73916c','#8aab78','#d7bd68','#638fa7','#37576c','#e1c5a1']
const native = data => decode(Buffer.from(data, 'base64'))
const rgb = b => new Set(Array.from({length:b.w*b.h},(_,i)=>b.data[i*4+3] ? '#'+b.data.subarray(i*4,i*4+3).toString('hex') : null).filter(Boolean))
const alpha = b => Array.from({length:b.w*b.h},(_,i)=>b.data[i*4+3])
const rawRGBA = b => Buffer.from(b.data)
function assertMapping(input,output,palette,keep=[]) {
  assert.equal(output.w,input.w);assert.equal(output.h,input.h)
  assert.deepEqual(alpha(output),alpha(input),'alpha plane and silhouette must be exact')
  const allowed=new Set(palette.map(c=>c.toLowerCase()))
  for(let i=0;i<input.data.length;i+=4) {
    if(!input.data[i+3]) {
      assert.deepEqual([...output.data.subarray(i,i+4)],[0,0,0,0])
      continue
    }
    const from='#'+input.data.subarray(i,i+3).toString('hex')
    const to='#'+output.data.subarray(i,i+3).toString('hex')
    assert.ok(allowed.has(to),to+' outside reviewed palette')
    if(keep.includes(from))assert.equal(to,from,'rare pinned visible color changed')
  }
}
function fixture(t) {
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const call=(name,args={})=>{const r=e.call(name,args);assert.equal(r.ok,true,name+': '+r.error?.message);return r}
  const version=()=>call('workspace.inspect').version
  const snapshot=()=>structuredClone(e.store.load('woodland').p)
  const render=(assetId,frame=0,projectId)=>native(call('render.preview',{assetId,frame,...(projectId?{projectId}:{})}).result.data)
  const review=args=>call(tool+'preview',{...args,expectedVersion:version()})
  const save=(args,p,extra={})=>call(tool+'create_copy',{...args,...extra,expectedVersion:p.version,fingerprint:p.result.fingerprint})
  const fail=(name,args)=>{const before=snapshot(),v=version(),r=e.call(name,args);assert.equal(r.ok,false,'unexpected success: '+name);assert.equal(version(),v);assert.deepEqual(snapshot(),before);return r}
  const imported=(b,name='Independent palette fixture')=>call('image.import',{name,png:png(b).toString('base64')}).result.assetId
  return {e,call,version,snapshot,render,review,save,fail,imported}
}
function uniqueFrame(frame=0) {
  const b=bitmap(12,8)
  // A different visible hue/material family in each drawing; no accidental hard edges masked by transparency.
  for(let y=1;y<7;y++)for(let x=1;x<11;x++) {
    if((x===1||x===10)&&(y===1||y===6))continue
    const idx=frame===0?(x+y)%4:4+(x+y)%4
    set(b,x,y,color(shades[idx]))
  }
  set(b,1,2,color(shades[8])); // rare exact pin in both drawings
  set(b,10,4,[...color(shades[9+frame]).slice(0,3),frame?83:127])
  set(b,5,5,[...color(shades[frame?11:2]).slice(0,3),1])
  return b
}
function makeAnimation(f) {
  const a=uniqueFrame(0),b=uniqueFrame(1),sheet=bitmap(a.w*3,a.h)
  for(let y=0;y<a.h;y++)for(let frame=0;frame<3;frame++){
    const im=frame===1?b:a
    im.data.copy(sheet.data,(y*sheet.w+frame*a.w)*4,y*a.w*4,(y+1)*a.w*4)
  }
  const sheetId=f.imported(sheet)
  const assetId=f.call('spritesheet.slice',{assetId:sheetId,width:a.w,height:a.h}).result.assetId
  f.call('asset.update',{assetId,patch:{pivot:[.17,.82],anchor:[.4,.91],collision:{x:2,y:3,width:7,height:4},license:'CC0',pixelScale:1}})
  for(let index=0;index<3;index++) f.call('timeline.frame',{assetId,index,action:'update',duration:[75,230,140][index],tag:'action',event:['prepare','impact','release'][index]})
  f.call('timeline.clip',{assetId,tag:'action',direction:'right',loop:false,order:[1,0,1,2]})
  f.call('game.socket',{assetId,name:'grip',point:[8,5]})
  f.call('game.frame_boxes',{assetId,index:1,hitboxes:[{name:'contact',x:4,y:3,width:3,height:2}]})
  return assetId
}

test('adversarial adaptive palette: shared visible palette, exact partial alpha, rare pin, metadata, source and reversible portable copy',t=>{
 const f=fixture(t),assetId=makeAnimation(f),frames=[0,1,2].map(i=>f.render(assetId,i))
 assert.deepEqual(rawRGBA(frames[0]),rawRGBA(frames[2]))
 assert.notDeepEqual(rawRGBA(frames[0]),rawRGBA(frames[1]))
 const base={assetId,maxColors:4,pinnedColors:pins,acknowledgeRasterBake:true}
 const before=f.snapshot(),v=f.version()
 f.fail(tool+'preview',{...base,acknowledgeRasterBake:false,expectedVersion:v})
 const previews=[0,1,2].map(previewFrame=>f.review({...base,previewFrame}))
 for(let i=0;i<3;i++){
  const p=previews[i].result
  assert.deepEqual(native(p.before),frames[i])
  assert.deepEqual(p.palette,previews[0].result.palette,'preview frame must not change the shared quantizer')
  assert.ok(p.palette.length<=4)
  assert.ok(p.palette.includes(pins[0]))
  assert.equal(p.metrics.frameCount,3)
  assert.equal(p.metrics.uniqueFrames,2)
  assertMapping(frames[i],native(p.data),p.palette,pins)
 }
 assert.equal(previews[0].result.data,previews[2].result.data)
 assert.equal(f.version(),v);assert.deepEqual(f.snapshot(),before)
 const p=previews[1],args={...base,previewFrame:1}
 f.fail(tool+'create_copy',{...args,expectedVersion:v,fingerprint:'0'.repeat(64)})
 f.fail(tool+'create_copy',{...args,maxColors:3,expectedVersion:v,fingerprint:p.result.fingerprint})
 const created=f.save(args,p,{name:'Independent quantized animation'}),id=created.result.assetId
 assert.notEqual(id,assetId);assert.equal(created.version,v+1)
 const source=before.assets[assetId],after=f.snapshot(),copy=after.assets[id]
 assert.deepEqual(after.assets[assetId],source)
 assert.equal(copy.frames.length,3);assert.equal(copy.layers.length,1)
 assert.deepEqual(copy.frames.map(({duration,tag,event})=>({duration,tag,event})),source.frames.map(({duration,tag,event})=>({duration,tag,event})))
 for(const k of ['pivot','anchor','collision','clips','pixelScale'])assert.deepEqual(copy[k],source[k],k)
 const all=new Set()
 for(let i=0;i<3;i++){
  const current=f.render(id,i)
  assert.deepEqual(current,native(previews[i].result.data))
  for(const c of rgb(current))all.add(c)
  const srcGame=f.call('game.inspect',{assetId,index:i}).result,dstGame=f.call('game.inspect',{assetId:id,index:i}).result
  for(const k of ['hitboxes','hurtboxes','sockets'])assert.deepEqual(dstGame[k]??[],srcGame[k]??[],k+' frame '+i)
 }
 assert.ok(all.size<=4);assert.ok(all.has(pins[0]))
 f.fail(tool+'create_copy',{...args,expectedVersion:v,fingerprint:p.result.fingerprint})
 f.call('history.undo');assert.deepEqual(f.snapshot(),before)
 f.call('history.redo');assert.deepEqual(f.render(id,1),native(p.result.data))
 const data=f.call('project.export_file').result.data,opened=f.call('project.import_file',{data}).result.id
 assert.deepEqual(f.render(id,1,opened),native(p.result.data))
})
test('locked project adaptive palette rejects impossible pins, stale version/profile; original pixels remain untouched',t=>{
 const f=fixture(t),assetId=f.imported(uniqueFrame(0)),original=f.render(assetId)
 const palette=['#4a3027','#886348','#d7bd68','#425865','#102030','#e0ccb4']
 f.call('style.update',{patch:{palette,locked:true}})
 const args={assetId,maxColors:3,pinnedColors:pins}
 const v=f.version(),before=f.snapshot()
 for(const invalid of [
   {pinnedColors:['#694735']}, // visible but not allowed by project lock
   {pinnedColors:['#102030']}, // allowed but absent in source
   {pinnedColors:[pins[0],pins[0]]},
   {maxColors:2,pinnedColors:['#4a3027','#886348','#d7bd68']}
 ]) f.fail(tool+'preview',{...args,...invalid,expectedVersion:v})
 const p=f.review(args)
 assert.ok(p.result.palette.every(c=>palette.includes(c)))
 assert.equal(p.result.metrics.paletteLocked,true);assertMapping(original,native(p.result.data),p.result.palette,pins)
 assert.equal(f.version(),v);assert.deepEqual(f.snapshot(),before)
 f.call('style.update',{patch:{palette:palette.filter(c=>c!=='#886348')}})
 const next=f.version()
 f.fail(tool+'create_copy',{...args,expectedVersion:v,fingerprint:p.result.fingerprint})
 f.fail(tool+'create_copy',{...args,expectedVersion:next,fingerprint:p.result.fingerprint})
 const fresh=f.review(args),copy=f.save(args,fresh).result.assetId
 assertMapping(original,f.render(copy),fresh.result.palette,pins)
 assert.deepEqual(f.render(assetId),original)
})
test('deterministic tie, unchanged small palette and transparent/empty handling remain honest',t=>{
 const f=fixture(t),b=bitmap(8,8)
 for(const [x,y,c] of [[1,1,'#910000'],[6,1,'#009100'],[1,6,'#000091'],[6,6,'#919100']])set(b,x,y,color(c))
 const assetId=f.imported(b),original=f.render(assetId)
 const args={assetId,maxColors:2}
 const p=f.review(args),q=f.review(args)
 assert.equal(p.result.fingerprint,q.result.fingerprint)
 assert.equal(p.result.data,q.result.data)
 assertMapping(original,native(p.result.data),p.result.palette)
 assert.ok(p.result.palette.every(c=>rgb(original).has(c)),'unlocked medoids are original source colors')
 const exact=f.review({...args,maxColors:64})
 assert.deepEqual(native(exact.result.data),original)
 assert.equal(exact.result.metrics.changedPixels,0)
 f.fail(tool+'create_copy',{...args,maxColors:64,expectedVersion:exact.version,fingerprint:exact.result.fingerprint})
 const before=f.snapshot(),v=f.version()
 const blank=f.imported(bitmap(8,8),'Blank')
 const r=f.e.call(tool+'preview',{assetId:blank,maxColors:2,expectedVersion:f.version()})
 // An empty asset must either fail explicitly, or present exactly zero visible colors without inventing a pixel.
 if(r.ok){
  assert.equal(r.result.metrics.visiblePixels,0)
  assert.equal(rgb(native(r.result.data)).size,0)
 }else assert.ok(r.error?.message)
 assert.deepEqual(f.snapshot().assets[assetId],before.assets[assetId])
 assert.ok(f.version()>=v)
})

test('real CLI, SDK and compact lean MCP share before/after preview and reviewed raster copy',async t=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {spawnSync}=await import('node:child_process')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const {studio}=await import('../sdk.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-palette-adversarial-')),database=join(dir,'studio.sqlite')
 const sdk=studio({database}),client=new Client({name:'independent-palette-qa',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 try{
  const imported=await sdk.call('image.import',{name:'Transport fixture',png:png(uniqueFrame(1)).toString('base64')})
  const assetId=imported.result.assetId,args={assetId,maxColors:4,pinnedColors:pins,expectedVersion:imported.version}
  const before=await sdk.call('render.preview',{assetId}),p=await sdk.call(tool+'preview',args)
  const cli=spawnSync(process.execPath,['cli.js',tool+'preview',JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout)
  const c=JSON.parse(cli.stdout)
  assert.equal(c.result.data,p.result.data);assert.equal(c.result.before,p.result.before);assert.equal(c.result.fingerprint,p.result.fingerprint)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...rest}=args
  const invoke=(name,a,v)=>client.callTool({name:'system.invoke',arguments:{tool:name,args:a,expectedVersion:v}})
  const m=await invoke(tool+'preview',rest,expectedVersion)
  assert.equal(m.structuredContent.ok,true,JSON.stringify(m.structuredContent.error))
  assert.equal(m.structuredContent.result.fingerprint,p.result.fingerprint)
  const images=m.content.filter(c=>c.type==='image').map(i=>i.data)
  assert.equal(images.length,2);assert.deepEqual(new Set(images),new Set([p.result.before,p.result.data]))
  const text=m.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  for(const img of images)assert.ok(!text.includes(img.slice(0,100)),'base64 image duplicated into MCP text')
  const made=await invoke(tool+'create_copy',{...rest,fingerprint:p.result.fingerprint,name:'Transport copy'},expectedVersion)
  assert.equal(made.structuredContent.ok,true,JSON.stringify(made.structuredContent.error))
  const copy=made.structuredContent.result.assetId
  assert.equal((await sdk.call('render.preview',{assetId:copy})).result.data,p.result.data)
  assert.equal((await sdk.call('render.preview',{assetId})).result.data,before.result.data)
 }finally{try{await client.close()}finally{await sdk.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}}
})

test('asset protection pins exact original visible RGB and persists geometry, rejects impossible budgets',t=>{
 const f=fixture(t),assetId=f.imported(uniqueFrame(0))
 const original=f.render(assetId),coords=[[4,2],[5,2]],offsets=coords.map(([x,y])=>(y*original.w+x)*4)
 f.call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:2,width:2,height:1})
 f.call('protected_regions.save',{assetId,name:'Keep this native texture'})
 f.call('selection.create_mask',{assetId,mode:'clear'})
 const expected=[...new Set(offsets.map(at=>'#'+original.data.subarray(at,at+3).toString('hex')))].sort()
 assert.equal(expected.length,2)
 const args={assetId,maxColors:3,pinnedColors:pins}
 f.fail(tool+'preview',{...args,maxColors:2,expectedVersion:f.version()})
 const p=f.review(args)
 assert.deepEqual([...p.result.metrics.protectedColors].sort(),expected)
 for(const at of offsets)assert.deepEqual(native(p.result.data).data.subarray(at,at+4),original.data.subarray(at,at+4))
 const id=f.save(args,p).result.assetId
 for(const at of offsets)assert.deepEqual(f.render(id).data.subarray(at,at+4),original.data.subarray(at,at+4))
 assert.deepEqual(f.call('protected_regions.list',{assetId:id}).result.regions,f.call('protected_regions.list',{assetId}).result.regions)
 const lockedPalette=shades.filter(c=>c!==expected[0])
 f.call('style.update',{patch:{palette:lockedPalette,locked:true}})
 f.fail(tool+'preview',{...args,expectedVersion:f.version()})
})
test('linked terrain atlases and out-of-budget unique colors fail closed instead of dropping metadata',t=>{
 const f=fixture(t)
 const tileset=f.call('tileset.save',{system:'blob47',preset:'project',surface:'natural',seed:2,grid:['0000','0110','0010','0000']}).result.assetId
 f.fail(tool+'preview',{assetId:tileset,maxColors:8,acknowledgeRasterBake:true,expectedVersion:f.version()})
 const b=bitmap(100,90)
 for(let i=0;i<b.w*b.h;i++)b.data.set([(i>>8)&255,i&255,77,255],i*4)
 const id=f.imported(b,'8192-cap oversize')
 assert.match(f.fail(tool+'preview',{assetId:id,maxColors:32,expectedVersion:f.version()}).error.message,/8192|distinct visible/i)
})

test('long escaped source provenance remains digest-pinned valid copy JSON',t=>{
 const f=fixture(t),assetId=f.imported(uniqueFrame(0))
 const portable=JSON.parse(Buffer.from(f.call('project.export_file').result.data,'base64'))
 const provenance='escaped"\\metadata\n'.repeat(196)
 assert.ok(provenance.length<4096&&JSON.stringify(provenance).length>4096)
 portable.project.assets[assetId].provenance=provenance
 const projectId=f.call('project.import_file',{data:Buffer.from(JSON.stringify(portable)).toString('base64')}).result.id
 const expectedVersion=f.call('workspace.inspect',{projectId}).version
 const args={projectId,assetId,maxColors:3,pinnedColors:pins,expectedVersion}
 const p=f.call(tool+'preview',args),made=f.call(tool+'create_copy',{...args,fingerprint:p.result.fingerprint})
 const copy=made.result.assetId,raw=f.e.store.load(projectId).p.assets
 assert.equal(raw[assetId].provenance,provenance)
 const result=JSON.parse(raw[copy].provenance)
 assert.equal(result.sourceProvenanceSha256,digest(provenance))
 assert.equal(result.sourceAssetId,assetId)
 assert.equal(result.fingerprint,p.result.fingerprint)
 assert.deepEqual(f.render(copy,0,projectId),native(p.result.data))
})
