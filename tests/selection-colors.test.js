import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { studio } from '../sdk.js'
import { Engine } from '../core/index.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'

const previewTool='selection.keep_colors_preview', applyTool='selection.keep_colors', swatchesTool='selection.keep_colors_swatches'
const decode64=data=>decode(Buffer.from(data,'base64'))
const wood='#8a5942', near='#8a5943', moss='#374f30', transluc='#8a594280', dark='#372018'
function fixture(t,database=':memory:'){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const art=bitmap(12,12)
  for(const [x,y,c] of [[3,3,wood],[4,3,wood],[5,3,near],[3,4,wood],[4,4,moss],[5,4,dark],[3,5,transluc],[4,5,wood],[10,10,wood]])
    set(art,x,y,color(c))
  const {asset}=call('image.import',{name:'Wheel behind an awning',png:png(art).toString('base64')}).result
  const assetId=asset.id,input={assetId,layerId:asset.layers[0].id}
  const select=(x=3,y=3,width=3,height=3)=>call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  return {e,call,input,assetId,select}
}

test('opaque and alpha-exact colors remove nearby, hole and occluded pixels without selecting outside or editing artwork',t=>{
  const {e,call,input,assetId,select}=fixture(t)
  select(3,3,1,1)
  const {regionId}=call('protected_regions.save',{assetId,name:'Hold at top left'}).result
  call('selection.create_mask',{assetId,mode:'clear'})
  const above=call('layer.create',{assetId,name:'Awning'}).result.layerId
  for(const [x,c] of [[4,wood],[5,near]])
    call('draw.stroke',{assetId,layerId:above,kind:'rectangle',filled:true,color:c,points:[[x,3],[x,3]]})
  select()
  const source=call('render.preview',{assetId}).result.data
  const original=call('render.preview',{assetId,selection:true}).result.data
  const originalBlobs=e.store.load('woodland').p.assets[assetId].layers.map(l=>l.pixels)
  const swatches=call(swatchesTool,input)
  assert.deepEqual(swatches.result,{swatches:[
    {color:wood,pixels:3},{color:dark,pixels:1},{color:moss,pixels:1},{color:transluc,pixels:1},
  ],uniqueColors:4,omittedColors:0})
  const opts={...input,colors:[wood.toUpperCase(),transluc]}
  const review=call(previewTool,opts)
  assert.equal(review.version,swatches.version)
  assert.equal(review.result.matched,4)
  assert.equal(review.result.removed,5)
  const pm=decode64(review.result.data)
  const kept=[[3,3],[3,4],[3,5],[4,5]]
  for(let y=0;y<12;y++)for(let x=0;x<12;x++)
    assert.deepEqual(get(pm,x,y),kept.some(([a,b])=>x===a&&y===b)?[255,255,255,255]:[0,0,0,0])
  const applied=call(applyTool,{...opts,expectedVersion:review.version})
  assert.equal(applied.version,review.version+1)
  assert.equal(applied.result.matched,review.result.matched)
  assert.equal(applied.result.removed,review.result.removed)
  assert.equal(call('render.preview',{assetId,selection:true}).result.data,review.result.data)
  assert.equal(call('render.preview',{assetId}).result.data,source)
  assert.deepEqual(e.store.load('woodland').p.assets[assetId].layers.map(l=>l.pixels),originalBlobs)
  assert.equal(call('protected_regions.list',{assetId}).result.regions[0].id,regionId)
  call('history.undo')
  assert.equal(call('render.preview',{assetId,selection:true}).result.data,original)
  assert.equal(call('render.preview',{assetId}).result.data,source)
  call('history.redo')
  assert.equal(call('render.preview',{assetId,selection:true}).result.data,review.result.data)
})

test('requires present selection, guards stale version and transparency, and leaves an explicit empty mask',t=>{
  const {e,call,input,assetId,select}=fixture(t)
  const opts={...input,colors:[wood]}
  const absent=call('workspace.inspect').version
  for(const tool of [previewTool,applyTool,swatchesTool])
    assert.match(e.call(tool,tool===swatchesTool?input:opts).error.message,/create a selection first/i)
  assert.equal(call('workspace.inspect').version,absent)
  select()
  assert.match(e.call(previewTool,{...opts,colors:['#00000000']}).error.message,/transparent/i)
  const review=call(previewTool,opts)
  assert.equal(review.result.matched,4)
  select(0,0,1,1)
  assert.equal(e.call(applyTool,{...opts,expectedVersion:review.version}).error.code,'CONFLICT')
  const empty=call(previewTool,opts)
  assert.equal(empty.result.matched,0)
  assert.equal(empty.result.removed,1)
  call(applyTool,{...opts,expectedVersion:empty.version})
  assert.deepEqual(decode64(call('render.preview',{assetId,selection:true}).result.data).data,Buffer.alloc(12*12*4))
  assert.ok(e.store.load('woodland').p.assets[assetId].selection)
  assert.deepEqual(call(swatchesTool,input).result.swatches,[])
})

test('actual REST and SDK agree on swatches, exact mask PNG and applied result',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-selection-colors-')),database=join(temp,'selection.sqlite')
  const {input,assetId,select}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  select()
  const sdk=studio({database})
  const server=spawn(process.execPath,['server.js'],{env:{...process.env,SPRITEFORGE_DB:database,PORT:'0'}})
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
    assert.deepEqual((await rest(swatchesTool,input)).result,(await sdk.call(swatchesTool,input)).result)
    const opts={...input,colors:[wood,transluc]},review=await rest(previewTool,opts)
    assert.deepEqual(review.result,(await sdk.call(previewTool,opts)).result)
    const applied=await rest(applyTool,{...opts,expectedVersion:review.version})
    assert.equal(applied.result.matched,review.result.matched)
    assert.equal((await sdk.call('render.preview',{assetId,selection:true})).result.data,review.result.data)
  }finally{
    sdk.close()
    if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
  }
})
