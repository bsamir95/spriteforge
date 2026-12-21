import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'
import { studio } from '../sdk.js'

const brown=color('#71412d'), brass=color('#dabc69'), dark=color('#322823'), blank=[0,0,0,0]
const decode64=data=>decode(Buffer.from(data,'base64'))
function fixture(t,extras=[],database=':memory:'){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const im=bitmap(16,16)
  const list=[[2,3,brown],[3,3,dark],[4,3,brass],[2,4,brown],[4,4,brass],[3,5,dark],
    [11,10,dark],...extras]
  for(const [x,y,c] of list)set(im,x,y,c)
  const {asset}=call('image.import',{name:'Drawer',png:png(im).toString('base64')}).result
  const input={assetId:asset.id,layerId:asset.layers[0].id,axis:'x',seam:3,amount:2}
  const select=(x=2,y=3,width=3,height=3)=>call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  const apply=(trial)=>call('component_reshape.apply',{...input,fingerprint:trial.result.fingerprint,expectedVersion:trial.version})
  return {e,call,input,select,apply}
}
test('geometry preview pins leading pixels, extends the seam and moves the right edge with holes intact',t=>{
  const {e,call,input,select,apply}=fixture(t)
  select(2,3,1,1)
  call('protected_regions.save',{assetId:input.assetId,name:'Fixed leading corner'})
  const selected=select()
  const p=call('component_reshape.preview',input)
  assert.equal(p.version,selected.version)
  assert.equal(call('workspace.inspect').version,p.version)
  assert.deepEqual(p.result.metrics,{addedPixels:4,movedPixels:2,changedPixels:7,
    beforeBounds:{x:2,y:3,w:3,h:3},afterBounds:{x:2,y:3,w:5,h:3}})
  const a=decode64(p.result.after), b=decode64(p.result.before)
  assert.equal(a.w,b.w); assert.equal(a.h,b.h)
  const expected=[[4,3,dark],[5,3,dark],[6,3,brass],[4,4,blank],[6,4,brass],[4,5,dark],[5,5,dark]]
  for(let y=0;y<16;y++)for(let x=0;x<16;x++)
    assert.deepEqual(get(a,x,y),expected.find(k=>k[0]===x&&k[1]===y)?.[2]??get(b,x,y))
  assert.deepEqual(get(a,5,4),blank)
  const committed=apply(p)
  const copy=committed.result.assetId
  assert.notEqual(copy,input.assetId)
  assert.equal(committed.version,p.version+1)
  assert.equal(call('render.preview',{assetId:copy}).result.data,p.result.after)
  assert.equal(call('render.preview',{assetId:input.assetId}).result.data,p.result.before)
  assert.equal(call('protected_regions.list',{assetId:copy}).result.regions.length,1)
  const exported=call('export.asset',{assetId:copy,format:'png'}).result.data
  assert.deepEqual(decode64(exported).data,a.data)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:copy}).ok,false)
})
test('the same tool lengthens vertically, preserving the top and bottom profile',t=>{
  const {call,input,select}=fixture(t)
  select()
  const p=call('component_reshape.preview',{...input,axis:'y',seam:4,amount:1})
  const a=decode64(p.result.after),b=decode64(p.result.before)
  assert.deepEqual(get(a,2,3),get(b,2,3))
  assert.deepEqual(get(a,3,6),get(b,3,5))
  assert.deepEqual(get(a,2,5),get(b,2,4))
  assert.deepEqual(get(a,4,5),get(b,4,4))
  assert.deepEqual(get(a,3,5),blank)
  assert.deepEqual(p.result.metrics.afterBounds,{x:2,y:3,w:3,h:4})
})
test('refuses other layers, unselected content, canvas overflow and invalid seams without writes',t=>{
  const {e,call,input,select}=fixture(t,[[6,4,brown],[15,3,dark]])
  const v=select().version
  assert.match(e.call('component_reshape.preview',input).error.message,/overlap pixels outside/)
  assert.match(e.call('component_reshape.preview',{...input,seam:4}).error.message,/trailing edge/)
  assert.equal(call('workspace.inspect').version,v)
  select(2,3,14,3)
  assert.match(e.call('component_reshape.preview',input).error.message,/leave the canvas/)
  select()
  call('selection.create_mask',{assetId:input.assetId,mode:'clear'})
  const cover=call('layer.create',{assetId:input.assetId,name:'Attached décor'}).result.layerId
  call('draw.stroke',{assetId:input.assetId,layerId:cover,kind:'rectangle',filled:true,color:'#eeeeee',points:[[5,2],[6,3]]})
  select()
  assert.match(e.call('component_reshape.preview',input).error.message,/overlap another layer/)
})
test('refuses protected moved and destination pixels and cannot save stale reviews',t=>{
  const {e,call,input,select}=fixture(t)
  select(6,4,1,1)
  const destination=call('protected_regions.save',{assetId:input.assetId,name:'Clear protected slot'}).result.regionId
  select()
  assert.match(e.call('component_reshape.preview',input).error.message,/protected area/)
  call('protected_regions.remove',{assetId:input.assetId,regionId:destination})
  select(4,3,1,1)
  const moved=call('protected_regions.save',{assetId:input.assetId,name:'Protected leg'}).result.regionId
  select()
  assert.match(e.call('component_reshape.preview',input).error.message,/move a protected pixel/)
  call('protected_regions.remove',{assetId:input.assetId,regionId:moved})
  const p=call('component_reshape.preview',input)
  assert.equal(e.call('component_reshape.apply',{...input,fingerprint:p.result.fingerprint}).ok,false)
  assert.equal(e.call('component_reshape.apply',{...input,fingerprint:'0'.repeat(64),expectedVersion:p.version}).error.code,'CONFLICT')
  select(2,3,3,2)
  assert.equal(e.call('component_reshape.apply',{...input,fingerprint:p.result.fingerprint,expectedVersion:p.version}).error.code,'CONFLICT')
})
test('MCP compact/lean, CLI and SDK return identical previews from shared core',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-reshape-')), database=join(temp,'reshape.sqlite')
  const {call,input,select}=fixture(t,[],database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  select()
  const env={...process.env,SPRITEFORGE_DB:database}
  const sdk=studio({database})
  const client=new Client({name:'reshape-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    for(const opts of [input,{...input,seam:2,anchor:'center'}]){
      const expected=call('component_reshape.preview',opts)
      const cli=JSON.parse(execFileSync(process.execPath,['cli.js','component_reshape.preview',JSON.stringify(opts)],{env,encoding:'utf8'}))
      const direct=await sdk.call('component_reshape.preview',opts)
      assert.deepEqual(direct.result,expected.result)
      assert.deepEqual(cli.result,expected.result)
      const remote=await client.callTool({name:'system.invoke',arguments:{tool:'component_reshape.preview',args:opts}})
      assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
      assert.deepEqual(remote.content.filter(c=>c.type==='image').map(c=>c.data),[expected.result.before,expected.result.after])
      assert.deepEqual(remote.structuredContent.result.metrics,expected.result.metrics)
      for(const field of ['before','after'])assert.ok(!(field in remote.structuredContent.result))
    }
  }finally{await client.close();sdk.close()}
})

function centeredFixture(t,axis,even=false,extras=[],emptyBand=false){
  const xy=(v,u)=>axis==='x'?[v,u]:[u,v]
  const min=4,max=even?9:10,seam=5,trailing=min+max-seam
  const component=[]
  for(let v=min;v<=max;v++)for(let u=7;u<=9;u++){
    if((u===8&&v===seam)||(emptyBand&&v===7))continue
    component.push([...xy(v,u),v===min?brown:v===max?brass:u===8?dark:color('#838a4b')])
  }
  const {e,call,input,select}=fixture(t,[...component,...extras])
  const choose=()=>axis==='x'?select(min,7,max-min+1,3):select(7,min,3,max-min+1)
  return{e,call,input:{...input,axis,seam,amount:2,anchor:'center'},choose,select,xy,min,max,seam,trailing}
}
for(const [axis,even] of [['x',true],['y',false]])test('centered '+axis+' resize pins every middle pixel and preserves mirrored center and holes',t=>{
  const {e,call,input,choose,xy,min,max,seam,trailing}=centeredFixture(t,axis,even)
  choose()
  const review=call('component_reshape.preview',input)
  assert.deepEqual(review.result.metrics.seams,[seam,trailing])
  const {beforeBounds,afterBounds}=review.result.metrics
  const [origin,span]=axis==='x'?['x','w']:['y','h']
  assert.equal(afterBounds[origin],beforeBounds[origin]-2)
  assert.equal(afterBounds[span],beforeBounds[span]+4)
  assert.equal(2*afterBounds[origin]+afterBounds[span],2*beforeBounds[origin]+beforeBounds[span])
  const a=decode64(review.result.before),b=decode64(review.result.after)
  for(let v=0;v<16;v++)for(let u=0;u<16;u++){
    const before=get(a,...xy(v,u))
    let expected=before
    if(u>=7&&u<=9&&v>=min-2&&v<=max+2){
      const src=v<seam?Math.min(v+2,seam):v>trailing?Math.max(v-2,trailing):v
      expected=get(a,...xy(src,u))
    }
    assert.deepEqual(get(b,...xy(v,u)),expected)
  }
  assert.equal(call('workspace.inspect').version,review.version)
  const copy=call('component_reshape.apply',{...input,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.equal(copy.version,review.version+1)
  assert.equal(call('render.preview',{assetId:input.assetId}).result.data,review.result.before)
  assert.equal(call('render.preview',{assetId:copy.result.assetId}).result.data,review.result.after)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:copy.result.assetId}).ok,false)
})
test('center rejects a middle/right seam, an empty left edge, and a gap between valid seams without mutation',t=>{
  const {e,call,input,choose}=centeredFixture(t,'x',false,[],true)
  const version=choose().version
  assert.match(e.call('component_reshape.preview',{...input,seam:7}).error.message,/leading half/)
  assert.match(e.call('component_reshape.preview',{...input,seam:3}).error.message,/leading half/)
  assert.match(e.call('component_reshape.preview',input).error.message,/empty band/)
  assert.equal(call('workspace.inspect').version,version)
})
test('center checks the left edge and protects both stationary and moving regions appropriately',t=>{
  const {e,call,input,choose,select}=centeredFixture(t,'x')
  const inspect=(more={})=>e.call('component_reshape.preview',{...input,...more})
  select(7,7,1,1)
  call('protected_regions.save',{assetId:input.assetId,name:'Pinned middle'})
  choose()
  assert.ok(inspect().ok)
  assert.match(inspect({amount:5}).error.message,/leave the canvas/)
  select(2,7,1,1)
  const left=call('protected_regions.save',{assetId:input.assetId,name:'Protected empty destination'}).result.regionId
  choose()
  assert.match(inspect().error.message,/enter a protected area/)
  call('protected_regions.remove',{assetId:input.assetId,regionId:left})
  select(4,7,1,1)
  call('protected_regions.save',{assetId:input.assetId,name:'Protected moving detail'})
  choose()
  assert.match(inspect().error.message,/move a protected pixel/)
})
test('center refuses an unselected same-layer pixel at its new leading edge',t=>{
  const {e,call,input,choose}=centeredFixture(t,'x',false,[[2,7,brown]])
  const version=choose().version
  assert.match(e.call('component_reshape.preview',input).error.message,/outside the selected component/)
  assert.equal(call('workspace.inspect').version,version)
})
