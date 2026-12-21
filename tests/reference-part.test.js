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
  const {call,args}=fixture(t,{database})
  const touching=touchingFixture(t,{database})
  const refined=refinementFixture(t,{database})
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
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
    const refinementArgs={...refined.args,corrections:[poly('add',7,5,2,2),poly('subtract',6,8,1,1)]}
    const expectedRefinement=call(reviewTool,refinementArgs)
    const refinedPreview=await invoke(reviewTool,refinementArgs)
    assert.equal(refinedPreview.isError??false,false,JSON.stringify(refinedPreview.structuredContent?.error))
    assert.deepEqual(refinedPreview.structuredContent.result.refinement,expectedRefinement.result.refinement)
    assert.deepEqual(refinedPreview.content.filter(x=>x.type==='image').map(x=>x.data),
      [expectedRefinement.result.data,expectedRefinement.result.mask])
    const appliedRefinement=await invoke(selectTool,{...refinementArgs,fingerprint:expectedRefinement.result.fingerprint},
      expectedRefinement.version)
    assert.equal(appliedRefinement.isError??false,false,JSON.stringify(appliedRefinement.structuredContent?.error))
    assert.equal(selectionBytes(call,refined.assetId),expectedRefinement.result.mask)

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

const poly=(mode,x,y,width,height)=>({mode,points:[[x,y],[x+width,y],[x+width,y+height],[x,y+height]]})
function refinementFixture(t,{bypass=false,database=':memory:'}={}){
  const {e,call}=fixture(t,{database})
  const art=bitmap(24,24)
  rect(art,4,4,12,10,ink[1])
  rect(art,17,4,6,6,cool)
  rect(art,7,5,2,2,cool)
  if(bypass)rect(art,6,3,9,1,cool)
  const {assetId,asset}=call('image.import',{name:'Preview refinement fixture',png:png(art).toString('base64')}).result
  const layerId=asset.layers[0].id
  call('layer.update',{assetId,layerId,patch:{name:'Metal'}})
  return {e,call,assetId,art,args:{assetId,layerId,x:6,y:8,exclude:[14,8],boundary:bypass?[[10,4],[10,15]]:[[10,2],[10,15]]}}
}
test('ordered polygons refine a candidate locally; one confirm and one Undo preserve source/protection and avoid preview writes',t=>{
  const {e,call,args,assetId}=refinementFixture(t)
  for(const name of ['Blank 1','Blank 2','Blank 3'])call('layer.create',{assetId,name})
  call('selection.create_mask',{assetId,mode:'rectangle',x:7,y:5,width:1,height:1})
  call('protected_regions.save',{assetId,name:'Preserve small patch'})
  call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:1,height:1})
  const previous=selectionBytes(call,assetId), source=call('render.preview',{assetId}).result.data
  const original=call(reviewTool,args)
  assert.equal(original.result.candidate.material,'metal')
  const before=e.store.row('woodland'), cache=e.store.renderCacheStats()
  const numBlobs=()=>e.store.db.prepare('SELECT count(*) AS n FROM blobs').get().n
  const numAudit=()=>e.store.db.prepare('SELECT count(*) AS n FROM audit').get().n
  const blobs=numBlobs(), audit=numAudit()
  const opts={...args,corrections:[poly('add',7,5,2,2),poly('add',10,7,3,2),poly('subtract',6,8,1,1)]}
  const preview=call(reviewTool,opts)
  assert.equal(preview.result.status,'candidate')
  assert.deepEqual(preview.result.refinement,{operations:3,addedPixels:3,removedPixels:1,blockedPixels:7})
  assert.equal(preview.result.candidate.material,'unknown')
  const mask=asImage(preview.result.mask)
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){
    const inside=x>=4&&x<10&&y>=4&&y<14&&!(x===7&&y===5)&&!(x===6&&y===8)
    assert.deepEqual(get(mask,x,y),inside?[255,255,255,255]:[0,0,0,0])
  }
  assert.equal(preview.version,before.version)
  assert.equal(e.store.row('woodland').head,before.head)
  assert.equal(numBlobs(),blobs)
  assert.equal(numAudit(),audit)
  assert.equal(e.store.renderCacheStats().entries,cache.entries)
  assert.equal(e.store.renderCacheStats().bytes,cache.bytes)
  assert.equal(selectionBytes(call,assetId),previous)
  assert.deepEqual(call(reviewTool,opts).result,preview.result)
  const pin={expectedVersion:preview.version,fingerprint:preview.result.fingerprint}
  assert.equal(e.call(selectTool,{...opts,corrections:opts.corrections.slice().reverse(),...pin}).error.code,'CONFLICT')
  assert.equal(e.call(selectTool,{...args,...pin}).error.code,'CONFLICT')
  const approved=call(selectTool,{...opts,...pin})
  assert.equal(approved.version,before.version+1)
  assert.deepEqual(approved.result.refinement,preview.result.refinement)
  assert.equal(selectionBytes(call,assetId),preview.result.mask)
  assert.equal(call('render.preview',{assetId}).result.data,source)
  assert.equal(call('protected_regions.list',{assetId}).result.regions.length,1)
  call('history.undo')
  assert.equal(selectionBytes(call,assetId),previous)
  assert.equal(call('render.preview',{assetId}).result.data,source)
})
test('empty and invalid polygon corrections refuse commit; later Add can restore a deliberate earlier Subtract',t=>{
  const {e,call,args,assetId}=refinementFixture(t)
  const base=call(reviewTool,args), region=poly('subtract',0,0,24,24)
  const empty=call(reviewTool,{...args,corrections:[region]})
  assert.equal(empty.result.reason,'empty-refinement')
  assert.deepEqual(empty.result.refinement,{operations:1,addedPixels:0,removedPixels:base.result.candidate.pixels,blockedPixels:0})
  assert.match(e.call(selectTool,{...args,corrections:[region],expectedVersion:empty.version,
    fingerprint:empty.result.fingerprint}).error.message,/no safe part/i)
  assert.equal(call('asset.inspect',{assetId}).result.asset.hasSelection,false)
  const dot=poly('add',6,8,1,1)
  const first=call(reviewTool,{...args,corrections:[region,dot]})
  const last=call(reviewTool,{...args,corrections:[dot,region]})
  assert.equal(first.result.candidate.pixels,1)
  assert.equal(last.result.reason,'empty-refinement')
  assert.equal(call(reviewTool,{...args,corrections:[poly('subtract',-1,0,5,5)]}).result.reason,'invalid-correction')
  assert.equal(call(reviewTool,{...args,corrections:[{mode:'add',points:[[2,2],[2,3],[2,4]]}]}).result.reason,'invalid-correction')
  assert.equal(e.call(reviewTool,{...args,corrections:Array(9).fill(dot)}).ok,false)
  assert.equal(call('workspace.inspect').version,base.version)
})
test('different-color bypass does not make the negative side eligible; Add cannot escape a chosen lasso limit',t=>{
  const one=refinementFixture(t,{bypass:true})
  const mixed=one.call(reviewTool,{...one.args,corrections:[poly('add',7,5,2,2),poly('add',13,5,2,2)]})
  assert.equal(mixed.result.status,'candidate')
  assert.equal(mixed.result.refinement.addedPixels,0)
  assert.equal(mixed.result.refinement.blockedPixels,8)
  assert.equal(mixed.result.mask,one.call(reviewTool,one.args).result.mask)
  const two=refinementFixture(t)
  const {boundary,exclude,...args}=two.args
  two.call('selection.create_mask',{assetId:two.assetId,mode:'rectangle',x:4,y:4,width:4,height:10})
  const bounded=two.call(reviewTool,{...args,withinSelection:true,corrections:[poly('add',7,5,2,2)]})
  assert.equal(bounded.result.status,'candidate')
  assert.deepEqual(bounded.result.refinement,{operations:1,addedPixels:2,removedPixels:0,blockedPixels:2})
  assert.deepEqual(get(asImage(bounded.result.mask),8,5),[0,0,0,0])
})

test('distinct anchor islands are one exact mask; preview is read-only and one Undo restores the old mask',t=>{
  const {e,call,args}=fixture(t)
  const {assetId}=args
  call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:1,height:1})
  const previous=selectionBytes(call,assetId)
  const art=call('render.preview',{assetId}).result.data
  const options={...args,additionalAnchors:[[18,3]]}
  const review=call(reviewTool,options)
  assert.equal(review.result.status,'candidate')
  assert.deepEqual(review.result.anchors,[{x:3,y:3,pixels:29},{x:18,y:3,pixels:20}])
  assert.equal(review.result.candidate.material,'unknown')
  assert.equal(review.result.candidate.pixels,49)
  const mask=asImage(review.result.mask)
  for(let y=0;y<16;y++)for(let x=0;x<24;x++)
    assert.equal(get(mask,x,y)[3],y>=2&&y<7&&((x>=2&&x<8&&!(x===5&&y===4))||(x>=17&&x<21))?255:0)
  assert.equal(selectionBytes(call,assetId),previous)
  const pinned={expectedVersion:review.version,fingerprint:review.result.fingerprint}
  assert.equal(e.call(selectTool,{...options,additionalAnchors:[[19,3]],...pinned}).error.code,'CONFLICT')
  const saved=call(selectTool,{...options,...pinned})
  assert.equal(saved.version,review.version+1)
  assert.equal(selectionBytes(call,assetId),review.result.mask)
  assert.equal(e.call(selectTool,{...options,...pinned}).error.code,'CONFLICT')
  call('history.undo')
  assert.equal(selectionBytes(call,assetId),previous)
  assert.equal(call('render.preview',{assetId}).result.data,art)
})

test('every extra anchor must be eligible and unique; absences never save a partial mask',t=>{
  const {e,call,args}=fixture(t)
  const {assetId}=args
  const before=call('workspace.inspect').version
  for(const [point,reason] of [[[4,3],'duplicate-component'],[[0,0],'background'],[[-1,0],'outside-canvas'],[[13,10],'too-small']]){
    const params={...args,additionalAnchors:[point]}
    const p=call(reviewTool,params)
    assert.equal(p.result.reason,reason)
    assert.deepEqual(p.result.failedAnchor,{index:1,x:point[0],y:point[1]})
    assert.ok(!p.result.mask)
    assert.equal(e.call(selectTool,{...params,expectedVersion:p.version,fingerprint:p.result.fingerprint}).ok,false)
  }
  assert.equal(e.call(reviewTool,{...args,additionalAnchors:Array(6).fill([18,3])}).ok,false)
  const traced=call(reviewTool,{...args,exclude:[18,3],boundary:[[12,0],[12,9]],additionalAnchors:[[18,3]]})
  assert.equal(traced.result.reason,'incompatible-boundary')
  assert.ok(!traced.result.mask)
  assert.equal(call(reviewTool,{...args,additionalAnchors:[[18,3]],corrections:[poly('subtract',2,2,1,1)]}).result.reason,'incompatible-refinement')
  assert.equal(call('workspace.inspect').version,before)
  call('selection.create_mask',{assetId,mode:'rectangle',x:17,y:2,width:1,height:1})
  call('protected_regions.save',{assetId,name:'Detached island protection'})
  assert.equal(call(reviewTool,{...args,additionalAnchors:[[18,3]]}).result.reason,'protected-boundary')
  assert.equal(call(reviewTool,{...args,additionalAnchors:[[18,3]],exclude:[19,3]}).result.reason,'excluded-reachable')
})


test('individually safe anchors still abstain when their combined mask is too broad',t=>{
  const {e,call}=fixture(t)
  const art=bitmap(24,16)
  rect(art,1,2,10,4,ink[1])
  rect(art,13,2,10,4,ink[1])
  rect(art,3,10,5,4,cool)
  const {asset,assetId}=call('image.import',{name:'Broad union',png:png(art).toString('base64')}).result
  const args={assetId,layerId:asset.layers[0].id,x:2,y:3}
  assert.equal(call(reviewTool,args).result.candidate.pixels,40)
  assert.equal(call(reviewTool,{...args,x:14,y:3}).result.candidate.pixels,40)
  const before=call('workspace.inspect').version
  const options={...args,additionalAnchors:[[14,3]]}
  const review=call(reviewTool,options)
  assert.equal(review.result.reason,'broad-region')
  assert.ok(!review.result.mask)
  assert.equal(e.call(selectTool,{...options,expectedVersion:review.version,fingerprint:review.result.fingerprint}).ok,false)
  assert.equal(call('workspace.inspect').version,before)
})

test('multi brush previews exact additions and removals, rejects unsafe pixels and commits in one Undo',t=>{
  const {e,call,args}=fixture(t)
  const opts={...args,additionalAnchors:[[18,3]]}
  const {assetId}=args
  const previous=call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:1,height:1})
  const selection=selectionBytes(call,assetId)
  const art=call('render.preview',{assetId}).result.data
  const brushCorrections=[{mode:'add',points:[[8,3],[13,3]]},{mode:'subtract',points:[[3,3],[3,4]]}]
  const r=call(reviewTool,{...opts,brushCorrections})
  assert.deepEqual(r.result.refinement,{operations:2,addedPixels:4,removedPixels:2,blockedPixels:2})
  assert.equal(r.result.candidate.pixels,51)
  assert.equal(r.version,previous.version)
  assert.equal(selectionBytes(call,assetId),selection)
  const pin={fingerprint:r.result.fingerprint,expectedVersion:r.version}
  assert.equal(e.call(selectTool,{...opts,...pin}).error.code,'CONFLICT')
  call(selectTool,{...opts,brushCorrections,...pin})
  assert.equal(selectionBytes(call,assetId),r.result.mask)
  assert.equal(call('render.preview',{assetId}).result.data,art)
  call('history.undo')
  assert.equal(selectionBytes(call,assetId),selection)
  for(const anchors of [undefined,[]])
    assert.equal(call(reviewTool,{...args,additionalAnchors:anchors,brushCorrections}).result.reason,'incompatible-refinement')
  assert.equal(call(reviewTool,{...opts,brushCorrections:[{mode:'add',points:[[24,0]]}]}).result.reason,'invalid-correction')
  assert.equal(e.call(reviewTool,{...opts,brushCorrections:Array(9).fill(brushCorrections[0])}).ok,false)
  assert.equal(call(reviewTool,{...opts,exclude:[8,3],brushCorrections}).result.refinement.addedPixels,0)
})

test('explicit exact swatches refine only the saved canvas limit and cannot override protection or an inside rejected seed',t=>{
  const {e,call,args}=fixture(t)
  const {assetId}=args
  const select=(x,y,width,height,combine)=>call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height,combine})
  select(8,3,1,1,'replace')
  call('protected_regions.save',{assetId,name:'Keep exact swatch'})
  select(2,2,8,5,'replace')
  const bound=select(17,2,4,5,'add')
  const old=selectionBytes(call,assetId)
  const art=call('render.preview',{assetId}).result.data
  const opts={...args,additionalAnchors:[[18,3]],addColors:[cool],withinSelection:true,exclude:[10,3]}
  const p=call(reviewTool,opts)
  assert.equal(p.version,bound.version)
  assert.deepEqual(p.result.refinement,{operations:1,addedPixels:9,removedPixels:0,blockedPixels:1})
  const mask=asImage(p.result.mask)
  assert.equal(get(mask,8,3)[3],0)
  assert.equal(get(mask,9,3)[3],255)
  assert.equal(get(mask,10,3)[3],0)
  assert.equal(selectionBytes(call,assetId),old)
  assert.deepEqual(call(reviewTool,{...opts,exclude:[9,3]}).result.refinement,
    {operations:1,addedPixels:0,removedPixels:0,blockedPixels:10})
  assert.equal(call(reviewTool,{...opts,withinSelection:false}).result.reason,'incompatible-refinement')
  const pin={expectedVersion:p.version,fingerprint:p.result.fingerprint}
  assert.equal(e.call(selectTool,{...opts,...pin,addColors:[cool,ink[0]]}).error.code,'CONFLICT')
  call(selectTool,{...opts,...pin})
  assert.equal(selectionBytes(call,assetId),p.result.mask)
  assert.equal(call('render.preview',{assetId}).result.data,art)
  call('history.undo')
  assert.equal(selectionBytes(call,assetId),old)
})

test('exact same-ink swatches in isolated lasso pockets are not silently added',t=>{
  const {call,args}=fixture(t)
  const {assetId,layerId}=args
  call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,color:cool,points:[[12,12],[13,12]]})
  call('selection.create_mask',{assetId,mode:'rectangle',x:2,y:2,width:8,height:5})
  for(const [x,y,width,height] of [[17,2,4,5],[12,12,2,1]])call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height,combine:'add'})
  const r=call(reviewTool,{...args,additionalAnchors:[[18,3]],withinSelection:true,addColors:[cool]})
  assert.equal(r.result.status,'candidate')
  assert.equal(get(asImage(r.result.mask),12,12)[3],0)
  assert.equal(r.result.refinement.blockedPixels,2)
  assert.equal(r.result.refinement.addedPixels,10)
})
