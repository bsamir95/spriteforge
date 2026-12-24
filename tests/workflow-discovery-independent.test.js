import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine,list,tools} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
const frozen=JSON.parse(readFileSync(new URL('./fixtures/workflow-tool-contracts-e9f24c2.json',import.meta.url)))
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const entry=x=>({name:x.name,input:hash(x.inputSchema),output:hash(x.outputSchema),effect:tools.get(x.name).effect,annotations:hash(x.annotations)})
const size=x=>Buffer.byteLength(JSON.stringify(x))
async function conn(flags,env){
 const c=new Client({name:'workflow-contract-qa',version:'1'})
 await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js',...flags],env}))
 return c
}
test('e9f24c2 baseline: every registered ID, schemas, annotations, effect and actual full/compact startup contracts retained',async()=>{
 assert.equal(frozen.base,'e9f24c2');assert.equal(frozen.full.length,369);assert.equal(frozen.compact.length,19)
 assert.deepEqual(list().map(entry),frozen.full)
 const env={...process.env,SPRITEFORGE_DB:':memory:'}
 for(const flags of [[],['--compact'],['--compact','--lean']]){
  const c=await conn(flags,env)
  try{
   const rows=(await c.listTools()).tools,expected=flags.length?frozen.compact.map(n=>frozen.full.find(r=>r.name===n)):frozen.full
   assert.deepEqual(rows.map(entry),expected)
   assert.ok(size(rows)<=(flags.length?frozen.compactBytes:frozen.fullBytes),'startup contract payload grew')
  }finally{await c.close()}
 }
})
test('legacy exact, filter, keyword, pagination and no-match responses stay unchanged',()=>{
 const e=new Engine(':memory:')
 try{
  for(const {args,result} of frozen.legacySearch){
   const out=e.call('system.search',args)
   assert.ok(out.ok,JSON.stringify(out.error))
   assert.deepEqual(out.result,result,JSON.stringify(args))
  }
  for(const x of ['reference_style.adapt_preview','render.preview']){
   const r=e.call('system.describe',{tool:x});assert.ok(r.ok);assert.equal(r.result.name,x)
   assert.equal(hash(r.result.inputSchema),frozen.full.find(t=>t.name===x).input)
  }
 }finally{e.store.db.close()}
})
const intents=[
 ['animation walk',['timeline.preview_clip_motion','character.preview_direction_set','quality.audit_animation']],
 ['repair shape',['reference_repair.preview','reference_repair.apply','component_reshape.preview']],
 ['material match',['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply']],
 ['tile seam',['autotile.validate_tileset','tileset.preview']],
 ['export Godot',['export.engine','scene.stage.export','tileset.export']],
 ['materialı uyğunlaşdır',['reference_style.adapt_preview','reference_style.fit','reference_style.adapt_apply']],
 ['formanı bərpa et',['reference_repair.preview','reference_repair.apply','component_reshape.preview']],
 ['yerimə animasiyası',['timeline.preview_clip_motion','character.preview_direction_set','quality.audit_animation']],
 ['material maskası yarat',['material_masks.preview','material_masks.save','material_regions.preview']],
 ['görünən səthi düzləşdir',['reference_rectify.preview','reference_rectify.apply']],

]
const search=(e,args)=>{const r=e.call('system.search',args);assert.ok(r.ok,JSON.stringify(r.error));return r.result}
test('curated workflow intent returns actual exact tools, filters and pages without unrelated fallback',()=>{
 const e=new Engine(':memory:')
 try{
  for(const [query,names] of intents){
   const r=search(e,{query,limit:3})
   assert.deepEqual(r.tools.map(x=>x.name),names,query)
   for(const tool of r.tools){
    const actual=tools.get(tool.name)
    assert.ok(actual);assert.equal(tool.effect,actual.effect);assert.equal(tool.description,actual.info.description)
   }
   for(const q of [query.toUpperCase(),query.replace(' ',' - ')]){
    assert.deepEqual(search(e,{query:q,limit:3}),r,query)
   }
   const all=search(e,{query,limit:120}),page=search(e,{query,limit:1,offset:1})
   assert.deepEqual(page.tools,all.tools.slice(1,2));assert.equal(page.total,all.total);assert.equal(page.next,all.total>2?2:null)
   const filter=all.tools[0],ns=filter.name.split('.')[0],effect=filter.effect
   const filtered=search(e,{query,namespace:ns,effect,limit:1})
   assert.deepEqual(filtered.tools,all.tools.filter(x=>x.name.startsWith(ns+'.')&&x.effect===effect).slice(0,1))
   assert.equal(filtered.total,all.tools.filter(x=>x.name.startsWith(ns+'.')&&x.effect===effect).length)
   assert.deepEqual(search(e,{query,namespace:'unsupported_namespace'}).tools,[])
  }
  for(const q of ['impossible_blargzz','infer hidden geometry','generate original music','network training','gizli səthləri avtomatik yarat','neyron modeli öyrət'])assert.deepEqual(search(e,{query:q}).tools,[],q)
 }finally{e.store.db.close()}
})
test('agent intent discovery parity: actual SDK, CLI, REST, compact lean MCP; read-only project state',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-discover-independent-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 let server,client
 try{
  const old=structuredClone(e.store.load('woodland').p),before=e.call('workspace.inspect').version
  server=await testServer(database);client=await conn(['--compact','--lean'],env)
  for(const args of [{query:'repair shape',limit:3},{query:'animation walk',limit:1,offset:1},{query:'material match',effect:'read',limit:3},{query:'network training'}]){
   const expected=search(e,args)
   assert.deepEqual((await sdk.call('system.search',args)).result,expected)
   const cli=spawnSync(process.execPath,['cli.js','system.search',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'system.search',args})})
   assert.equal(http.status,200);assert.deepEqual((await http.json()).result,expected)
   const m=await client.callTool({name:'system.search',arguments:args})
   assert.equal(m.structuredContent.ok,true,JSON.stringify(m.structuredContent.error));assert.deepEqual(m.structuredContent.result,expected)
  }
  assert.equal(e.call('workspace.inspect').version,before);assert.deepEqual(e.store.load('woodland').p,old)
 }finally{await client?.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
