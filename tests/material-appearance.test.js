import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {groupMaterialPixels} from '../core/material-local-groups.js'
import {bitmap,color,png,set} from '../core/raster.js'
import {materialAppearanceFeatures,matchMaterialAppearance,sampleCandidates,materialAppearanceEvidence,materialAppearancePrototypes} from '../core/material-samples.js'

const colors={
 wood:['#68442e','#795134','#975f3b','#b48552'],
 glass:['#264f6c','#365f80','#4887a1','#8cc4c5'],
 metal:['#404151','#696d79','#8c8f99','#c4c5ca'],
 other:['#cd3c60','#dd5271','#f17992','#fb9faf']
}
function painted(material,seed,width=12,height=12,offset=3){
 const art=bitmap(24,24),palette=colors[material]
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=material==='wood'?(x+Math.floor(y/5)+seed)%9<2?2:(y+seed)%5===0?0:1:
    material==='glass'?(x+y+seed)%13===0?3:x<2?2:y<2?0:1:
    material==='metal'?(x+y+seed)%8<2?3:(x+y+seed)%8<4?0:2:(x+y+seed)%8<2?3:1
  set(art,x+offset,y+offset,color(palette[k]))
 }
 return art
}
function setup(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const imp=(name,image)=>call('image.import',{name,png:png(image).toString('base64')}).result.asset
 const args=a=>({assetId:a.id,layerId:a.layers[0].id})
 const select=a=>call('selection.create_mask',{assetId:a.id,mode:'alpha'}).version
 const teach=(a,material,descriptor='appearance-v2')=>call('material_samples.add',{...args(a),material,descriptor,expectedVersion:select(a),confirmed:true})
 const classify=(a,descriptor='appearance-v2')=>call('material_samples.classify',{...args(a),descriptor})
 return {e,call,imp,args,select,teach,classify}
}
test('appearance descriptor is versioned, deterministic, translation-independent and texture-sensitive',()=>{
 const a=painted('wood',1,10,10,2),b=painted('wood',1,10,10,5)
 const indices=(art)=>Array.from({length:art.w*art.h},(_,i)=>i).filter(i=>art.data[4*i+3]===255)
 const aa=materialAppearanceFeatures(a,indices(a),{x:2,y:2,w:10,h:10})
 const bb=materialAppearanceFeatures(b,indices(b),{x:5,y:5,w:10,h:10})
 assert.equal(aa.vector.length,39);assert.deepEqual(aa,bb)
 const c=painted('wood',4,10,10,2)
 assert.notDeepEqual(aa,materialAppearanceFeatures(c,indices(c),{x:2,y:2,w:10,h:10}))
})
test('strict reviewed v2 records, legacy evidence separated, project restore and independent origin requirements',t=>{
 const {e,call,imp,args,select,teach,classify}=setup(t)
 const trained=[]
 for(const m of ['wood','glass','metal'])for(let i=1;i<=2;i++){
  const a=imp(m+' origin '+i,painted(m,i,11+i,10+i))
  const result=teach(a,m).result.example
  assert.equal(result.appearanceVersion,2);assert.equal(result.reviewedSource,'user-confirmed');assert.ok(!result.appearance)
  trained.push(a)
 }
 const old=imp('legacy only',painted('wood',6,14,12));teach(old,'wood','legacy')
 const q=imp('held-out unrelated wood palette sample',painted('wood',7,14,13));select(q)
 const before=call('workspace.inspect').version,original=call('render.preview',{assetId:q.id}).result.data
 const result=classify(q).result
 assert.equal(result.material,'wood');assert.equal(result.evidence,'confirmed-appearance-examples')
 assert.equal(result.samples.length,2);assert.equal(result.eligibleAppearanceExamples,6);assert.equal(result.legacyOnlyExamples,1)
 assert.ok(result.samples.every(s=>trained.slice(0,2).some(a=>a.id===s.assetId)))
 assert.equal(call('workspace.inspect').version,before)
 assert.equal(call('render.preview',{assetId:q.id}).result.data,original)
 const copy=call('asset.duplicate',{assetId:trained[0].id}).result.asset
 assert.equal(call('material_samples.list',{assetId:copy.id}).result.examples.length,0)
 select(copy);assert.equal(classify(copy).result.material,'unknown') // one independent wood example
 const listed=call('material_samples.list',{assetId:trained[0].id}).result
 assert.equal(listed.appearanceExamples,6);assert.equal(listed.legacyOnlyExamples,1)
 const file=call('project.export_file').result.data,projectId=call('project.import_file',{data:file}).result.id
 const restored=call('material_samples.list',{projectId,assetId:trained[0].id}).result
 assert.deepEqual(restored,listed)
})
test('same cropped pixels from distinct imports cannot masquerade as independent evidence; old records cannot satisfy v2',t=>{
 const {e,call,imp,args,select,teach,classify}=setup(t)
 // Two duplicate crops at different offsets have different layer IDs and
 // file hashes, but identical appearance content and do not count twice.
 const w1=imp('wood one',painted('wood',1,10,10,2)),w2=imp('wood moved copy',painted('wood',1,10,10,5))
 teach(w1,'wood');teach(w2,'wood')
 for(let seed=1;seed<=2;seed++)teach(imp('glass '+seed,painted('glass',seed,11+seed,9+seed)),'glass')
 teach(imp('wood legacy',painted('wood',7,13,12)),'wood','legacy')
 const q=imp('query',painted('wood',5,11,12));select(q)
 assert.equal(classify(q).result.material,'unknown')
 const rows=sampleCandidates(e.store.load('woodland').p,q,q.layers[0])
 assert.equal(materialAppearanceEvidence(rows).eligibleAppearanceExamples,4)
})
test('confusable explicit rival, unknown appearance and confirmed other counterexample abstain',t=>{
 const {call,imp,select,teach,classify}=setup(t)
 for(const m of ['wood','glass'])for(let seed=1;seed<=2;seed++)teach(imp(m+' origin '+seed,painted(m,seed,10+seed,11+seed)),m)
 const q=imp('novel brown',painted('wood',6,14,13));select(q);assert.equal(classify(q).result.material,'wood')
 const unrelated=imp('novel magenta',painted('other',3,11,12));select(unrelated);assert.equal(classify(unrelated).result.material,'unknown')
 const counter=imp('reviewed not wood',painted('wood',4,14,12));teach(counter,'other')
 assert.equal(classify(q).result.material,'unknown')
 // A rival one-example class is sufficient to veto; not enough to win.
 call('material_samples.remove',{assetId:counter.id,exampleId:call('material_samples.list',{assetId:counter.id}).result.examples[0].id})
 teach(imp('painted metal lookalike',painted('wood',5,13,12)),'metal')
 assert.equal(classify(q).result.material,'unknown')
})
test('v2 rejects guarded, translucent and overlapping samples without writes, supports additional reviewed labels only explicitly',t=>{
 const {e,call,imp,args,select,teach}=setup(t),a=imp('Unsafe sample',painted('wood',2))
 const p={...args(a),material:'wood',descriptor:'appearance-v2',confirmed:true}
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:2,y:2,width:1,height:1})
 call('protected_regions.save',{assetId:a.id,name:'Blank guard'})
 let version=call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:2,y:2,width:15,height:15}).version
 assert.match(e.call('material_samples.add',{...p,expectedVersion:version}).error.message,/protection/)
 assert.equal(call('workspace.inspect').version,version)
 call('protected_regions.remove',{assetId:a.id,regionId:call('protected_regions.list',{assetId:a.id}).result.regions[0].id})
 const upper=call('layer.create',{assetId:a.id,name:'Sibling'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:upper,kind:'rectangle',filled:true,color:'#302932',points:[[8,8],[9,9]]})
 version=select(a)
 assert.match(e.call('material_samples.add',{...p,expectedVersion:version}).error.message,/overlapping/)
 assert.equal(call('workspace.inspect').version,version)
 const b=imp('Stone reviewed',painted('metal',2))
 version=select(b)
 assert.equal(e.call('material_samples.add',{...args(b),material:'stone',confirmed:true,expectedVersion:version}).ok,false)
 const result=teach(b,'stone').result.example;assert.equal(result.material,'stone')
 assert.equal(call('material_samples.list',{assetId:b.id}).result.appearanceExamples,1)
})
test('SDK and compact lean MCP classification/list match local review with no feature vectors or writes',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'spriteforge-appearance-')),database=join(temp,'fixture.sqlite')
 const {call,imp,args,select,teach,classify}=setup(t,database)
 t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 for(const m of ['wood','glass'])for(let seed=1;seed<=2;seed++)teach(imp(m+' source '+seed,painted(m,seed,10+seed,10+seed)),m)
 const q=imp('query',painted('glass',5,14,12));select(q)
 const opts={...args(q),descriptor:'appearance-v2'},expected=classify(q)
 const client=new Client({name:'material-appearance-parity',version:'1'}),sdk=studio({database})
 try{
  assert.deepEqual((await sdk.call('material_samples.classify',opts)).result,expected.result)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const p=await client.callTool({name:'system.invoke',arguments:{tool:'material_samples.classify',args:opts}})
  assert.equal(p.isError??false,false,JSON.stringify(p.structuredContent?.error))
  assert.deepEqual(p.structuredContent.result,expected.result)
  assert.equal(call('workspace.inspect').version,expected.version)
  const list=await client.callTool({name:'system.invoke',arguments:{tool:'material_samples.list',args:{assetId:q.id}}})
  assert.equal(list.structuredContent.result.appearanceExamples,4)
  assert.ok(!JSON.stringify(list.structuredContent).includes('contentHash'))
 }finally{await client.close();sdk.close()}
})
test('local prototypes reuse real inference groups, never leave reviewed selection, and old v2 recordings explicitly lack them',t=>{
 const {e,call,imp,teach,select,classify}=setup(t)
 const art=painted('wood',1,12,12),idx=Array.from({length:24*24},(_,i)=>i).filter(i=>art.data[i*4+3]===255&&i%24<9)
 const safe=new Uint8Array(24*24);for(const i of idx)safe[i]=1
 const groups=groupMaterialPixels(art,safe).groups.filter(g=>g.queue.length>=8).sort((a,b)=>b.queue.length-a.queue.length||a.start-b.start).slice(0,8)
 const actual=materialAppearancePrototypes(art,idx,art,'adjacency')
 assert.deepEqual(actual,groups.map(g=>materialAppearanceFeatures(art,g.queue,g.bounds,art)))
 assert.ok(groups.every(g=>g.queue.every(i=>safe[i])))
 const a=imp('reviewed source',art),record=teach(a,'wood').result.example
 assert.ok(record.adjacencyPrototypeCount>=1);assert.ok(record.localPrototypeCount>=1)
 const q=imp('query',painted('wood',3,13,12));select(q)
 const rows=sampleCandidates(e.store.load('woodland').p,q,q.layers[0])
 const old=rows.map(({appearancePrototypes,appearanceAdjacencyPrototypes,...r})=>r)
 assert.equal(materialAppearanceEvidence(old).eligibleLocalExamples,0);assert.equal(materialAppearanceEvidence(old).v2WithoutLocalExamples,1)
 assert.equal(matchMaterialAppearance(materialAppearanceFeatures(art,idx,{x:3,y:3,w:6,h:12}),old,{local:true,grouping:'adjacency'}),null)
 assert.equal(classify(q,'appearance-v2-local').result.eligibleLocalExamples,1)
 assert.equal(classify(q,'appearance-v2-adjacency').result.eligibleAdjacencyExamples,1)
})
