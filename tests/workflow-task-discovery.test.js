import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine,tools} from '../core/index.js'
import {responseProfileKey} from '../core/mcp-response.js'
const fixture=name=>JSON.parse(readFileSync(new URL('./fixtures/'+name,import.meta.url)))
const cases=[
 fixture('workflow-discovery-task-baseline-46fd707.json'),
 fixture('workflow-discovery-holdout-46fd707.json'),
]
const bytes=x=>Buffer.byteLength(JSON.stringify(x))
function search(e,args){
 const r=e.call('system.search',args);assert.ok(r.ok,r.error?.message);return r.result
}
test('bounded task discovery improves frozen supported EN/AZ task set and independent holdout without routing unsupported requests',()=>{
 const e=new Engine(':memory:')
 try{
  const before=e.store.load('woodland')
  for(const {base,rows} of cases){
   assert.equal(base,'46fd7073e42947f581e13d8acfb34f7f2f6e09ea')
   const m={supported:0,negative:0,baselineTop1:0,baselineTop3:0,baselineFalseMatches:0,top1:0,top3:0,falseMatches:0}
   for(const {query,expected,baseline} of rows){
    const result=search(e,{query,limit:120}),now=result.tools.map(t=>t.name)
    for(const name of now)assert.ok(tools.has(name),name)
    if(expected.length){
     m.supported++
     m.baselineTop1+=Number(expected.includes(baseline.top[0]))
     m.baselineTop3+=Number(baseline.top.slice(0,3).some(id=>expected.includes(id)))
     m.top1+=Number(expected.includes(now[0]))
     m.top3+=Number(now.slice(0,3).some(id=>expected.includes(id)))
    }else{
     m.negative++;m.baselineFalseMatches+=Number(baseline.total>0);m.falseMatches+=Number(result.total>0)
     assert.deepEqual(now,[],query)
    }
   }
   assert.ok(m.top3/m.supported>=.9,JSON.stringify(m));assert.ok(m.top1>m.baselineTop1);assert.equal(m.falseMatches,0)
   console.log(JSON.stringify(m))
  }
  // Guard old exact ID and explicit namespace/effect/offset filtering; no
  // hidden routing of arbitrary generator, watering actions, or 3D requests.
  const query='copy animation with artwork',all=search(e,{query,limit:120})
  assert.equal(all.tools[0].name,'timeline.preview_motion_pack')
  assert.equal(all.tools[0].effect,'read')
  assert.equal(search(e,{query:'timeline.apply_motion_pack'}).tools[0].name,'timeline.apply_motion_pack')
  assert.deepEqual(search(e,{query,namespace:'timeline',effect:'write'}).tools,all.tools.filter(t=>t.name.startsWith('timeline.')&&t.effect==='write'))
  assert.deepEqual(search(e,{query,limit:1,offset:2}).tools,all.tools.slice(2,3))
  assert.equal(search(e,{query,namespace:'unrelated'}).total,0)
  for(const q of ['animate gold','animate surface','animate watering can','transfer project backup','copy rig'])assert.ok(!search(e,{query:q}).tools.some(t=>t.name==='terrain.world.motion_preview'||t.name==='timeline.preview_motion_pack'),q)
  assert.deepEqual(e.store.load('woodland'),before)
 }finally{e.store.db.close()}
})
// Actual pre-change stdio evidence on 46fd707; each old text synopsis omitted
// the paginated names or argument keys despite unchanged structured data.
const wireBefore=[
 {name:'system.search',args:{namespace:'timeline'},wire:4645,text:157},
 {name:'system.search',args:{namespace:'terrain'},wire:4212,text:155},
 {name:'system.describe',args:{tool:'timeline.preview_motion_pack'},wire:4087,text:174},
 {name:'system.describe',args:{tool:'scene.stage.preview'},wire:6169,text:165},
 {name:'system.describe',args:{tool:'draw.native_path_preview'},wire:5001,text:170},
]
test('actual compact lean MCP search text preserves page IDs and effects; describe exposes argument names with bounded extra bytes and exact full structured result',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-task-discovery-')),db=join(dir,'qa.sqlite')
 const e=new Engine(db)
 const c=new Client({name:'task-discovery-wire',version:'1'})
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:db}}))
  const before=e.store.load('woodland'),startup=(await c.listTools()).tools
  assert.equal(startup.length,19)
  for(const {name,args,wire,text:oldText} of wireBefore){
   const r=await c.callTool({name,arguments:args}),j=JSON.parse(r.content[0].text),result=r.structuredContent.result
   assert.equal(r.structuredContent.ok,true)
   assert.deepEqual(result,e.call(name,args).result)
   assert.equal(r.content.length,1)
   if(name==='system.search'){
    assert.equal(j.result.total,result.total);assert.equal(j.result.next,result.next)
    assert.deepEqual(j.result.tools,result.tools.map(({name,effect})=>({name,effect})))
   }else{
    assert.equal(j.result.name,args.tool);assert.equal(j.result.effect,result.effect)
    assert.deepEqual(j.result.required,result.inputSchema.required??[])
    assert.deepEqual(j.result.optional,Object.keys(result.inputSchema.properties).filter(k=>!j.result.required.includes(k)))
    assert.match(j.result.detailHint,/responseProfile/)
   }
   assert.ok(Buffer.byteLength(r.content[0].text)<2048)
   // The fix adds only useful text synopsis fields, not another copy of the
   // full schema or descriptions; small increase bounded independently.
   assert.ok(bytes(r)<=wire+1600)
   console.log(JSON.stringify({name,args,oldText,newText:Buffer.byteLength(r.content[0].text),oldWire:wire,newWire:bytes(r)}))
  }
  const request={name:'system.describe',arguments:{tool:'timeline.preview_motion_pack'}}
  const full=await c.callTool({...request,_meta:{[responseProfileKey]:'full'}})
  assert.deepEqual(JSON.parse(full.content[0].text).result.inputSchema,full.structuredContent.result.inputSchema)
  assert.deepEqual(full.structuredContent.result.inputSchema.properties.artwork.required,['layerPairs'])
  // Real MCP query -> safe exact preview ID -> schema lookup. No write.
  const found=await c.callTool({name:'system.search',arguments:{query:'copy animation with artwork',limit:3}})
  const id=JSON.parse(found.content[0].text).result.tools[0].name
  assert.equal(id,'timeline.preview_motion_pack')
  const described=await c.callTool({name:'system.describe',arguments:{tool:id}})
  assert.ok(JSON.parse(described.content[0].text).result.required.includes('sourceAssetId'))
  const unknown=await c.callTool({name:'system.search',arguments:{query:'recover the invisible back of a sprite automatically'}})
  assert.equal(unknown.structuredContent.result.total,0)
  assert.deepEqual(e.store.load('woodland'),before)
 }finally{await c.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
