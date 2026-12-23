import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,color,decode,png,set,hex,get} from '../core/raster.js'
import {digest} from '../core/store.js'

const PRE='reference_style.adapt_preview',APPLY='reference_style.adapt_apply'
const base=['#51505b','#6b6870','#8a8580','#ada49a']
const ink='#332631',pin='#e7c660'
const read=s=>decode(Buffer.from(s,'base64'))
const R=n=>Math.round(n*10000)/10000
// Independent lightness calculation, not the production mapping/distance helpers.
function light(rgb){
 const [r,g,b]=rgb.slice(0,3).map(x=>{x/=255;return x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4)})
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b)
 const m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b)
 const s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b)
 return 0.2104542553*l+0.793617785*m-0.0040720468*s
}
const sorted=a=>[...a].sort((a,b)=>light(color(a))-light(color(b)))
const detail=sorted([...base,'#44434e','#5e5c64','#77747a','#99948d','#b9b1a8','#d1c5b0'])
function createArt(){
 const src=bitmap(32,18)
 for(let y=2;y<14;y++)for(let x=3;x<27;x++){
   if(x===3||x===26||y===2||y===13){set(src,x,y,color(ink));continue}
   if(x===12&&y===6)continue // negative silhouette hole
   const v=26+(x-4)*9
   set(src,x,y,[v,v,v,255])
 }
 set(src,9,8,color(pin));set(src,16,11,[103,103,103,91])
 return src
}
function fixture(call){
 call('style.update',{patch:{palette:detail,materials:{stone:base},locked:false}})
 const source=createArt(),a=call('image.import',{name:'Independent masonry tones',png:png(source).toString('base64')}).result.asset
 const assetId=a.id,layerId=a.layers[0].id
 call('selection.create_mask',{assetId,mode:'rectangle',x:11,y:8,width:1,height:1})
 call('protected_regions.save',{assetId,name:'Retain one exact relief tone'})
 call('selection.create_mask',{assetId,mode:'clear'})
 call('asset.update',{assetId,patch:{pivot:[.37,.81],anchor:[.54,.94],collision:{x:3,y:2,width:24,height:12},license:'CC0'}})
 call('style.update',{patch:{locked:true}})
 return {source,assetId,layerId}
}
function contrastOracle(before,after){
 const eligible=(x,y)=>{const p=get(before,x,y),c=hex(p);return p[3]===255&&c!==pin&&c!==ink&&!(x===11&&y===8)}
 let distinctEdges=0,collapsedEdges=0,strongEdges=0,collapsedStrongEdges=0,reversedStrongEdges=0
 for(let y=0;y<before.h;y++)for(let x=0;x<before.w;x++)if(eligible(x,y)){
  for(const [u,v] of [[x+1,y],[x,y+1]])if(eligible(u,v)){
   const a=get(before,x,y),b=get(before,u,v);if(hex(a)===hex(b))continue
   const na=get(after,x,y),nb=get(after,u,v),old=light(a)-light(b),now=light(na)-light(nb)
   distinctEdges++;if(hex(na)===hex(nb))collapsedEdges++
   if(Math.abs(old)>=.025){
    strongEdges++;if(hex(na)===hex(nb))collapsedStrongEdges++
    if(Math.abs(now)>=.005&&old*now<0)reversedStrongEdges++
   }
  }
 }
 return {distinctEdges,collapsedEdges,strongEdges,collapsedStrongEdges,reversedStrongEdges,collapsedStrongFraction:R(collapsedStrongEdges/(strongEdges||1))}
}
test('opt-in detail palette preserves historical four-tone behavior, independent role contrast accounting and exact SDK CLI REST MCP parity',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-detail-parity-')),database=join(dir,'parity.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'detail-palette-independent',version:'1'})
 let server
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const snap=()=>structuredClone(e.store.load('woodland').p)
 const ver=()=>call('workspace.inspect').version
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 try{
  const {source,assetId,layerId}=fixture(call),expectedVersion=ver(),old=snap()
  const part={layerId,projectMaterial:'stone',pinnedColors:[pin],outlineColors:[ink]}
  const legacyArgs={assetId,parts:[part],expectedVersion}
  const legacy=call(PRE,legacyArgs).result
  assert.equal(legacy.parts[0].detailPalette,undefined);assert.equal(legacy.parts[0].detailContrast,undefined)
  assert.ok(!legacy.warnings.includes('detail-palette-no-strong-edge-improvement'))
  const env={...process.env,SPRITEFORGE_DB:database}
  // Optional release QA against an immutable extracted historical c480cab tree.
  // The normal regression uses the fixed old RGBA digest regardless of environment.
  if(process.env.SPRITEFORGE_LEGACY_DETAIL_CLI){
   const historical=process.env.SPRITEFORGE_LEGACY_DETAIL_CLI
   const cli=spawnSync(process.execPath,[historical,PRE,JSON.stringify(legacyArgs)],{cwd:dirname(historical),encoding:'utf8',env,maxBuffer:6_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout)
   assert.deepEqual(JSON.parse(cli.stdout).result,legacy,'entire default response must match old c480cab, including review fingerprint')
  }
  assert.equal(legacy.outputSha256,'3dd15a3b088235f516dacf318f6ae6897a92a21f6c745bfce1a859e230e68abe')
  t.diagnostic('historical four-tone output '+legacy.outputSha256)
  const args={assetId,parts:[{...part,detailPalette:detail}],expectedVersion}
  const p=call(PRE,args).result
  assert.equal(p.parts[0].detailOptimization,'monotonic-edge-aware');assert.deepEqual(p.parts[0].detailPalette,detail)
  assert.notEqual(p.fingerprint,legacy.fingerprint)
  const before=read(p.before),baseAfter=read(legacy.after),after=read(p.after),changed=read(p.changedMask)
  assert.deepEqual(before,source);assert.deepEqual(read(legacy.before),source)
  const contrast={baseline:contrastOracle(before,baseAfter),proposed:contrastOracle(before,after)}
  assert.deepEqual(p.parts[0].detailContrast,contrast)
  t.diagnostic(JSON.stringify(contrast))
  assert.ok(contrast.proposed.strongEdges>0)
  assert.ok(contrast.proposed.collapsedStrongEdges<contrast.baseline.collapsedStrongEdges)
  assert.equal(contrast.proposed.reversedStrongEdges,0)
  let delta=0
  for(let i=0;i<source.w*source.h;i++){
   const at=i*4,a=after.data.subarray(at,at+4),b=before.data.subarray(at,at+4),different=!a.equals(b)
   assert.equal(a[3],b[3])
   assert.equal(changed.data[at+3],different?255:0)
   if(different){delta++;assert.ok(detail.includes(hex(a)));assert.notEqual(hex(b),pin);assert.notEqual(hex(b),ink)}
  }
  assert.equal(delta,p.changedPixels);assert.equal(digest(after.data),p.outputSha256)
  for(const xy of [[9,8],[11,8],[16,11],[12,6],[3,5]])assert.deepEqual(get(after,...xy),get(before,...xy))
  assert.equal(p.paletteConforming,false);assert.ok(p.warnings.includes('retained-colors-outside-locked-palette'))
  assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)
  for(const invalid of [detail.filter(c=>c!==base[0]),[...detail,detail.at(-1)],[...detail].reverse(),sorted([...detail,'#010101'])]){
    const r=e.call(PRE,{...args,parts:[{...part,detailPalette:invalid}]})
    assert.equal(r.ok,false,'invalid role palette accepted');assert.equal(ver(),expectedVersion);assert.deepEqual(snap(),old)
  }
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:6_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  server=await testServer(database)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
  assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const invoke=(tool,args,v)=>client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion:v}})
  const rest={assetId,parts:args.parts},remote=await invoke(PRE,rest,expectedVersion)
  assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
  const images=remote.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.deepEqual(images,[p.before,p.after,p.changedMask])
  assert.deepEqual({...remote.structuredContent.result,before:images[0],after:images[1],changedMask:images[2]},p)
  const text=remote.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  for(const image of images)assert.ok(!text.includes(image.slice(0,180)))
  assert.equal(ver(),expectedVersion);assert.deepEqual(snap(),old)
  const applyArgs={...rest,fingerprint:p.fingerprint,approved:true}
  assert.equal(e.call(APPLY,{...applyArgs,expectedVersion,approved:false}).ok,false)
  assert.equal(e.call(APPLY,{...applyArgs,expectedVersion,fingerprint:legacy.fingerprint}).error.code,'CONFLICT')
  call('asset.update',{assetId,patch:{description:'New review version'}})
  const now=ver(),state=snap()
  for(const v of [expectedVersion,now]){
   assert.equal(e.call(APPLY,{...applyArgs,expectedVersion:v}).error.code,'CONFLICT')
   assert.deepEqual(snap(),state)
  }
  const fresh=call(PRE,{...rest,expectedVersion:now}).result
  const made=await invoke(APPLY,{...rest,fingerprint:fresh.fingerprint,approved:true},now)
  assert.equal(made.structuredContent.ok,true,JSON.stringify(made.structuredContent.error));assert.equal(made.structuredContent.version,now+1)
  const id=made.structuredContent.result.assetId
  assert.notEqual(id,assetId);assert.equal(render(id),fresh.after);assert.equal(render(assetId),p.before)
  assert.deepEqual(snap().assets[assetId],state.assets[assetId])
  for(const k of ['pivot','anchor','collision','protectedRegions','width','height'])assert.deepEqual(snap().assets[id][k],state.assets[assetId][k])
  call('history.undo');assert.deepEqual(snap(),state)
  call('history.redo');assert.equal(render(id),fresh.after)
  const data=call('project.export_file').result.data,opened=call('project.import_file',{data}).result.id
  assert.equal(render(id,opened),fresh.after)
 }finally{
  await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
 }
})
