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
import {bitmap,color,decode,png,get,set} from '../core/raster.js'
import {digest} from '../core/store.js'

const PRE='reference_repair.preview',APPLY='reference_repair.apply'
const folder=new URL('../sample/guided-shape-reconstruction/holdouts/',import.meta.url)
const manifest=JSON.parse(readFileSync(new URL('homologous-benchmark.json',folder),'utf8'))
const file=n=>readFileSync(new URL(n,folder))
const read=s=>decode(Buffer.from(s,'base64'))
const shape=([x,y,width,height])=>({x,y,width,height})
function fixture(name){
 const info=manifest[name],original=readFileSync(new URL('../'+info.sourcePath,import.meta.url))
 assert.equal(digest(original),info.sourceSha256)
 const ground=decode(original),damageBytes=file(name+'-missing.png'),damage=decode(damageBytes)
 assert.equal(digest(ground.data),info.sourceRGBA);assert.equal(digest(damage.data),info.damage.rgbaSha256)
 const mask=decode(file(name+'-target-mask.png'))
 const rect=shape(info.holeRect)
 let actual=0
 for(let i=0;i<mask.data.length;i+=4){
  assert.ok(mask.data[i+3]===0||mask.data[i+3]===255)
  if(mask.data[i+3]){
   actual++;assert.equal(ground.data[i+3],255);assert.equal(damage.data[i+3],0)
  }else assert.deepEqual(damage.data.subarray(i,i+4),ground.data.subarray(i,i+4))
 }
 assert.equal(actual,rect.width*rect.height)
 return {info,ground,damageBytes,damage,mask,rect,original}
}
function harness(e){
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const snap=()=>structuredClone(e.store.load('woodland').p),ver=()=>call('workspace.inspect').version
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 const importAsset=(name,bytes)=>call('image.import',{name,png:bytes.toString('base64')}).result.asset
 const select=(assetId,r)=>call('selection.create_mask',{assetId,mode:'rectangle',...r})
 const refuse=(name,args)=>{const old=snap(),v=ver(),r=e.call(name,args);assert.equal(r.ok,false,name+' unexpectedly accepted');assert.equal(ver(),v);assert.deepEqual(snap(),old);return r}
 const prepare=(name,external=false,bytes)=>{
  const f=fixture(name),a=importAsset(name+' damage',bytes??f.damageBytes)
  const donor=external?importAsset(name+' donor original',f.original):a
  select(a.id,f.rect)
  const args={assetId:a.id,layerId:a.layers[0].id,donorAssetId:donor.id,donorLayerId:donor.layers[0].id,
   sourceRect:shape(f.info.donorRect),destination:{x:f.info.targetRect[0],y:f.info.targetRect[1]},transform:'translate'}
  return {f,a,donor,args}
 }
 return {call,snap,ver,render,importAsset,select,refuse,prepare}
}
function verifyExact(f,p){
 assert.equal(p.status,'ready',p.reason);assert.equal(p.canApply,true)
 const before=read(p.before),after=read(p.data),delta=read(p.changedMask)
 assert.deepEqual(before,f.damage);assert.deepEqual(after,f.ground)
 assert.equal(p.counts.selectedPixels,f.rect.width*f.rect.height);assert.equal(p.counts.addedPixels,p.counts.selectedPixels)
 let changed=0
 for(let i=0;i<after.data.length;i+=4){
  const differs=!after.data.subarray(i,i+4).equals(before.data.subarray(i,i+4))
  assert.equal(differs,!!f.mask.data[i+3])
  assert.equal(delta.data[i+3],differs?255:0)
  if(differs){changed++;assert.equal(before.data[i+3],0);assert.equal(after.data[i+3],255)}
 }
 assert.equal(changed,p.counts.selectedPixels)
}
test('actual paired gate posts and windows: exact missing-alpha repair, SDK CLI REST MCP parity and source/Undo/portable preservation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-reference-repair-qa-')),database=join(dir,'qa.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'independent-repair-parity',version:'1'})
 const h=harness(e);let server
 try{
  const gate=h.prepare('paired-gate-posts'),windows=h.prepare('paired-windows',true)
  h.call('asset.update',{assetId:gate.a.id,patch:{pivot:[.36,.84],anchor:[.5,.93],collision:{x:8,y:14,width:99,height:22},license:'CC0'}})
  let version=h.ver(),old=h.snap()
  const gateArgs={...gate.args,expectedVersion:version},winArgs={...windows.args,expectedVersion:version}
  const p=h.call(PRE,gateArgs).result,q=h.call(PRE,winArgs).result
  verifyExact(gate.f,p);verifyExact(windows.f,q)
  assert.equal(p.counts.contextPixels,95);assert.equal(p.counts.opaqueContextMatches,95);assert.equal(p.counts.contextMismatches,0)
  assert.equal(q.counts.contextPixels,324);assert.equal(q.counts.opaqueContextMatches,324);assert.equal(q.counts.contextMismatches,0)
  assert.deepEqual(h.snap(),old);assert.equal(h.ver(),version)
  const env={...process.env,SPRITEFORGE_DB:database}
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const invoke=(tool,args,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}})
  for(const [args,expected] of [[gateArgs,p],[winArgs,q]]){
   assert.deepEqual((await sdk.call(PRE,args)).result,expected)
   const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
   assert.equal(http.status,200);assert.deepEqual((await http.json()).result,expected)
   const {expectedVersion,...rest}=args,remote=await invoke(PRE,rest,expectedVersion)
   assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
   const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
   assert.equal(images.length,3)
   assert.deepEqual(new Set(images),new Set([expected.data,expected.before,expected.changedMask]))
   for(const k of ['data','before','changedMask'])assert.equal(remote.structuredContent.result[k],undefined)
   assert.deepEqual({...remote.structuredContent.result,data:expected.data,before:expected.before,changedMask:expected.changedMask},expected)
   const text=remote.content.filter(c=>c.type==='text').map(c=>c.text).join('')
   for(const img of images)assert.ok(!text.includes(img.slice(0,160)))
  }
  assert.equal(h.ver(),version);assert.deepEqual(h.snap(),old)
  h.refuse(APPLY,{...gateArgs,fingerprint:p.fingerprint,approved:false})
  h.refuse(APPLY,{...gateArgs,fingerprint:'0'.repeat(64),approved:true})
  h.refuse(APPLY,{...gateArgs,transform:'flipX',fingerprint:p.fingerprint,approved:true})
  h.call('asset.update',{assetId:gate.a.id,patch:{description:'Changed review state'}})
  version=h.ver();old=h.snap()
  for(const v of [gateArgs.expectedVersion,version]){
   h.refuse(APPLY,{...gate.args,expectedVersion:v,fingerprint:p.fingerprint,approved:true})
   assert.deepEqual(h.snap(),old)
  }
  const fresh=h.call(PRE,{...gate.args,expectedVersion:version}).result
  const made=await invoke(APPLY,{...gate.args,approved:true,fingerprint:fresh.fingerprint},version)
  assert.equal(made.structuredContent.ok,true,JSON.stringify(made.structuredContent.error));assert.equal(made.structuredContent.version,version+1)
  const id=made.structuredContent.result.assetId
  assert.notEqual(id,gate.a.id);assert.equal(h.render(id),fresh.data);assert.equal(h.render(gate.a.id),p.before)
  assert.deepEqual(h.snap().assets[gate.a.id],old.assets[gate.a.id])
  for(const k of ['pivot','anchor','collision','license','width','height'])assert.deepEqual(h.snap().assets[id][k],old.assets[gate.a.id][k])
  h.call('history.undo');assert.deepEqual(h.snap(),old)
  h.call('history.redo');assert.equal(h.render(id),fresh.data)
  // Cross-asset donor and target may also be copied; donor remains byte-identical.
  const wVersion=h.ver(),wOld=h.snap(),wFresh=h.call(PRE,{...windows.args,expectedVersion:wVersion}).result
  const wCopy=h.call(APPLY,{...windows.args,expectedVersion:wVersion,fingerprint:wFresh.fingerprint,approved:true})
  assert.deepEqual(read(h.render(wCopy.result.assetId)),windows.f.ground)
  assert.deepEqual(h.snap().assets[windows.donor.id],wOld.assets[windows.donor.id])
  assert.equal(wCopy.version,wVersion+1)
  const portable=h.call('project.export_file').result.data,opened=h.call('project.import_file',{data:portable}).result.id
  assert.equal(h.render(id,opened),fresh.data)
  assert.deepEqual(read(h.render(wCopy.result.assetId,opened)),windows.f.ground)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})

test('context mismatch/mirror/offset/insufficient donor abstain; occupied, partial alpha, protected and sibling covered targets cannot silently write',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const h=harness(e),gate=h.prepare('paired-gate-posts')
 function abstain(args){
  const old=h.snap(),v=h.ver(),p=h.call(PRE,{...args,expectedVersion:v}).result
  assert.equal(p.status,'abstain',JSON.stringify(p.counts));assert.equal(p.canApply,false)
  assert.equal(p.data,p.before)
  assert.equal(p.counts.addedPixels,0)
  assert.deepEqual(h.snap(),old);assert.equal(h.ver(),v)
  h.refuse(APPLY,{...args,expectedVersion:v,fingerprint:p.fingerprint,approved:true})
  return p
 }
 const mirror=abstain({...gate.args,transform:'flipX'});assert.equal(mirror.counts.contextMismatches,36)
 const wrongOffset=abstain({...gate.args,destination:{x:gate.args.destination.x+1,y:gate.args.destination.y}});assert.ok(wrongOffset.counts.contextMismatches>0)
 // A donor exactly the hole size has zero surviving context, despite an apparently valid copy.
 const insufficient=abstain({...gate.args,sourceRect:{x:8,y:21,width:5,height:9},destination:{x:104,y:21}})
 assert.equal(insufficient.counts.contextPixels,0)
 const sign=h.prepare('asymmetric-sign'),bad=abstain(sign.args)
 assert.equal(bad.counts.contextMismatches,24);assert.equal(bad.counts.contextPixels,26)
 // Opaque target and partial alpha are not an invitation to overwrite.
 const opaque=h.prepare('paired-gate-posts',false,file('paired-gate-posts-wrong-opaque.png'))
 h.refuse(PRE,{...opaque.args,expectedVersion:h.ver()})
 const f=fixture('paired-gate-posts'),partial={...f.damage,data:Buffer.from(f.damage.data)}
 set(partial,f.rect.x,f.rect.y,[111,79,56,127])
 const p=h.prepare('paired-gate-posts',false,png(partial))
 h.refuse(PRE,{...p.args,expectedVersion:h.ver()})
 // Saved guard on a single EMPTY pixel must remain absolute protection.
 h.select(gate.a.id,{x:gate.f.rect.x,y:gate.f.rect.y,width:1,height:1})
 h.call('protected_regions.save',{assetId:gate.a.id,name:'Do not infer this missing pixel'})
 h.select(gate.a.id,gate.f.rect)
 h.refuse(PRE,{...gate.args,expectedVersion:h.ver()})
 // On a separate asset, an unrelated overlay over the target hole is also forbidden.
 const covered=h.prepare('paired-gate-posts'),upper=h.call('layer.create',{assetId:covered.a.id,name:'Separate target overlay'}).result.layerId
 h.call('draw.set_pixel',{assetId:covered.a.id,layerId:upper,x:covered.f.rect.x,y:covered.f.rect.y,color:'#776699'})
 h.refuse(PRE,{...covered.args,expectedVersion:h.ver()})
 // Hole in the donor payload is not assumed missing on the destination.
 const donorImage={...f.ground,data:Buffer.from(f.ground.data)}
 set(donorImage,8,21,[0,0,0,0])
 const donor=h.importAsset('Donor itself incomplete',png(donorImage)),target=h.prepare('paired-gate-posts')
 const unresolved=abstain({...target.args,donorAssetId:donor.id,donorLayerId:donor.layers[0].id})
 assert.ok(unresolved.counts.unresolvedDonorPixels>=1)
})

test('explicit mirrored donor axes preserve exact multicolor context and locked palette rejects unapproved donor RGBs',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const h=harness(e)
 for(const transform of ['flipX','flipY']){
  const image=bitmap(22,12),colors=['#354538','#54765b','#9ab978','#c18459']
  const sourceRect={x:1,y:1,width:8,height:9},destination={x:12,y:1}
  for(let y=0;y<sourceRect.height;y++)for(let x=0;x<sourceRect.width;x++){
   if((x===0&&y===0)||(x===7&&y===8))continue
   const ink=color(colors[(x+2*y+Math.floor(x/2))%colors.length])
   set(image,sourceRect.x+x,sourceRect.y+y,ink)
   set(image,destination.x+(transform==='flipX'?sourceRect.width-1-x:x),destination.y+(transform==='flipY'?sourceRect.height-1-y:y),ink)
  }
  const damage={...image,data:Buffer.from(image.data)},hole={x:14,y:4,width:3,height:3}
  for(let y=hole.y;y<hole.y+hole.height;y++)for(let x=hole.x;x<hole.x+hole.width;x++)set(damage,x,y,[0,0,0,0])
  const a=h.importAsset('Native mirrored technical control '+transform,png(damage))
  h.select(a.id,hole)
  const q={assetId:a.id,layerId:a.layers[0].id,donorAssetId:a.id,donorLayerId:a.layers[0].id,sourceRect,destination,transform}
  const old=h.snap(),r=h.call(PRE,{...q,expectedVersion:h.ver()}).result
  assert.equal(r.status,'ready');assert.equal(r.counts.addedPixels,9)
  assert.ok(r.counts.transparentContextMatches>=2);assert.ok(r.counts.contextColors>=2)
  assert.deepEqual(read(r.data),image);assert.deepEqual(h.snap(),old)
  const wrong=h.call(PRE,{...q,transform:'translate',expectedVersion:h.ver()}).result
  assert.equal(wrong.status,'abstain');assert.ok(wrong.counts.contextMismatches>0)
  h.call('style.update',{patch:{palette:['#000000'],locked:true}})
  const lock=h.call(PRE,{...q,expectedVersion:h.ver()}).result
  assert.equal(lock.status,'abstain');assert.equal(lock.reason,'outside-locked-palette')
  assert.equal(lock.outsidePalettePixels,9);assert.equal(lock.before,lock.data)
  h.refuse(APPLY,{...q,expectedVersion:h.ver(),fingerprint:lock.fingerprint,approved:true})
  h.call('style.update',{patch:{locked:false}})
 }
})
