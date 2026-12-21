import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFileSync,spawn } from 'node:child_process'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { bitmap,blit,color,decode,get,png,set } from '../core/raster.js'
import { studio } from '../sdk.js'

const wood=color('#794e32'), gold=color('#d2ae69'), clear=[0,0,0,0], translucent=[120,24,32,88]
const decode64=s=>decode(Buffer.from(s,'base64'))
function fixture(t,database=':memory:'){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const art=bitmap(16,16)
  for(const [x,y,c] of [[2,3,wood],[3,3,gold],[4,3,wood],[2,4,wood],[3,4,translucent],[4,4,gold],[11,9,wood]])
    set(art,x,y,c)
  const {asset}=call('image.import',{name:'Cabinet',png:png(art).toString('base64')}).result
  const input={assetId:asset.id,layerId:asset.layers[0].id,name:'Drawer'}
  const select=(x=2,y=3,width=3,height=2)=>call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  return {e,call,input,select}
}

test('exact RGBA split on an editable copy, subtract protection, preserve source and undo copy as one action',t=>{
  const {e,call,input,select}=fixture(t)
  select(2,3,1,1)
  const region=call('protected_regions.save',{assetId:input.assetId,name:'Fixed hinge'}).result.regionId
  const prior=select()
  const source=call('asset.inspect',{assetId:input.assetId}).result
  const review=call('reference_component.preview',input)
  assert.equal(review.version,prior.version)
  assert.deepEqual(review.result.metrics,{selectedPixels:5,protectedPixels:1})
  const before=decode64(review.result.before), part=decode64(review.result.component), rest=decode64(review.result.rest)
  assert.deepEqual(get(part,3,4),translucent)
  assert.deepEqual(get(part,2,3),clear)
  assert.deepEqual(get(rest,2,3),wood)
  assert.deepEqual(get(rest,3,4),clear)
  assert.deepEqual(blit(rest,part).data,before.data)
  const committed=call('reference_component.apply',{...input,expectedVersion:review.version,fingerprint:review.result.fingerprint})
  const {assetId,layerId,asset}=committed.result
  assert.equal(committed.version,review.version+1)
  assert.notEqual(assetId,input.assetId)
  assert.equal(asset.layers.find(l=>l.id===layerId).name,'Drawer')
  assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,source)
  assert.equal(call('render.preview',{assetId}).result.data,review.result.before)
  assert.equal(call('render.preview',{assetId,layerId}).result.data,review.result.component)
  assert.equal(call('protected_regions.list',{assetId}).result.regions[0].id,region)
  assert.deepEqual(e.store.load('woodland').p.assets[assetId].frames[0].overrides,{})
  const resized=call('component_reshape.preview',{assetId,layerId,axis:'x',seam:3,amount:1})
  assert.ok(resized.result.metrics.changedPixels>0)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId}).ok,false)
  assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,source)
})

test('refuses empty or protected-only, full-layer and ambiguous overlap; refuses stale reviews',t=>{
  const {e,call,input,select}=fixture(t)
  const inspect=()=>e.call('reference_component.preview',input)
  assert.match(inspect().error.message,/select component pixels/i)
  select(2,3,1,1)
  const regionId=call('protected_regions.save',{assetId:input.assetId,name:'Fixed hinge'}).result.regionId
  assert.match(inspect().error.message,/unprotected pixel/i)
  call('protected_regions.remove',{assetId:input.assetId,regionId})
  select(0,0,16,16)
  assert.match(inspect().error.message,/entire contents/i)
  select()
  const review=inspect()
  assert.ok(review.ok)
  const inp={...input,fingerprint:review.result.fingerprint}
  assert.match(e.call('reference_component.apply',inp).error.message,/preview/i)
  assert.equal(e.call('reference_component.apply',{...inp,name:'Other',expectedVersion:review.version}).error.code,'CONFLICT')
  assert.equal(call('workspace.inspect').version,review.version)
  const top=call('layer.create',{assetId:input.assetId,name:'Decor'}).result.layerId
  call('draw.stroke',{assetId:input.assetId,layerId:top,kind:'rectangle',filled:true,color:'#eeeeee',points:[[3,3],[4,3]]})
  assert.match(inspect().error.message,/overlaps another visible layer/i)
  assert.equal(e.call('reference_component.apply',{...inp,expectedVersion:review.version}).error.code,'CONFLICT')
})

test('CLI, SDK and native compact/lean MCP expose identical PNGs without duplicated response payloads',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-component-')), database=join(temp,'component.sqlite')
  const {call,input,select}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  select()
  const env={...process.env,SPRITEFORGE_DB:database}
  const sdk=studio({database})
  const client=new Client({name:'split-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const tool='reference_component.preview', expected=call(tool,input)
    const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(input)],{env,encoding:'utf8'}))
    assert.deepEqual((await sdk.call(tool,input)).result,expected.result)
    assert.deepEqual(cli.result,expected.result)
    const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:input}})
    assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
    assert.deepEqual(remote.content.filter(c=>c.type==='image').map(c=>c.data),
      [expected.result.before,expected.result.component,expected.result.rest])
    assert.deepEqual(remote.structuredContent.result.metrics,expected.result.metrics)
    for(const field of ['before','component','rest'])assert.ok(!(field in remote.structuredContent.result))
  }finally{await client.close();sdk.close()}
})

test('combined preview and one-copy apply preserve handcart-style remaining artwork, anchors and transparency',t=>{
  const {e,call,input,select}=fixture(t)
  select()
  const opts={...input,axis:'x',seam:2,amount:1}
  const source=call('asset.inspect',{assetId:input.assetId}).result
  const review=call('reference_component.reshape_preview',opts)
  assert.equal(call('workspace.inspect').version,review.version)
  assert.deepEqual(review.result.metrics,{selectedPixels:6,protectedPixels:0,addedPixels:4,movedPixels:0,
    beforeBounds:{x:2,y:3,w:3,h:2},afterBounds:{x:1,y:3,w:5,h:2},seams:[2,4],changedPixels:4})
  const before=decode64(review.result.before),after=decode64(review.result.after)
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const expected=y>=3&&y<=4&&x===1?get(before,2,y):y>=3&&y<=4&&x===5?get(before,4,y):get(before,x,y)
    assert.deepEqual(get(after,x,y),expected)
  }
  const applied=call('reference_component.reshape_apply',{...opts,expectedVersion:review.version,fingerprint:review.result.fingerprint})
  assert.equal(applied.version,review.version+1)
  const {assetId,layerId}=applied.result
  assert.notEqual(assetId,input.assetId)
  assert.equal(call('render.preview',{assetId}).result.data,review.result.after)
  assert.deepEqual(get(decode64(call('render.preview',{assetId,layerId}).result.data),3,4),translucent)
  assert.equal(call('render.preview',{assetId,layerId:input.layerId}).result.data,review.result.rest)
  assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,source)
  assert.deepEqual(e.store.load('woodland').p.assets[assetId].frames[0].overrides,{})
  assert.ok(call('component_reshape.preview',{assetId,layerId,axis:'x',seam:2,amount:1,anchor:'center'}).ok)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId}).ok,false)
  assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,source)
})

test('combined workflow rejects rest overlap, clear-but-protected destination, off-canvas and each stale pin',t=>{
  const {e,call,input,select}=fixture(t)
  const opts={...input,axis:'x',seam:2,amount:1}, preview='reference_component.reshape_preview', apply='reference_component.reshape_apply'
  select()
  const review=call(preview,opts)
  assert.match(e.call(preview,{...opts,amount:3}).error.message,/leave the canvas/i)
  const pin={expectedVersion:review.version,fingerprint:review.result.fingerprint}
  assert.equal(e.call(apply,{...opts,...pin,amount:2}).error.code,'CONFLICT')
  assert.equal(e.call(apply,{...opts,...pin,name:'Another name'}).error.code,'CONFLICT')
  assert.match(e.call(apply,{...opts,fingerprint:pin.fingerprint}).error.message,/preview/i)
  assert.equal(call('workspace.inspect').version,pin.expectedVersion)
  select(1,3,1,1)
  const regionId=call('protected_regions.save',{assetId:input.assetId,name:'Protected gap'}).result.regionId
  const selected=select()
  assert.match(e.call(preview,opts).error.message,/enter a protected area/i)
  assert.equal(e.call(apply,{...opts,...pin}).error.code,'CONFLICT')
  assert.equal(call('workspace.inspect').version,selected.version)
  call('protected_regions.remove',{assetId:input.assetId,regionId})
  call('selection.create_mask',{assetId:input.assetId,mode:'clear'})
  call('draw.stroke',{assetId:input.assetId,layerId:input.layerId,kind:'rectangle',filled:true,color:'#eeeeee',points:[[1,3],[1,4]]})
  select()
  assert.match(e.call(preview,opts).error.message,/overlap artwork outside the selected component/i)
})

test('combined CLI, SDK, REST and compact/lean MCP share all four exact PNGs and REST apply matches preview',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-combined-component-')),database=join(temp,'component.sqlite')
  const {call,input,select}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  select()
  const env={...process.env,SPRITEFORGE_DB:database,PORT:'0'}
  const sdk=studio({database})
  const client=new Client({name:'split-reshape-test',version:'1'})
  const server=spawn(process.execPath,['server.js'],{env})
  try{
    const url=String((await once(server.stdout,'data'))[0]).trim().split(' ').at(-1)
    const rest=async(tool,args)=>await fetch(url+'/api/call',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args}),
    })
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const tool='reference_component.reshape_preview',opts={...input,axis:'x',seam:2,amount:1},expected=call(tool,opts)
    const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(opts)],{env,encoding:'utf8'}))
    assert.deepEqual((await sdk.call(tool,opts)).result,expected.result)
    assert.deepEqual(cli.result,expected.result)
    const http=await rest(tool,opts)
    assert.equal(http.status,200)
    assert.deepEqual((await http.json()).result,expected.result)
    const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:opts}})
    assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
    const images=['before','component','rest','after']
    assert.deepEqual(remote.content.filter(c=>c.type==='image').map(c=>c.data),images.map(k=>expected.result[k]))
    assert.deepEqual(remote.structuredContent.result.metrics,expected.result.metrics)
    for(const field of images)assert.ok(!(field in remote.structuredContent.result))
    const pin={expectedVersion:expected.version,fingerprint:expected.result.fingerprint}
    const applied=await rest('reference_component.reshape_apply',{...opts,...pin})
    assert.equal(applied.status,200)
    const {result:{assetId}}=await applied.json()
    assert.equal(call('render.preview',{assetId}).result.data,expected.result.after)
    assert.equal((await rest('reference_component.reshape_apply',{...opts,...pin})).status,409)
  }finally{
    await client.close();sdk.close()
    if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
  }
})
