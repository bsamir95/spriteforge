import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'

const ink=['#a35b32','#c87537','#db9255'], cool='#3a71b8'
const reviewTool='reference_part.preview',selectTool='reference_part.select'
const rect=(art,x,y,w,h,c)=>{for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)set(art,u,v,color(c))}
const asImage=d=>decode(Buffer.from(d,'base64'))
const selected=data=>Array.from(asImage(data).data.filter((_,i)=>i%4===3)).reduce((a,b)=>a+(b===255),0)
function fixture(t,{database=':memory:',joinNeighbor=false,broad=false,partial=false}={}){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const art=bitmap(24,16)
  if(broad)rect(art,4,4,12,9,ink[0])
  else{
    for(let i=0;i<3;i++)rect(art,2+i*2,2,2,5,ink[i])
    rect(art,8,2,4,5,cool)
    rect(art,17,2,4,5,ink[1])
    set(art,5,4,[0,0,0,0])
    set(art,13,10,color(ink[0]))
    if(partial)set(art,2,2,[163,91,50,160])
    if(joinNeighbor)rect(art,8,4,9,1,ink[1])
  }
  const {assetId,asset}=call('image.import',{name:'Unseen flattened silhouette',png:png(art).toString('base64')}).result
  const args={assetId,layerId:asset.layers[0].id,x:3,y:3}
  return {e,call,args,art}
}
test('direct anchor expands a color family beyond Magic Wand but excludes holes, neighbors and detached same-color pixels',t=>{
  const {e,call,args}=fixture(t)
  const base=call('render.preview',{assetId:args.assetId}).result.data
  const pick=(args)=>call('selection.create_mask',args)
  const selection=()=>call('render.preview',{assetId:args.assetId,selection:true}).result.data
  pick({assetId:args.assetId,x:3,y:3,mode:'wand'})
  const exactWand=selection()
  assert.equal(selected(exactWand),10)
  const before=call('workspace.inspect').version
  const review=call(reviewTool,args)
  assert.equal(review.result.status,'candidate')
  assert.equal(review.result.candidate.material,'unknown')
  assert.equal(review.result.candidate.evidence,'none')
  assert.equal(review.result.candidate.pixels,29)
  assert.equal(selected(review.result.mask),29)
  assert.equal(review.version,before)
  assert.equal(selection(),exactWand)
  const mask=asImage(review.result.mask)
  for(let y=0;y<16;y++)for(let x=0;x<24;x++){
    const hit=x>=2&&x<8&&y>=2&&y<7&&!(x===5&&y===4)
    assert.deepEqual(get(mask,x,y),hit?[255,255,255,255]:[0,0,0,0])
  }
  const valid={...args,fingerprint:review.result.fingerprint,expectedVersion:review.version}
  assert.equal(e.call(selectTool,{...valid,x:18}).error.code,'CONFLICT')
  assert.match(e.call(selectTool,{...args,fingerprint:valid.fingerprint}).error.message,/preview/i)
  const applied=call(selectTool,{...valid,reviewedMaterial:'metal'})
  assert.equal(applied.version,before+1)
  assert.equal(applied.result.candidate.material,'unknown')
  assert.equal(applied.result.reviewedMaterial,'metal')
  assert.deepEqual(call('material_samples.list',{assetId:args.assetId}).result.examples,[])
  assert.equal(selection(),review.result.mask)
  assert.equal(call('render.preview',{assetId:args.assetId}).result.data,base)
  assert.equal(e.call(selectTool,valid).error.code,'CONFLICT')
  call('history.undo')
  assert.equal(selection(),exactWand)
})

test('never keeps an unsafe anchor when protection, transparency, too-small, canvas edge, or overlapping layers are present',t=>{
  const {e,call,args}=fixture(t)
  const abstain=(reason,patch={})=>{
    const review=call(reviewTool,{...args,...patch})
    assert.equal(review.result.status,'abstain')
    assert.equal(review.result.reason,reason)
    assert.ok(!review.result.mask)
    assert.match(e.call(selectTool,{...args,...patch,expectedVersion:review.version,
      fingerprint:review.result.fingerprint}).error.message,/no safe part/i)
    assert.equal(call('workspace.inspect').version,review.version)
  }
  abstain('background',{x:5,y:4})
  abstain('too-small',{x:13,y:10})
  abstain('outside-canvas',{x:-1,y:3})
  call('selection.create_mask',{assetId:args.assetId,x:7,y:6,width:1,height:1,mode:'rectangle'})
  const {regionId}=call('protected_regions.save',{assetId:args.assetId,name:'Protected edge'}).result
  abstain('protected-boundary')
  call('protected_regions.remove',{assetId:args.assetId,regionId})
  call('selection.create_mask',{assetId:args.assetId,mode:'clear'})
  const {layerId}=call('layer.create',{assetId:args.assetId,name:'Overlapping translucent sibling'}).result
  call('draw.stroke',{assetId:args.assetId,layerId,kind:'rectangle',filled:true,color:'#33281899',points:[[4,3],[5,4]]})
  abstain('ambiguous-neighbor')
})
test('refuses a same-family one-edge join between substantial shapes and a whole-art candidate',t=>{
  const a=fixture(t,{joinNeighbor:true})
  assert.equal(a.call(reviewTool,a.args).result.reason,'ambiguous-neighbor')
  const b=fixture(t,{broad:true})
  assert.equal(b.call(reviewTool,{...b.args,x:6,y:6}).result.reason,'broad-region')
})

test('partially transparent anchor pixels and adjoining mixed edges never produce a proposal',t=>{
  const {call,args}=fixture(t,{partial:true})
  for(const extra of [{x:2,y:2},{}]){
    const result=call(reviewTool,{...args,...extra}).result
    assert.equal(result.status,'abstain')
    assert.equal(result.reason,'ambiguous-neighbor')
    assert.ok(!result.mask)
  }
})

test('compact/lean MCP carries native overlay and mask independently, and one reviewed select restores the same mask',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-reference-part-')),database=join(temp,'fixture.sqlite')
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const {call,args}=fixture(t,{database})
  const client=new Client({name:'anchor-proposal-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
      env:{...process.env,SPRITEFORGE_DB:database}}))
    const invoke=async(tool,input,expectedVersion)=>await client.callTool({name:'system.invoke',
      arguments:{tool,args:input,...(expectedVersion===undefined?{}:{expectedVersion})}})
    const expected=call(reviewTool,args), p=await invoke(reviewTool,args)
    assert.equal(p.isError??false,false,JSON.stringify(p.structuredContent?.error))
    assert.deepEqual(p.content.filter(x=>x.type==='image').map(x=>x.data),[expected.result.data,expected.result.mask])
    assert.deepEqual(p.structuredContent.result.candidate,expected.result.candidate)
    assert.ok(!('mask' in p.structuredContent.result)&&!('data' in p.structuredContent.result))
    const blank=await invoke(reviewTool,{...args,x:0,y:0})
    assert.equal(blank.structuredContent.result.status,'abstain')
    assert.equal(blank.content.filter(x=>x.type==='image').length,1)
    const applied=await invoke(selectTool,{...args,fingerprint:expected.result.fingerprint},expected.version)
    assert.equal(applied.isError??false,false,JSON.stringify(applied.structuredContent?.error))
    assert.equal(call('render.preview',{assetId:args.assetId,selection:true}).result.data,expected.result.mask)
  }finally{await client.close()}
})
