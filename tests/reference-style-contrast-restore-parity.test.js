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
import {bitmap,decode,png,set,get,hex} from '../core/raster.js'
import {digest} from '../core/store.js'

const PRE='reference_style.adapt_preview',APPLY='reference_style.adapt_apply'
const files=new URL('../sample/intelligent-reconstruction/independent/',import.meta.url)
const sourceFile=new URL('../sample/asset-production-pro/pilot3/slate.png',import.meta.url)
const target=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0'],base=target.slice(0,4)
const read=data=>decode(Buffer.from(data,'base64')),getFile=file=>readFileSync(new URL(file,files))
const hashes={
 'slate-compressed.png':'7456f653eaa6cd8ca0139a2cdb0d6faeb082b17bda7741adb456a02ad73a76b5',
 'slate-flat.png':'dda8e164cfe6fe756cd924b3ae02a16139d4653bd6ef86b7882bd6551659dae1',
 'slate-noisy.png':'ae29b455484af63c9ff004f09283e39e1b12d33239b9b708b4c8c60741ce2038',
 'slate-stone-role-mask.png':'7caf7233112de646e5cfa3dd5a34f5cd3199eebe9c80b3982c3830109a6803fb'
}
function pinnedFile(file){const bytes=getFile(file);assert.equal(digest(bytes),hashes[file]);return bytes}
const role=decode(pinnedFile('slate-stone-role-mask.png')),sourceBytes=readFileSync(sourceFile),ground=decode(sourceBytes)
assert.equal(digest(sourceBytes),'54fc1b5997c0a92b03bd8e56d6c3b8ed4f44836ffc755fe53ff00c5a7d93f236')
function light(rgb){
 const [r,g,b]=rgb.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4})
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
 return .2104542553*l+.793617785*m-.0040720468*s
}
function countGroundEdges(after){
 let sourceStrong=0,recovered=0,newStrong=0,reversed=0
 const eligible=(x,y)=>get(role,x,y)[3]===255
 for(let y=0;y<ground.h;y++)for(let x=0;x<ground.w;x++)if(eligible(x,y))for(const [u,v] of [[x+1,y],[x,y+1]])if(eligible(u,v)){
  const old=light(get(ground,x,y))-light(get(ground,u,v)),next=light(get(after,x,y))-light(get(after,u,v))
  if(Math.abs(old)>=.025){sourceStrong++;if(Math.abs(next)>=.025){if(old*next>0)recovered++;else reversed++}}
  else if(Math.abs(next)>=.025)newStrong++
 }
 return {sourceStrong,recovered,newStrong,reversed}
}
function makeHarness(e){
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const snap=()=>structuredClone(e.store.load('woodland').p)
 const ver=()=>call('workspace.inspect').version
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 function split(bytes,name){
  const im=decode(bytes),a=call('image.import',{name,png:bytes.toString('base64')}).result.asset,aux=bitmap(im.w,im.h)
  let p
  for(let y=0;y<im.h&&!p;y++)for(let x=0;x<im.w;x++)if(get(im,x,y)[3]===255&&!get(role,x,y)[3]){p=[x,y];break}
  set(aux,...p,[255,255,255,255])
  const q={assetId:a.id,layerId:a.layers[0].id,parts:[{name:'Frozen stone role',mask:pinnedFile('slate-stone-role-mask.png').toString('base64')},{name:'Unedited ink point',mask:png(aux).toString('base64')}],expectedVersion:ver()}
  const p0=call('reference_component.multi_preview',q).result
  const r=call('reference_component.multi_apply',{...q,fingerprint:p0.fingerprint}).result
  assert.deepEqual(read(render(r.assetId)),im)
  assert.deepEqual(read(render(a.id)),im)
  return {assetId:r.assetId,layerId:r.parts[0].layerId,sourceId:a.id}
 }
 const refuse=(tool,args)=>{const before=snap(),v=ver(),r=e.call(tool,args);assert.equal(r.ok,false,'Unexpected success '+tool);assert.equal(ver(),v);assert.deepEqual(snap(),before);return r}
 const profile=()=>call('style.update',{patch:{materials:{stone:base},palette:target,locked:true}})
 return {call,snap,ver,render,split,refuse,profile}
}
const partFor=layerId=>({layerId,projectMaterial:'stone',mode:'restore-ordered-contrast',contrastPalette:target})
test('actual frozen five-tone slate: exact source restoration and 572 strong edge identities; all public transports and Undo/reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-contrast-restore-qa-')),database=join(dir,'qa.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'independent-ordered-contrast-qa',version:'1'})
 let server
 const {call,snap,ver,render,split,refuse,profile}=makeHarness(e)
 try{
  profile()
  const bytes=pinnedFile('slate-compressed.png'),{assetId,layerId,sourceId}=split(bytes,'Frozen five-tone slate compressed')
  call('asset.update',{assetId,patch:{pivot:[.37,.81],anchor:[.54,.95],collision:{x:9,y:23,width:36,height:16},license:'CC0'}})
  const args={assetId,parts:[partFor(layerId)],expectedVersion:ver()},old=snap()
  const legacy=call(PRE,{...args,parts:[{layerId,projectMaterial:'stone'}]}).result
  assert.equal(legacy.outputSha256,'3172c20b8a1811513092960ba508a7e9f95d39dc452aac61add3ae59a682ea36')
  assert.equal(legacy.parts[0].contrastRestoration,undefined)
  const p=call(PRE,args).result
  const before=read(p.before),after=read(p.after),mask=read(p.changedMask)
  assert.deepEqual(before,decode(bytes));assert.deepEqual(after,ground)
  assert.equal(p.outputSha256,'de1873c323da0a69d297f7238f00faf501d8cf921bb8738ad063a8f1ea262ad8')
  assert.equal(p.changedPixels,1113);assert.equal(p.parts[0].metrics.editablePixels,1113)
  assert.deepEqual(p.parts[0].contrastPalette,target)
  assert.equal(p.parts[0].contrastRestoration.sourceToneCount,5);assert.equal(p.parts[0].contrastRestoration.targetToneCount,5);assert.equal(p.parts[0].contrastRestoration.collapsedEligibleTones,0)
  assert.deepEqual(countGroundEdges(after),{sourceStrong:572,recovered:572,newStrong:0,reversed:0})
  let changed=0
  for(let i=0;i<before.data.length;i+=4){
   const a=after.data.subarray(i,i+4),b=before.data.subarray(i,i+4)
   const differs=!a.equals(b)
   assert.equal(a[3],b[3]);assert.equal(mask.data[i+3],differs?255:0)
   if(differs){changed++;assert.equal(role.data[i+3],255);assert.ok(target.includes(hex(a)))}
  }
  assert.equal(changed,1113)
  assert.deepEqual(snap(),old);assert.equal(ver(),args.expectedVersion)
  const env={...process.env,SPRITEFORGE_DB:database}
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  server=await testServer(database)
  const res=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
  assert.equal(res.status,200);assert.deepEqual((await res.json()).result,p)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const invoke=(name,args,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool:name,args,expectedVersion}})
  const {expectedVersion,...rest}=args,remote=await invoke(PRE,rest,expectedVersion)
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.deepEqual(images,[p.before,p.after,p.changedMask])
  assert.deepEqual({...remote.structuredContent.result,before:images[0],after:images[1],changedMask:images[2]},p)
  const text=remote.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  for(const img of images)assert.ok(!text.includes(img.slice(0,160)))
  assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)
  refuse(APPLY,{...args,approved:false,fingerprint:p.fingerprint})
  refuse(APPLY,{...args,approved:true,fingerprint:legacy.fingerprint})
  call('asset.update',{assetId,patch:{description:'Review invalidation'}})
  const now=ver(),state=snap()
  for(const v of [expectedVersion,now])assert.equal(refuse(APPLY,{...rest,expectedVersion:v,approved:true,fingerprint:p.fingerprint}).error.code,'CONFLICT')
  const fresh=call(PRE,{...rest,expectedVersion:now}).result
  const saved=await invoke(APPLY,{...rest,approved:true,fingerprint:fresh.fingerprint},now)
  assert.equal(saved.structuredContent.ok,true,JSON.stringify(saved.structuredContent.error));assert.equal(saved.structuredContent.version,now+1)
  const id=saved.structuredContent.result.assetId
  assert.notEqual(id,assetId);assert.equal(render(id),fresh.after);assert.equal(render(assetId),p.before);assert.equal(render(sourceId),p.before)
  for(const k of ['pivot','anchor','collision','license','width','height'])assert.deepEqual(snap().assets[id][k],state.assets[assetId][k])
  assert.deepEqual(snap().assets[assetId],state.assets[assetId])
  call('history.undo');assert.deepEqual(snap(),state)
  call('history.redo');assert.equal(render(id),fresh.after)
  const portable=call('project.export_file').result.data,reopen=call('project.import_file',{data:portable}).result.id
  assert.equal(render(id,reopen),fresh.after);assert.equal(e.store.load(reopen).p.assets[id].layers.length,3)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})

test('contrast restoration rejects flat, noisy, adequate, mismatched and unsupported tone evidence; pin/guard remain exact',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const {call,snap,ver,render,split,refuse,profile}=makeHarness(e);profile()
 for(const [name,bytes] of [['flat',pinnedFile('slate-flat.png')],['noisy',pinnedFile('slate-noisy.png')],['already adequate',sourceBytes]]){
  const a=split(bytes,name),q={assetId:a.assetId,parts:[partFor(a.layerId)],expectedVersion:ver()}
  refuse(PRE,q);assert.deepEqual(read(render(a.assetId)),decode(bytes))
 }
 const bytes=pinnedFile('slate-compressed.png'),im=decode(bytes)
 // Keep exactly one sample of the highest source rank to exercise support, not merely distinct-count rejection.
 const weak={...im,data:Buffer.from(im.data)}
 let kept=false
 for(let i=0;i<weak.data.length;i+=4)if(role.data[i+3]===255&&hex(weak.data.subarray(i,i+3))==='#6f6c74'){
  if(!kept){kept=true;continue}
  weak.data.set([109,106,114,255],i)
 }
 assert.ok(kept)
 const unsupported=split(png(weak),'one rare tone without neighborhood')
 assert.match(refuse(PRE,{assetId:unsupported.assetId,parts:[partFor(unsupported.layerId)],expectedVersion:ver()}).error.message,/three eligible pixels|same-tone/)
 const a=split(bytes,'protected and pinned source'),part=partFor(a.layerId)
 const original=read(render(a.assetId))
 let guardXY
 for(let y=0;y<im.h&&!guardXY;y++)for(let x=0;x<im.w;x++)if(get(role,x,y)[3]&&hex(get(im,x,y))==='#6b6870'){guardXY=[x,y];break}
 call('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:guardXY[0],y:guardXY[1],width:1,height:1})
 call('protected_regions.save',{assetId:a.assetId,name:'Existing tone guard'})
 call('selection.create_mask',{assetId:a.assetId,mode:'clear'})
 const v=ver()
 for(const bad of [
  {...part,contrastPalette:target.slice(0,4)},
  {...part,contrastPalette:[...target].reverse()},
  {...part,contrastPalette:[...target.slice(0,4),target[3]]},
  {...part,contrastPalette:[...target.slice(0,4),'#ffffff']},
  {...part,detailPalette:target},
  {...part,contrastPalette:undefined},
  {...part,mode:'auto'}
 ])refuse(PRE,{assetId:a.assetId,parts:[bad],expectedVersion:v})
 const pin='#67646c'
 refuse(PRE,{assetId:a.assetId,parts:[{...part,pinnedColors:[pin]}],expectedVersion:v})
 const req={assetId:a.assetId,parts:[{...part,pinnedColors:[pin],contrastPalette:target.slice(1)}],expectedVersion:v},state=snap()
 const p=call(PRE,req).result,after=read(p.after)
 assert.equal(p.parts[0].metrics.protectedPixels,1);assert.ok(p.parts[0].metrics.pinnedPixels>0)
 assert.deepEqual(get(after,...guardXY),get(original,...guardXY))
 for(let i=0;i<original.data.length;i+=4){
  if(!role.data[i+3]||hex(original.data.subarray(i,i+3))===pin)assert.deepEqual(after.data.subarray(i,i+4),original.data.subarray(i,i+4))
  assert.equal(after.data[i+3],original.data[i+3])
 }
 assert.equal(p.paletteConforming,false);assert.ok(p.warnings.includes('retained-colors-outside-locked-palette'))
 const r=call(APPLY,{...req,fingerprint:p.fingerprint,approved:true})
 assert.equal(r.version,v+1);assert.equal(render(r.result.assetId),p.after);assert.deepEqual(read(render(a.assetId)),original)
 call('history.undo');assert.deepEqual(snap(),state)
})
