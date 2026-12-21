import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync,spawn } from 'node:child_process'
import { once } from 'node:events'
import { studio } from '../sdk.js'
import { Engine } from '../core/index.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const read=data=>decode(Buffer.from(data,'base64'))
const recipe={format:'spriteforge-material-ramp',version:1,name:'Honey oak',tones:['#343021','#654c25','#b58f54']}
const sources=['#321515','#5e3430','#a37745']
function fixture(t,database=':memory:'){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const importAsset=(name,swatches)=>{
    const view=bitmap(16,16)
    for(let y=2;y<=3;y++)for(let i=0;i<swatches.length;i++)for(const x of [3+i,10+i])set(view,x,y,color(swatches[i]))
    set(view,4,4,[...color(swatches[1]).slice(0,3),128])
    const {asset}=call('image.import',{name,png:png(view).toString('base64')}).result
    return {assetId:asset.id,layerId:asset.layers[0].id,sourceColors:swatches,recipe}
  }
  const select=(key,x=3,y=2,width=3,height=3)=>call('selection.create_mask',{
    assetId:key.assetId,mode:'rectangle',x,y,width,height})
  const apply=(k,trial)=>call('material_ramp.apply',{...k,fingerprint:trial.result.fingerprint,expectedVersion:trial.version})
  return {e,call,importAsset,select,apply}
}
test('exact three-swatch mapping previews read-only, safely copies, and undoes atomically',t=>{
  const {e,call,importAsset,select,apply}=fixture(t)
  const key=importAsset('Market stall',sources)
  select(key,3,2,1,1)
  call('protected_regions.save',{assetId:key.assetId,name:'Awning'})
  select(key)
  const p=call('material_ramp.preview',key)
  assert.deepEqual(p.result.metrics,{changedPixels:5,protectedPixels:1,tones:sources.map((from,i)=>
    ({from,to:recipe.tones[i],changed:i===0?1:2,protected:i===0?1:0}))})
  const committed=apply(key,p)
  assert.equal(committed.version,p.version+1)
  const copy=committed.result.assetId
  assert.notEqual(copy,key.assetId)
  const before=read(p.result.before),after=read(p.result.after)
  assert.deepEqual(get(after,3,2),get(before,3,2))
  assert.deepEqual(get(after,3,3),color(recipe.tones[0]))
  assert.deepEqual(get(after,4,3),color(recipe.tones[1]))
  assert.deepEqual(get(after,5,3),color(recipe.tones[2]))
  assert.deepEqual(get(after,4,4),get(before,4,4))
  assert.deepEqual(get(after,10,2),get(before,10,2))
  for(let i=3;i<before.data.length;i+=4)assert.equal(after.data[i],before.data[i])
  assert.equal(call('render.preview',{assetId:copy}).result.data,p.result.after)
  assert.equal(call('render.preview',{assetId:key.assetId}).result.data,p.result.before)
  assert.equal(call('protected_regions.list',{assetId:copy}).result.regions.length,1)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:copy}).ok,false)
})
test('portable recipe contains no scope or source colors and needs explicit source binding on a second asset',t=>{
  const {call,importAsset,select}=fixture(t)
  const first=importAsset('Stall',sources)
  select(first)
  const portable=JSON.parse(JSON.stringify(call('material_ramp.preview',first).result.recipe))
  assert.deepEqual(portable,recipe)
  const second=importAsset('Door',['#26383f','#4f5b5c','#919d9f'])
  select(second,10)
  const p=call('material_ramp.preview',{...second,recipe:portable})
  assert.deepEqual(p.result.metrics.tones.map(t=>t.changed),[2,2,2])
  const img=read(p.result.after)
  assert.deepEqual(get(img,3,2),color(second.sourceColors[0]))
  assert.deepEqual(get(img,11,2),color(recipe.tones[1]))
})
test('rejects absent selection, nonascending tones, invalid recipe fields, changed preview and locked palettes',t=>{
  const {e,call,importAsset,select}=fixture(t)
  const k=importAsset('Frame',sources)
  const tryIt=(patch={},tool='material_ramp.preview')=>e.call(tool,{...k,...patch})
  assert.match(tryIt().error.message,/Select/)
  select(k)
  assert.match(tryIt({sourceColors:[...sources].reverse()}).error.message,/Source colors/)
  assert.match(tryIt({recipe:{...recipe,tones:[...recipe.tones].reverse()}}).error.message,/Recipe tones/)
  assert.equal(tryIt({recipe:{...recipe,selection:'not portable'}}).ok,false)
  const p=call('material_ramp.preview',k)
  assert.equal(tryIt({fingerprint:p.result.fingerprint},'material_ramp.apply').ok,false)
  assert.equal(tryIt({fingerprint:'0'.repeat(64),expectedVersion:p.version},'material_ramp.apply').error.code,'CONFLICT')
  select(k,10)
  assert.equal(tryIt({fingerprint:p.result.fingerprint,expectedVersion:p.version},'material_ramp.apply').error.code,'CONFLICT')
  call('style.update',{patch:{palette:sources,locked:true}})
  assert.match(tryIt().error.message,/locked/)
})
test('protected-only and fully hidden raster edits are refused without a write',t=>{
  const {e,call,importAsset,select}=fixture(t)
  const k=importAsset('Covered panel',sources)
  select(k)
  const saved=call('protected_regions.save',{assetId:k.assetId,name:'Stone'})
  const protectedTrial=e.call('material_ramp.preview',k)
  assert.match(protectedTrial.error.message,/protected/)
  assert.equal(call('workspace.inspect').version,saved.version)
  call('protected_regions.remove',{assetId:k.assetId,regionId:saved.result.regionId})
  const opaque=call('layer.create',{assetId:k.assetId,name:'Opaque cover'}).result.layerId
  call('draw.stroke',{assetId:k.assetId,layerId:opaque,kind:'rectangle',filled:true,color:'#222222',points:[[3,2],[5,4]]})
  assert.match(e.call('material_ramp.preview',k).error.message,/No visible pixels/)
})
test('compact lean MCP returns two native PNGs and no duplicate image data',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-ramp-'))
  const database=join(temp,'ramp.sqlite'),{call,importAsset,select}=fixture(t,database)
  const key=importAsset('MCP store',sources)
  select(key)
  const check=call('material_ramp.preview',key)
  const client=new Client({name:'ramp-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
      env:{...process.env,SPRITEFORGE_DB:database}}))
    const answer=await client.callTool({name:'system.invoke',arguments:{tool:'material_ramp.preview',args:key}})
    assert.equal(answer.isError??false,false,JSON.stringify(answer.structuredContent?.error))
    assert.deepEqual(answer.content.filter(c=>c.type==='image').map(c=>c.data),[check.result.before,check.result.after])
    assert.deepEqual(answer.structuredContent.result.metrics,check.result.metrics)
    for(const key of ['before','after','detailBefore','detailAfter'])assert.ok(!(key in answer.structuredContent.result))
  }finally{await client.close();t.after(()=>rmSync(temp,{recursive:true,force:true}))}
})
test('source swatches count exact visible selected colors, excluding uneditable and protected-only rows',t=>{
  const {e,call,importAsset,select}=fixture(t)
  const k=importAsset('Source sample',sources)
  const args={assetId:k.assetId,layerId:k.layerId}
  assert.match(e.call('material_ramp.source_swatches',args).error.message,/Select/)
  select(k,3,2,1,1)
  call('protected_regions.save',{assetId:k.assetId,name:'One dark pixel'})
  select(k,5,2,1,2)
  call('protected_regions.save',{assetId:k.assetId,name:'All highlights'})
  select(k)
  const top=call('layer.create',{assetId:k.assetId,name:'Cover'}).result.layerId
  call('draw.stroke',{assetId:k.assetId,layerId:top,kind:'rectangle',filled:true,color:'#eeeeee',points:[[4,2],[4,2]]})
  const before=call('workspace.inspect').version
  const answer=call('material_ramp.source_swatches',args)
  assert.deepEqual(answer.result,{swatches:[
    {color:sources[0],pixels:1,protectedPixels:1},
    {color:sources[1],pixels:1,protectedPixels:0},
  ],uniqueColors:2,omittedColors:0})
  assert.equal(answer.version,before)
  assert.equal(call('workspace.inspect').version,before)
  select(k,5,2,1,2)
  assert.deepEqual(call('material_ramp.source_swatches',args).result,{swatches:[],uniqueColors:0,omittedColors:0})
})
test('source swatches sort by editable count then color, with a 24-row bound',t=>{
  const {call}=fixture(t)
  const view=bitmap(16,16)
  for(let i=0;i<30;i++)set(view,i%16,Math.floor(i/16),[0,0,i,255])
  set(view,14,1,[0,0,29,255])
  const {asset}=call('image.import',{name:'Many colors',png:png(view).toString('base64')}).result
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:0,y:0,width:16,height:2})
  const result=call('material_ramp.source_swatches',{assetId:asset.id,layerId:asset.layers[0].id}).result
  assert.equal(result.uniqueColors,30)
  assert.equal(result.omittedColors,6)
  assert.equal(result.swatches.length,24)
  assert.deepEqual(result.swatches[0],{color:'#00001d',pixels:2,protectedPixels:0})
  assert.deepEqual(result.swatches.slice(1).map(row=>row.color),
    Array.from({length:23},(_,i)=>'#0000'+i.toString(16).padStart(2,'0')))
})

const profileRamp=['#343021','#534129','#654c25','#b58f54']
function setProfileRamp(call,tones,palette){
  const profile=call('style_profile.export').result.profile
  profile.style.materials.wood=tones
  if(palette){profile.style.palette=palette;profile.style.locked=true}
  const review=call('style_profile.preview',{profile})
  return call('style_profile.apply',{profile,fingerprint:review.result.fingerprint,expectedVersion:review.version})
}
const chooseProject=({recipe,...fixture})=>({...fixture,projectMaterial:'wood'})
test('project recipe explicitly maps ordered slots 1, 3 and 4, retains protection and portable replay, copy and Undo',t=>{
  const {e,call,importAsset,select,apply}=fixture(t)
  const key=importAsset('Watermill casing',sources),opts=chooseProject(key)
  select(key,3,2,1,1)
  call('protected_regions.save',{assetId:key.assetId,name:'Hinge edge'})
  select(key)
  const profile=call('style_profile.export').result.profile
  profile.style.materials.wood=[profileRamp[0],profileRamp[1],profileRamp[2],profileRamp[3].toUpperCase()]
  profile.style.palette=recipe.tones
  profile.style.locked=true
  const reviewedProfile=call('style_profile.preview',{profile})
  const adopted=call('style_profile.apply',{profile,expectedVersion:reviewedProfile.version,fingerprint:reviewedProfile.result.fingerprint})
  const review=call('material_ramp.preview',opts)
  assert.equal(review.version,adopted.version)
  assert.deepEqual(review.result.projectRamp,{material:'wood',slots:[1,3,4],tones:profileRamp,styleVersion:adopted.result.style.version})
  assert.deepEqual(review.result.recipe,{...recipe,name:'Project wood'})
  const manual=call('material_ramp.preview',{...key,recipe:review.result.recipe})
  assert.equal(manual.result.after,review.result.after)
  assert.notEqual(manual.result.fingerprint,review.result.fingerprint)
  const shown=read(review.result.after)
  assert.deepEqual(get(shown,3,2),color(sources[0]))
  assert.deepEqual(get(shown,3,3),color(profileRamp[0]))
  assert.deepEqual(get(shown,4,3),color(profileRamp[2]))
  assert.deepEqual(get(shown,5,3),color(profileRamp[3]))
  const committed=apply(opts,review)
  assert.equal(committed.version,review.version+1)
  assert.deepEqual(committed.result.asset.materialRamp.projectRamp,review.result.projectRamp)
  assert.equal(call('render.preview',{assetId:committed.result.assetId}).result.data,review.result.after)
  assert.equal(call('render.preview',{assetId:key.assetId}).result.data,review.result.before)
  assert.equal(call('protected_regions.list',{assetId:committed.result.assetId}).result.regions.length,1)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:committed.result.assetId}).ok,false)
})

test('project ramp rejects no explicit preset, competing manual input, bad shade ordering, locked mismatch and stale pins',t=>{
  const {e,call,importAsset,select}=fixture(t)
  const key=importAsset('Spokes',sources),opts=chooseProject(key)
  const preview='material_ramp.preview', apply='material_ramp.apply'
  select(key)
  assert.match(e.call(preview,opts).error.message,/no saved project ramp/i)
  assert.match(e.call(preview,{...key,projectMaterial:'wood'}).error.message,/either/i)
  const {projectMaterial,...without}=opts
  assert.match(e.call(preview,without).error.message,/either/i)
  setProfileRamp(call,[profileRamp[0],profileRamp[3],profileRamp[2],profileRamp[3]])
  assert.match(e.call(preview,opts).error.message,/project wood ramp colors must be ordered/i)
  setProfileRamp(call,profileRamp,[...sources])
  assert.match(e.call(preview,opts).error.message,/project ramp slots 1, 3 and 4.*locked/i)
  const unchanged=call('style.update',{patch:{locked:false}})
  const review=call(preview,opts)
  const fp={expectedVersion:review.version,fingerprint:review.result.fingerprint}
  assert.equal(review.version,unchanged.version)
  assert.equal(e.call(apply,{...key,recipe:review.result.recipe,...fp}).error.code,'CONFLICT')
  setProfileRamp(call,[profileRamp[0],'#5c452a',profileRamp[2],profileRamp[3]])
  assert.equal(e.call(apply,{...opts,...fp}).error.code,'CONFLICT')
  const newReview=call(preview,opts)
  assert.equal(newReview.result.after,review.result.after,'skipped shade is deliberately not used in the mapping')
  assert.notEqual(newReview.result.fingerprint,review.result.fingerprint,'profile snapshot pins the reviewed ramp')
})

const fourSources=[...sources,'#dfbc82']
test('four project slots preserve protection and require the complete locked ramp; v1 manual replay stays three-tone',t=>{
  const {e,call,importAsset,select,apply}=fixture(t)
  const key=importAsset('Four-tone plate',fourSources),opts=chooseProject(key)
  select(key,3,2,1,1)
  call('protected_regions.save',{assetId:key.assetId,name:'Do not edit'})
  select(key,3,2,4,3)
  setProfileRamp(call,profileRamp,[profileRamp[0],profileRamp[2],profileRamp[3]])
  assert.match(e.call('material_ramp.preview',opts).error.message,/all four.*locked/i)
  setProfileRamp(call,profileRamp,profileRamp)
  const preview=call('material_ramp.preview',opts)
  assert.deepEqual(preview.result.projectRamp.slots,[1,2,3,4])
  assert.equal(preview.result.recipe.version,2)
  const output=read(preview.result.after)
  assert.deepEqual(get(output,3,2),color(fourSources[0]))
  for(let i=0;i<4;i++)assert.deepEqual(get(output,3+i,3),color(profileRamp[i]))
  assert.equal(e.call('material_ramp.preview',key).ok,false)
  assert.equal(e.call('material_ramp.preview',{...key,recipe:preview.result.recipe}).ok,false)
  const saved=apply(opts,preview)
  assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,preview.result.after)
})

test('named project ramp: CLI, SDK, REST and compact/lean MCP agree on native pixels and project provenance',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-project-ramp-')),database=join(temp,'studio.sqlite')
  const {call,importAsset,select}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  const opts=chooseProject(importAsset('Wheel',fourSources))
  call('draw.stroke',{assetId:opts.assetId,layerId:opts.layerId,kind:'rectangle',filled:true,color:profileRamp[3],points:[[7,3],[7,3]]})
  select(opts,3,2,4,3)
  setProfileRamp(call,profileRamp)
  const env={...process.env,SPRITEFORGE_DB:database,PORT:'0'}
  const sdk=studio({database})
  const server=spawn(process.execPath,['server.js'],{env})
  const client=new Client({name:'project-ramp-test',version:'1'})
  try{
    const url=String((await once(server.stdout,'data'))[0]).trim().split(' ').at(-1)
    const rest=async(tool,args)=>{
      const response=await fetch(url+'/api/call',{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args}),
      })
      const result=await response.json()
      assert.equal(response.status,200,result.error?.message)
      return result
    }
    const tool='material_ramp.preview', expected=call(tool,opts)
    const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(opts)],{encoding:'utf8',env}))
    assert.deepEqual(cli.result,expected.result)
    assert.deepEqual((await sdk.call(tool,opts)).result,expected.result)
    assert.deepEqual((await rest(tool,opts)).result,expected.result)
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:opts}})
    assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
    assert.deepEqual(remote.content.filter(p=>p.type==='image').map(p=>p.data),[expected.result.before,expected.result.after])
    assert.deepEqual(remote.structuredContent.result.projectRamp,expected.result.projectRamp)
    assert.equal(expected.result.mergedEdges.count,1)
    assert.deepEqual(remote.structuredContent.result.mergedEdges,expected.result.mergedEdges)
    const applied=await rest('material_ramp.apply',{...opts,expectedVersion:expected.version,fingerprint:expected.result.fingerprint})
    assert.equal(call('render.preview',{assetId:applied.result.assetId}).result.data,expected.result.after)
  }finally{
    await client.close();sdk.close()
    if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
  }
})

test('ramp warns about newly merged opaque edges, including protected or unselected neighboring pixels',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-merge-edges-')),database=join(temp,'studio.sqlite')
  const {call,select,apply}=fixture(t,database)
  const sdk=studio({database})
  t.after(()=>{
    // The fixture closes its Engine first; release the SDK connection before removing the DB on Windows.
    sdk.close()
    rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50})
  })
  const art=bitmap(16,16), from=color(sources[0]), to=color(recipe.tones[0])
  for(const [x,y] of [[3,3],[3,6],[3,9],[4,9],[3,12],[10,3]])set(art,x,y,from)
  for(const [x,y] of [[4,3],[2,6],[4,13],[10,4]])set(art,x,y,to)
  set(art,4,12,[...to.slice(0,3),128])
  const {asset}=call('image.import',{name:'Boundary test',png:png(art).toString('base64')}).result
  const args={assetId:asset.id,layerId:asset.layers[0].id,sourceColors:sources,recipe}
  select(args,4,3,1,1)
  call('protected_regions.save',{assetId:args.assetId,name:'Protected color'})
  const chosen=select(args,3,2,9,11)
  const r=await sdk.call('material_ramp.preview',args)
  assert.equal(r.version,chosen.version)
  assert.deepEqual(r.result.mergedEdges,{count:3,omitted:0,samples:[
    {a:[3,3],b:[4,3]},{a:[10,3],b:[10,4]},{a:[2,6],b:[3,6]},
  ]})
  const saved=apply(args,r)
  assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,r.result.after)
  const noEdge=select(args,3,9,2,1)
  const clean=await sdk.call('material_ramp.preview',args)
  assert.equal(clean.version,noEdge.version)
  assert.equal(Object.hasOwn(clean.result,'mergedEdges'),false,'already-equal edge is not a warning')
})

test('many merged edges report every edge once and cap coordinate samples',t=>{
  const {call,select}=fixture(t)
  const art=bitmap(16,16)
  for(let y=1;y<=5;y++)for(let x=1;x<=5;x++)
    set(art,x,y,color((x+y)%2?sources[0]:recipe.tones[0]))
  const {asset}=call('image.import',{name:'Boundary count',png:png(art).toString('base64')}).result
  const args={assetId:asset.id,layerId:asset.layers[0].id,sourceColors:sources,recipe}
  select(args,1,1,5,5)
  const {mergedEdges}=call('material_ramp.preview',args).result
  assert.equal(mergedEdges.count,40)
  assert.equal(mergedEdges.samples.length,12)
  assert.equal(mergedEdges.omitted,28)
  assert.equal(new Set(mergedEdges.samples.map(JSON.stringify)).size,12)
})
