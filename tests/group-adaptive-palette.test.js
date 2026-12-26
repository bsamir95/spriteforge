import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'
import {bitmap,blit,decode,png,set} from '../core/raster.js'
import {adaptivePalette,adaptivePaletteImageMetrics,applyAdaptivePalette} from '../core/adaptive-palette.js'
import {verifiedUnion} from '../sample/night-variation-integration/compose.mjs'

const preview='pixel_refinement.palette_preview',copy='pixel_refinement.palette_create_copy'
const go=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const ids=['f9abdbe9-c27','b7dec272-630','4a9ad973-566','62783c88-bd3','97297da6-2d9']
const sourceFiles=['weeping-willow','lombardy-poplar','storm-snag','wind-shaped-poplar'].map(name=>'sample/night-vegetation-variations/'+name+'.png').concat('sample/release-06-winter-props/ridge-lodge.png')
const native=r=>decode(Buffer.from(r,'base64'))
const rgba=(b,i)=>b.data.subarray(i*4,i*4+4)
const rgb=b=>{const out=new Set();for(let i=0;i<b.data.length;i+=4)if(b.data[i+3])out.add('#'+b.data.subarray(i,i+3).toString('hex'));return out}
const alpha=b=>b.data.filter((_,i)=>i%4===3)

test('five actual differently sized authored layered assets share one read-only palette, native previews and per-asset metrics without changing source or layers',()=>{
 const e=new Engine(':memory:')
 try{
  const {id:projectId}=verifiedUnion(e,[
   {file:'sample/night-vegetation-variations/riverside-grove.spriteforge',assetIds:ids.slice(0,4)},
   {file:'sample/release-06-winter-props/northwind-props.spriteforge',assetIds:ids.slice(4)},
  ])
  const {row,p}=e.store.load(projectId),before=structuredClone(p),images=ids.map(id=>e.store.render(p.assets[id],0))
  const layerProof=ids.map(id=>p.assets[id].layers.map(l=>e.store.render(p.assets[id],0,l.id).data.toString('hex')))
  assert.deepEqual(images.map(b=>[b.w,b.h]),[[80,82],[64,90],[76,78],[72,86],[112,104]])
  assert.deepEqual(ids.map(id=>p.assets[id].layers.length),[10,4,5,7,6])
  for(let i=0;i<images.length;i++)assert.deepEqual(images[i],decode(readFileSync(sourceFiles[i])))
  const individual=new Set(images.flatMap(b=>adaptivePalette([b],{maxColors:16}).palette))
  const originals=new Set(images.flatMap(b=>[...rgb(b)]))
  assert.equal(originals.size,43);assert.equal(individual.size,33)
  // Research baseline: padded equal-size input is only an independent
  // comparison to the old algorithm, not the new group's representation.
  const padded=images.map(b=>blit(bitmap(112,104),b,0,0))
  const benchmark=adaptivePalette(padded,{maxColors:16})
  const args={projectId,maxColors:16,expectedVersion:row.version}
  const groupResults=ids.map((assetId,i)=>go(e,preview,{...args,assetId,companionAssetIds:ids.filter(id=>id!==assetId)}).result)
  const q=groupResults[0],groupPalette=new Set(),mapping=benchmark.mapping
  assert.equal(q.groupReview.readOnly,true)
  assert.equal(q.groupCopyPlan,undefined,'layered group remains review only')
  assert.equal(q.groupReview.assets.length,5)
  assert.equal(q.groupReview.totalCanvasPixels,images.reduce((sum,b)=>sum+b.w*b.h,0))
  assert.deepEqual(q.palette,benchmark.palette)
  assert.deepEqual(q.metrics,{...benchmark.metrics,targetColors:16,alphaPreserved:true})
  assert.equal(q.metrics.visiblePixels,13974);assert.equal(q.metrics.changedPixels,5468)
  assert.equal(q.palette.length,16)
  for(let i=0;i<ids.length;i++){
   const r=groupResults[i],b=native(r.before),out=native(r.data)
   assert.deepEqual(b,images[i])
   assert.deepEqual(out,applyAdaptivePalette(images[i],mapping))
   assert.deepEqual(alpha(out),alpha(b))
   assert.deepEqual(r.palette,q.palette)
   assert.deepEqual(r.groupReview.assets.find(a=>a.assetId===ids[i]),{
    assetId:ids[i],name:p.assets[ids[i]].name,width:b.w,height:b.h,layerCount:p.assets[ids[i]].layers.length,compositePreview:true,
    ...adaptivePaletteImageMetrics(images[i],mapping),
   })
   assert.ok(r.groupReview.assets.every(a=>a.compositePreview))
   assert.ok(r.groupReview.assets.every(a=>!('data' in a)&&!('before' in a)))
   for(const color of rgb(out))groupPalette.add(color)
  }
  assert.equal(groupPalette.size,16)
  const reordered=go(e,preview,{...args,assetId:ids[0],companionAssetIds:ids.slice(1).reverse()}).result
  assert.deepEqual(reordered,q)
  const forbidden=e.call(copy,{...args,assetId:ids[0],companionAssetIds:ids.slice(1),fingerprint:q.fingerprint,acknowledgeRasterBake:true})
  assert.equal(forbidden.ok,false,'group inputs must not enter the old write schema')
  assert.equal(e.call(copy,{...args,assetId:ids[0],fingerprint:q.fingerprint,acknowledgeRasterBake:true}).ok,false,'group fingerprint must not authorize single-asset copy')
  const final=e.store.load(projectId)
  assert.equal(final.row.version,row.version);assert.deepEqual(final.p,before)
  assert.deepEqual(ids.map(id=>final.p.assets[id].layers.map(l=>e.store.render(final.p.assets[id],0,l.id).data.toString('hex'))),layerProof)
  assert.ok(JSON.stringify(q.groupReview).length<10000,'bounded metadata, no companion image payloads')
 }finally{e.store.db.close()}
})

test('mixed-size protection, explicit pins, alpha, locked palette and invalid group inputs fail closed',()=>{
 const e=new Engine(':memory:')
 try{
  const projectId=go(e,'project.create',{name:'Mixed palette adversarial'}).result.id
  const api=(tool,args={})=>go(e,tool,{projectId,...args})
  const importNative=(b,name)=>api('image.import',{name,png:png(b).toString('base64')}).result.assetId
  const a=bitmap(7,5),b=bitmap(9,11)
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++)set(a,x,y,[100+x*2,70+y,40,255])
  for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)set(b,x,y,[20+x,90+y*2,120,x===1?91:255])
  set(a,0,0,[0,0,0,0]);set(a,1,0,[17,34,51,255]);set(b,2,2,[204,221,238,255]);set(b,3,4,[68,85,102,1])
  const assetId=importNative(a,'A'),other=importNative(b,'B')
  api('selection.create_mask',{assetId,mode:'rectangle',x:1,y:0,width:1,height:1})
  api('protected_regions.save',{assetId,name:'Keep A'})
  api('selection.create_mask',{assetId:other,mode:'rectangle',x:2,y:2,width:1,height:1})
  api('protected_regions.save',{assetId:other,name:'Keep B'})
  const locked=['#112233','#ccddee','#445566','#65472a','#215e78']
  api('style.update',{patch:{locked:true,palette:locked}})
  const {row,p}=e.store.load(projectId),before=structuredClone(p)
  const args={projectId,assetId,companionAssetIds:[other],maxColors:4,pinnedColors:['#445566'],expectedVersion:row.version}
  const r=go(e,preview,args).result,rOther=go(e,preview,{...args,assetId:other,companionAssetIds:[assetId]}).result
  assert.deepEqual(r.palette,rOther.palette)
  assert.ok(r.palette.every(c=>locked.includes(c)))
  const ao=native(r.data),bo=native(rOther.data)
  assert.deepEqual(alpha(ao),alpha(a));assert.deepEqual(alpha(bo),alpha(b))
  assert.deepEqual(rgba(ao,1),rgba(a,1));assert.deepEqual(rgba(bo,2+2*b.w),rgba(b,2+2*b.w))
  assert.deepEqual(rgba(bo,3+4*b.w),rgba(b,3+4*b.w),'partial-alpha pinned color exact')
  assert.deepEqual(r.groupReview.assets[0].protectedColors,['#112233'])
  assert.deepEqual(r.groupReview.assets[1].protectedColors,['#ccddee'])
  assert.deepEqual(r.groupReview.assets[0].pinnedColors,[])
  assert.deepEqual(r.groupReview.assets[1].pinnedColors,['#445566'])
  assert.equal(r.metrics.paletteLocked,true)
  for(const invalid of [
   {companionAssetIds:[]},{companionAssetIds:[assetId]},{companionAssetIds:[other,other]},{companionAssetIds:Array(8).fill(other)},
   {companionAssetIds:['missing-asset']},{previewFrame:1},{acknowledgeRasterBake:true},{maxColors:2},
   {pinnedColors:['#445566','#445566']},{pinnedColors:['#abcdef']},{pinnedColors:['#164e78']},
   {expectedVersion:row.version-1},{expectedVersion:undefined},
  ])assert.equal(e.call(preview,{...args,...invalid}).ok,false,JSON.stringify(invalid))
  assert.equal(e.call(copy,{...args,fingerprint:r.fingerprint}).ok,false)
  const {row:after,p:final}=e.store.load(projectId);assert.equal(after.version,row.version);assert.deepEqual(final,before)
  api('timeline.frame',{assetId:other,action:'duplicate',index:0})
  assert.equal(e.call(preview,{...args,expectedVersion:e.store.load(projectId).row.version}).ok,false,'animation excluded from group')
  const illegalMask=bitmap(8,11)
  assert.throws(()=>adaptivePalette([a,b],{maxColors:4,protectedMasks:[null,illegalMask]}),/mask dimensions/)
  const oversized=bitmap(2048,2048)
  assert.throws(()=>adaptivePalette([oversized,a],{maxColors:4,protectedMasks:[null,null]}),/4 megapixel group/)
 }finally{e.store.db.close()}
})

test('existing group preview SDK, CLI and compact MCP agree, emit only two active images and keep project untouched',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {spawnSync}=await import('node:child_process')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const {studio}=await import('../sdk.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-group-palette-transport-')),database=join(dir,'studio.sqlite')
 const sdk=studio({database}),client=new Client({name:'group-palette-qa',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 try{
  const ids=[]
  for(const [i,[w,h]] of [[4,6],[8,4],[3,7]].entries()){
   const b=bitmap(w,h)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)set(b,x,y,[(x+y)*13,50+i*40,100+i*9,255])
   const r=await sdk.call('image.import',{name:'Transport '+i,png:png(b).toString('base64')})
   assert.ok(r.ok,JSON.stringify(r.error));ids.push(r.result.assetId)
  }
  const state=await sdk.call('workspace.inspect'),args={assetId:ids[0],companionAssetIds:ids.slice(1),maxColors:5,expectedVersion:state.version}
  const p=await sdk.call(preview,args)
  assert.ok(p.ok,JSON.stringify(p.error))
  const cli=spawnSync(process.execPath,['cli.js',preview,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout)
  assert.deepEqual(JSON.parse(cli.stdout).result,p.result)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...rest}=args
  const m=await client.callTool({name:'system.invoke',arguments:{tool:preview,args:rest,expectedVersion}})
  assert.ok(m.structuredContent.ok,JSON.stringify(m.structuredContent.error))
  assert.equal(m.structuredContent.result.fingerprint,p.result.fingerprint)
  assert.deepEqual(m.structuredContent.result.groupReview,p.result.groupReview)
  assert.deepEqual(m.structuredContent.result.groupCopyPlan,p.result.groupCopyPlan)
  assert.ok(JSON.stringify(p.result.groupCopyPlan).length<16000,'bounded complete mapping and target hashes only')
  const images=m.content.filter(c=>c.type==='image').map(c=>c.data)
  assert.equal(images.length,2);assert.deepEqual(new Set(images),new Set([p.result.before,p.result.data]))
  const text=m.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  for(const img of images)assert.ok(!text.includes(img.slice(0,100)),'image duplicated into MCP text')
  const next=await sdk.call('workspace.inspect')
  assert.deepEqual(next.result,state.result);assert.equal(next.version,state.version)
 }finally{try{await client.close()}finally{await sdk.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}}
})
