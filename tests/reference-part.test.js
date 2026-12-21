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
  const touching=touchingFixture(t,{database})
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
    const guide={...touching.args,boundary:[[10,2],[10,15]]}
    const guided=await invoke(reviewTool,guide)
    assert.equal(guided.structuredContent.result.status,'candidate')
    const known=call(reviewTool,guide)
    assert.deepEqual(guided.content.filter(x=>x.type==='image').map(x=>x.data),[known.result.data,known.result.mask])
    const blocked=await invoke(reviewTool,{...guide,boundary:[[10,4],[10,12]]})
    assert.equal(blocked.structuredContent.result.reason,'excluded-reachable')
    const saved=await invoke(selectTool,{...guide,fingerprint:known.result.fingerprint},known.version)
    assert.equal(saved.isError??false,false,JSON.stringify(saved.structuredContent?.error))
    assert.equal(selectionBytes(call,touching.assetId),known.result.mask)
  }finally{await client.close()}
})

function touchingFixture(t,{partial=false,database=':memory:'}={}){
  const {e,call}=fixture(t,{database})
  const art=bitmap(24,24)
  rect(art,4,4,12,10,ink[1])
  rect(art,17,4,6,6,cool)
  if(partial)set(art,5,4,[200,117,55,128])
  const {assetId,asset}=call('image.import',{name:'Two touching same-ink parts',png:png(art).toString('base64')}).result
  return {e,call,assetId,art,args:{assetId,layerId:asset.layers[0].id,x:6,y:8,exclude:[14,8]}}
}

test('negative anchor refuses connected same ink and a short cut that still leaks around either endpoint',t=>{
  const {e,call,args}=touchingFixture(t)
  for(const boundary of [undefined,[[10,5],[10,13]],[[10,4],[10,12]],[[10,6],[10,11]]]){
    const input={...args,...(boundary?{boundary}:{})}
    const review=call(reviewTool,input)
    assert.equal(review.result.status,'abstain')
    assert.equal(review.result.reason,'excluded-reachable')
    assert.ok(!review.result.mask)
    assert.match(e.call(selectTool,{...input,expectedVersion:review.version,
      fingerprint:review.result.fingerprint}).error.message,/no safe part/i)
    assert.equal(call('workspace.inspect').version,review.version)
  }
})

test('complete straight or diagonal cuts separate chosen sides without painting pixels, and each trace is review-pinned',t=>{
  const {e,call,assetId,args}=touchingFixture(t)
  call('selection.create_mask',{assetId,mode:'rectangle',x:0,y:0,width:1,height:1})
  const old=selectionBytes(call,assetId)
  const original=call('render.preview',{assetId}).result.data
  const variants=[
    {x:6,y:8,exclude:[14,8],boundary:[[10,2],[10,15]],inside:(x,y)=>x<10},
    {x:14,y:8,exclude:[6,8],boundary:[[10,15],[10,2]],inside:(x,y)=>x>10},
    {x:7,y:6,exclude:[7,12],boundary:[[2,8],[16,8]],inside:(x,y)=>y<8},
    {x:7,y:12,exclude:[7,6],boundary:[[16,8],[2,8]],inside:(x,y)=>y>8},
    {x:14,y:5,exclude:[5,12],boundary:[[3,3],[15,15]],inside:(x,y)=>x>y},
    {x:5,y:12,exclude:[14,5],boundary:[[15,15],[3,3]],inside:(x,y)=>x<y},
  ]
  for(const {inside,...guide} of variants){
    const input={...args,...guide}, review=call(reviewTool,input)
    assert.equal(review.result.status,'candidate',JSON.stringify(review.result.reason))
    const actual=asImage(review.result.mask)
    assert.equal(review.result.candidate.material,'unknown')
    assert.ok(review.result.candidate.pixels>0)
    for(let y=0;y<24;y++)for(let x=0;x<24;x++){
      const hit=x>=4&&x<16&&y>=4&&y<14&&inside(x,y)
      assert.deepEqual(get(actual,x,y),hit?[255,255,255,255]:[0,0,0,0])
    }
    const reversed=call(reviewTool,{...input,boundary:[...input.boundary].reverse()})
    assert.equal(reversed.result.mask,review.result.mask)
    const pin={fingerprint:review.result.fingerprint,expectedVersion:review.version}
    assert.equal(e.call(selectTool,{...input,boundary:[...input.boundary].reverse(),...pin}).error.code,'CONFLICT')
    assert.equal(selectionBytes(call,assetId),old)
    const applied=call(selectTool,{...input,...pin})
    assert.equal(applied.version,review.version+1)
    assert.equal(selectionBytes(call,assetId),review.result.mask)
    assert.equal(call('render.preview',{assetId}).result.data,original)
    assert.equal(e.call(selectTool,{...input,...pin}).error.code,'CONFLICT')
    call('history.undo')
    assert.equal(selectionBytes(call,assetId),old)
  }
})
function selectionBytes(call,assetId){return call('render.preview',{assetId,selection:true}).result.data}

test('explicit closed loop keeps only its interior and refuses internal duplicates',t=>{
  const {call,args}=touchingFixture(t)
  const corners=[[5,5],[9,5],[9,11],[5,11]]
  const open=call(reviewTool,{...args,boundary:corners})
  assert.equal(open.result.reason,'excluded-reachable')
  const boundary=[...corners,corners[0]]
  const review=call(reviewTool,{...args,boundary})
  assert.equal(review.result.status,'candidate')
  assert.equal(review.result.candidate.pixels,15)
  const mask=asImage(review.result.mask)
  for(let y=0;y<24;y++)for(let x=0;x<24;x++)
    assert.deepEqual(get(mask,x,y),x>5&&x<9&&y>5&&y<11?[255,255,255,255]:[0,0,0,0])
  assert.equal(call(reviewTool,{...args,boundary:[corners[0],corners[1],corners[1],...corners.slice(2),corners[0]]}).result.reason,
    'invalid-boundary')
})

test('invalid and ineffective cuts fail closed; a valid cut cannot include a named protection or mixed edge',t=>{
  const {call,assetId,args}=touchingFixture(t,{partial:true})
  const clean={...args,boundary:[[10,2],[10,15]]}
  const checks=[
    [{...clean,exclude:undefined},'invalid-boundary'],
    [{...clean,exclude:[-1,8]},'invalid-exclude'],
    [{...clean,exclude:[6,8]},'invalid-exclude'],
    [{...clean,exclude:[0,0]},'invalid-exclude'],
    [{...clean,exclude:[5,4]},'invalid-exclude'],
    [{...clean,boundary:[[10,5],[10,5]]},'invalid-boundary'],
    [{...clean,boundary:[[10,-1],[10,15]]},'invalid-boundary'],
    [{...clean,boundary:[[6,2],[6,15]]},'invalid-boundary'],
    [{...clean,boundary:[[14,2],[14,15]]},'invalid-boundary'],
    [{...clean,boundary:[[0,3],[0,15]]},'invalid-boundary'],
    [{...clean,exclude:[20,8]},'invalid-boundary'],
    [clean,'ambiguous-neighbor'],
  ]
  for(const [input,reason] of checks)assert.equal(call(reviewTool,input).result.reason,reason,JSON.stringify(input))
  const right={...clean,x:14,y:8,exclude:[6,8]}
  assert.equal(call(reviewTool,right).result.status,'candidate')
  call('selection.create_mask',{assetId,mode:'rectangle',x:14,y:6,width:1,height:1})
  call('protected_regions.save',{assetId,name:'Right original ink'})
  assert.equal(call(reviewTool,right).result.reason,'protected-boundary')
  assert.equal(call(reviewTool,{...args,exclude:[20,8]}).result.reason,'protected-boundary')
})
