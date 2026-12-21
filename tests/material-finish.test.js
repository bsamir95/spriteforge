import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { bitmap, decode, get, hex, png, set } from '../core/raster.js'

function fixture(t,database=':memory:') {
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const art=bitmap(32,24)
  const ink=[68,102,171,255], partial=[68,102,171,128]
  for(let y=4;y<19;y++) for(let x=4;x<13;x++) {
    set(art,x,y,x===4?partial:ink)
    set(art,x+15,y,ink)
  }
  const {asset}=call('image.import',{name:'Two identical swatches',png:png(art).toString('base64')}).result
  const layerId=asset.layers[0].id
  const target={assetId:asset.id,layerId,material:'glass',light:'top-left',strength:100}
  const render=(assetId=asset.id)=> call('render.preview',{assetId}).result.data
  const select=()=>call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:3,y:3,width:11,height:17})
  return {e,call,target,render,select,asset}
}
const read=data=>decode(Buffer.from(data,'base64'))

test('review then copy: scope, partial alpha, locked palette, provenance and undo',t=>{
  const {e,call,target,render,select,asset}=fixture(t)
  const palette=['#202b50','#344579','#4466ab','#518ed1','#64bdeb','#74d7d4']
  call('style.update',{patch:{palette,locked:true}})
  assert.match(e.call('material_finish.preview',target).error.message,/Select/)
  const selection=select()
  const original=render()
  const beforeHead=e.store.row('woodland')
  const review=call('material_finish.preview',target)
  assert.equal(review.version,selection.version)
  assert.equal(e.store.row('woodland').head,beforeHead.head)
  assert.equal(review.result.before,original)
  assert.ok(review.result.changedPixels>0)
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:review.result.fingerprint}).ok,false)
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:'0'.repeat(64),expectedVersion:review.version}).error.code,'CONFLICT')
  const copy=call('material_finish.apply',{...target,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.equal(copy.version,review.version+1)
  assert.notEqual(copy.result.assetId,asset.id)
  assert.equal(copy.result.asset.materialFinish.material,'glass')
  assert.equal(render(copy.result.assetId),review.result.after)
  assert.equal(render(),original)
  const o=read(original), a=read(review.result.after)
  for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++){
    const was=get(o,x,y), is=get(a,x,y)
    assert.equal(is[3],was[3])
    if(x<3 || x>13 || y<3 || y>19) assert.deepEqual(is,was)
    else if(is[3]===255) assert.ok(palette.includes(hex(is)))
  }
  const portable=call('project.export_file').result.data
  const loaded=call('project.import_file',{data:portable}).result.id
  assert.equal(call('render.preview',{projectId:loaded,assetId:copy.result.assetId}).result.data,review.result.after)
  assert.equal(call('asset.inspect',{projectId:loaded,assetId:copy.result.assetId}).result.asset.materialFinish.material,'glass')
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:copy.result.assetId}).ok,false)
  assert.equal(render(),original)
})
test('material profiles and direction differ; stale review cannot save',t=>{
  const {e,call,target,select,asset}=fixture(t)
  select()
  const proposals=['wood','metal','glass'].map(material=>call('material_finish.preview',{...target,material}))
  assert.equal(new Set(proposals.map(p=>p.result.after)).size,3)
  const right=call('material_finish.preview',{...target,light:'top-right'})
  assert.notEqual(right.result.after,proposals[2].result.after)
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:19,y:5,width:7,height:6})
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:proposals[2].result.fingerprint,
    expectedVersion:proposals[2].version}).error.code,'CONFLICT')
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:0,y:0,width:2,height:2})
  assert.match(e.call('material_finish.preview',target).error.message,/No visible pixels/)
})
test('composite preview respects top layer occlusion and creates no invisible copy',t=>{
  const {e,call,target,select,asset}=fixture(t)
  select()
  const {layerId}=call('layer.create',{assetId:asset.id,name:'Opaque cover'}).result
  call('draw.stroke',{assetId:asset.id,layerId,kind:'rectangle',filled:true,color:'#33293d',points:[[3,3],[13,19]]})
  const review=call('material_finish.preview',target)
  assert.ok(review.result.changedLayerPixels>0)
  assert.equal(review.result.changedPixels,0)
  assert.equal(review.result.before,review.result.after)
  assert.match(e.call('material_finish.apply',{...target,expectedVersion:review.version,fingerprint:review.result.fingerprint}).error.message,/visibly/)
  assert.equal(e.store.row('woodland').version,review.version)
})

test('reference finish protects saved pixels without moving the directional gradient',t=>{
  const {e,call,target,render,select,asset}=fixture(t)
  select()
  const baseline=call('material_finish.preview',target)
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:4,y:4,width:4,height:15})
  call('protected_regions.save',{assetId:asset.id,name:'Keep left bevel'})
  const selection=select()
  const review=call('material_finish.preview',target)
  assert.equal(review.version,selection.version)
  assert.deepEqual(review.result.bounds,baseline.result.bounds)
  assert.equal(review.result.lighting.protectedPixels,60)
  const source=read(render()), unguarded=read(baseline.result.after), guarded=read(review.result.after)
  const expected={lighter:0,darker:0,sameLuminance:0,protectedPixels:60}
  const luminance=([r,g,b])=>2126*r+7152*g+722*b
  for(let y=0;y<guarded.h;y++)for(let x=0;x<guarded.w;x++){
    const a=get(source,x,y), b=get(guarded,x,y)
    assert.equal(a[3],b[3])
    assert.deepEqual(b,x>=4&&x<8&&y>=4&&y<19?a:get(unguarded,x,y))
    if(a.some((n,i)=>n!==b[i])){
      const delta=luminance(b)-luminance(a)
      expected[delta>0?'lighter':delta<0?'darker':'sameLuminance']++
    }
  }
  assert.deepEqual(review.result.lighting,expected)
  assert.ok(expected.lighter>0&&expected.darker>0)
  assert.equal(expected.lighter+expected.darker+expected.sameLuminance,review.result.changedPixels)
  const reversed=call('material_finish.preview',{...target,light:'top-right'})
  assert.notEqual(review.result.after,reversed.result.after)
  const copy=call('material_finish.apply',{...target,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.deepEqual(copy.result.lighting,expected)
  assert.equal(render(copy.result.assetId),review.result.after)
  assert.equal(render(),review.result.before)

  call('protected_regions.save',{assetId:asset.id,name:'Keep whole selection'})
  const protectedOnly=call('material_finish.preview',target)
  assert.equal(protectedOnly.result.changedPixels,0)
  assert.equal(protectedOnly.result.before,protectedOnly.result.after)
  assert.match(e.call('material_finish.apply',{...target,fingerprint:protectedOnly.result.fingerprint,
    expectedVersion:protectedOnly.version}).error.message,/visibly/)
  assert.equal(call('workspace.inspect').version,protectedOnly.version)
})

test('compact MCP returns the same protected-light measurements and native PNGs',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'spriteforge-finish-')), database=join(dir,'fixture.sqlite')
  const {call,target,select,asset}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:4,y:4,width:2,height:3})
  call('protected_regions.save',{assetId:asset.id,name:'Leave edge intact'})
  select()
  const preview=call('material_finish.preview',target)
  const client=new Client({name:'finish-light-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
      env:{...process.env,SPRITEFORGE_DB:database}}))
    const reply=await client.callTool({name:'system.invoke',arguments:{tool:'material_finish.preview',args:target}})
    assert.equal(reply.isError??false,false,JSON.stringify(reply.structuredContent?.error))
    assert.deepEqual(reply.structuredContent.result.lighting,preview.result.lighting)
    assert.deepEqual(reply.content.filter(p=>p.type==='image').map(p=>p.data),[preview.result.before,preview.result.after])
    const {light,...finish}=target
    const opts={...finish,lightSource:'project'}
    call('style.update',{patch:{lighting:'Upper right'}})
    const expected=call('material_finish.preview',opts)
    const reviewed=await client.callTool({name:'system.invoke',arguments:{tool:'material_finish.preview',args:opts}})
    assert.equal(reviewed.isError??false,false,JSON.stringify(reviewed.structuredContent?.error))
    assert.equal(reviewed.structuredContent.result.light,'top-right')
    assert.equal(reviewed.structuredContent.result.styleLighting,'Upper right')
    assert.deepEqual(reviewed.content.filter(p=>p.type==='image').map(p=>p.data),[expected.result.before,expected.result.after])
    const {version,result:{fingerprint}}=reviewed.structuredContent
    const applied=await client.callTool({name:'system.invoke',arguments:{tool:'material_finish.apply',
      expectedVersion:version,args:{...opts,fingerprint}}})
    assert.equal(applied.isError??false,false,JSON.stringify(applied.structuredContent?.error))
    assert.equal(call('render.preview',{assetId:applied.structuredContent.result.assetId}).result.data,expected.result.after)
  }finally{await client.close()}
})

test('portable project lighting drives the same native finish as manual light, without altering any geometry or originals',t=>{
  const {e,call,target,select,render}=fixture(t)
  select()
  const {light,...finish}=target
  const opts={...finish,lightSource:'project'}
  const left=call('material_finish.preview',opts)
  assert.equal(left.result.light,'top-left')
  const manualLeft=call('material_finish.preview',finish)
  assert.equal(left.result.after,manualLeft.result.after)
  assert.equal(manualLeft.result.fingerprint,call('material_finish.preview',target).result.fingerprint)
  assert.notEqual(left.result.fingerprint,manualLeft.result.fingerprint)
  const original=render()
  const profile=call('style_profile.export').result.profile
  profile.style.lighting='Upper right'
  profile.style.perspective='Isometric'
  const change=call('style_profile.preview',{profile})
  const adopted=call('style_profile.apply',{profile,fingerprint:change.result.fingerprint,expectedVersion:change.version})
  assert.equal(render(),original)
  const current=call('material_finish.preview',opts)
  assert.equal(current.version,adopted.version)
  assert.equal(current.result.light,'top-right')
  assert.equal(current.result.lightSource,'project')
  assert.equal(current.result.styleLighting,'Upper right')
  assert.equal(current.result.styleVersion,adopted.result.style.version)
  const direct=call('material_finish.preview',{...target,light:'top-right'})
  assert.equal(current.result.after,direct.result.after)
  assert.notEqual(current.result.after,left.result.after)
  assert.deepEqual(current.result.bounds,left.result.bounds)
  assert.equal(e.call('material_finish.apply',{...opts,fingerprint:left.result.fingerprint,expectedVersion:left.version}).error.code,'CONFLICT')
  assert.equal(e.call('material_finish.apply',{...opts,fingerprint:direct.result.fingerprint,expectedVersion:current.version}).error.code,'CONFLICT')
  const saved=call('material_finish.apply',{...opts,fingerprint:current.result.fingerprint,expectedVersion:current.version})
  assert.equal(saved.version,current.version+1)
  assert.equal(saved.result.asset.materialFinish.lightSource,'project')
  assert.equal(saved.result.asset.materialFinish.styleLighting,'Upper right')
  assert.equal(render(saved.result.assetId),current.result.after)
  assert.equal(render(),original)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:saved.result.assetId}).ok,false)
  assert.equal(render(),original)
})

test('unsupported or competing light instructions fail closed and manual mode is still available',t=>{
  const {e,call,target,select}=fixture(t)
  select()
  const {light,...finish}=target
  const opts={...finish,lightSource:'project'}
  const setting=call('style.update',{patch:{lighting:'Warm upper right from below'}})
  assert.match(e.call('material_finish.preview',opts).error.message,/project lighting is not supported/i)
  assert.match(e.call('material_finish.preview',{...opts,light:'top-right'}).error.message,/not both/i)
  assert.equal(call('workspace.inspect').version,setting.version)
  const manual=call('material_finish.preview',finish)
  assert.equal(manual.result.light,'top-left')
  assert.equal(manual.result.lightSource,'manual')
  call('style.update',{patch:{lighting:'TOP-RIGHT'}})
  assert.equal(call('material_finish.preview',opts).result.light,'top-right')
})
