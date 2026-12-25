import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
const tool='asset.create_from_description'
const call=(e,t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,r.error?.message);return r}
test('unsupported willow/castle/greenhouse routes reject before mutation; legacy keyword behavior stays opt-in',()=>{
 const e=new Engine(':memory:')
 try{
  const before=e.store.load('woodland'),dbCounts=()=>['projects','revisions','blobs'].map(k=>e.store.db.prepare('select count(*) n from '+k).get().n),counts=dbCounts()
  const cases=[
   ['willow tree','willow','oak'],['stone castle','castle','stone'],['greenhouse','greenhouse','cottage'],
   ['söyüd ağacı','willow','oak'],['daş qala','castle','stone'],['şüşə ev istixana','greenhouse','cottage'],
   ['unrecognized xyz','unknown-route','none'],
  ]
  for(const [prompt,expectedKind,actual] of cases){
   const r=e.call(tool,{prompt,expectedKind,width:32,height:32});assert.equal(r.error.code,'ROUTE_MISMATCH',prompt)
   assert.ok(r.error.message.includes('expected '+expectedKind+'; resolved '+actual),r.error.message)
   assert.deepEqual(e.store.load('woodland'),before);assert.deepEqual(dbCounts(),counts)
  }
  for(const expectedKind of ['Oak','','oak/tree','a'.repeat(65),null])assert.equal(e.call(tool,{prompt:'oak',expectedKind}).error.code,'VALIDATION')
  for(const prompt of ['willow tree','stone castle','greenhouse']){const old=call(e,tool,{prompt,width:32,height:32});assert.ok(old.result.assetId);assert.equal(old.result.route,undefined)}
 }finally{e.store.db.close()}
})
test('26 prior benchmark EN/AZ prompts with explicit subject assertions block all 13 wrong successful routes',()=>{
 const e=new Engine(':memory:')
 try{
  // Original router benchmark had one semantically matching rendered route
  // (English fence), thirteen wrong rendered routes and twelve unsupported.
  const targetPairs=[
   ['anvil','blacksmith anvil','dəmirçi zindanı'],['castle','stone castle','daş qəsr'],
   ['greenhouse','glass greenhouse','şüşəli istixana'],['willow','weeping willow tree','söyüd ağacı'],
   ['birch','silver birch tree','ağcaqayın'],['dead-tree','dead crooked tree','qurumuş əyri ağac'],
   ['lily','water lily and lily pad','su zanbağı'],['chicken','four direction chicken','dörd istiqamətli toyuq'],
   ['gazelle','gazelle animal','ceyran'],['swamp','swamp wetland mud and shallow water','bataqlıq və dayaz su'],
   ['fence','wooden fence','taxta hasar'],['butterfly','butterfly','kəpənək'],['wave','shoreline breaking wave','sahilə vuran dalğa']
  ]
  let ok=0,blocked=0
  for(const [expectedKind,...prompts] of targetPairs)for(const prompt of prompts){
   const before=e.store.load('woodland'),r=e.call(tool,{prompt,expectedKind,width:64,height:64,style:'pixel',seed:752})
   if(prompt==='wooden fence'){assert.ok(r.ok);assert.equal(r.result.route.resolvedKind,'fence');ok++}
   else{assert.equal(r.error.code,'ROUTE_MISMATCH');assert.deepEqual(e.store.load('woodland'),before);blocked++}
  }
  assert.equal(ok,1);assert.equal(blocked,25)
 }finally{e.store.db.close()}
})
test('explicit valid route assertion is transparent to rendering/recipe; distinguishes oak/pine and grass illustration/material',()=>{
 const e=new Engine(':memory:')
 try{
  for(const [prompt,expectedKind] of [['oak tree','oak'],['pine tree','pine'],['tree','pine'],['grass','grass-material'],['meadow','grass'],['stone','stone']]){
   const args={prompt,width:32,height:32,seed:12,...(prompt==='tree'?{species:'pine'}:{})}
   const legacy=call(e,tool,args).result,guarded=call(e,tool,{...args,expectedKind}).result
   assert.deepEqual(guarded.route,{expectedKind,resolvedKind:expectedKind,method:'local-keyword',verified:'explicit-assertion-only'})
   assert.equal(legacy.route,undefined);assert.deepEqual(legacy.asset.generator,guarded.asset.generator)
   assert.ok(!Object.hasOwn(guarded.asset.generator??{},'expectedKind'))
   assert.equal(call(e,'render.preview',{assetId:legacy.assetId}).result.data,call(e,'render.preview',{assetId:guarded.assetId}).result.data)
  }
  assert.equal(e.call(tool,{prompt:'pine tree',expectedKind:'oak'}).error.code,'ROUTE_MISMATCH')
  assert.equal(e.call(tool,{prompt:'grass',expectedKind:'grass'}).error.code,'ROUTE_MISMATCH')
  const pack=call(e,'workflow.generate_asset_pack',{items:[{name:'Oak',prompt:'oak tree',expectedKind:'oak'},{name:'Pine',prompt:'pine tree',expectedKind:'pine'}]}).result
  assert.deepEqual(pack.assets.map(a=>a.route.resolvedKind),['oak','pine'])
  const before=e.store.load('woodland'),count=e.store.db.prepare('select count(*) n from blobs').get().n
  const invalid=e.call('workflow.generate_asset_pack',{items:[{name:'Good',prompt:'oak tree',expectedKind:'oak'},{name:'Wrong',prompt:'stone castle',expectedKind:'castle'}]})
  assert.equal(invalid.error.code,'ROUTE_MISMATCH');assert.deepEqual(e.store.load('woodland'),before);assert.equal(e.store.db.prepare('select count(*) n from blobs').get().n,count)
  const router=call(e,'generator.catalog').result.entries.find(x=>x.id==='prompt-router')
  assert.ok(router.parameters.expectedKind);assert.match(router.note,/unintended existing route/)
 }finally{e.store.db.close()}
})
test('SDK, CLI and compact lean MCP mismatch reject without writes; valid guarded route same evidence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-route-guard-')),database=join(dir,'project.sqlite'),e=new Engine(database),sdk=studio({database})
 const env={...process.env,SPRITEFORGE_DB:database},client=new Client({name:'route-guard-qa',version:'1'})
 try{
  const before=e.store.load('woodland'),args={prompt:'stone castle',expectedKind:'castle',width:32,height:32}
  const r=e.call(tool,args)
  await assert.rejects(()=>sdk.call(tool,args),err=>err.code==='ROUTE_MISMATCH'&&err.message===r.error.message)
  const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8'});assert.notEqual(cli.status,0)
  assert.match(cli.stdout+cli.stderr,/ROUTE_MISMATCH/)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const m=await client.callTool({name:'system.invoke',arguments:{tool,args}})
  assert.ok(m.isError);assert.deepEqual(m.structuredContent.error,JSON.parse(JSON.stringify(r.error)))
  assert.deepEqual(e.store.load('woodland'),before)
  const valid={prompt:'pine tree',expectedKind:'pine',width:32,height:32}
  const a=await sdk.call(tool,valid),b=await client.callTool({name:'system.invoke',arguments:{tool,args:valid}})
  assert.ok(!b.isError);assert.deepEqual(b.structuredContent.result.route,a.result.route)
  assert.equal(call(e,'render.preview',{assetId:a.result.assetId}).result.data,call(e,'render.preview',{assetId:b.structuredContent.result.assetId}).result.data)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
