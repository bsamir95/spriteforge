import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine,tools,list} from '../core/index.js'
import {metadataLimits as L,validateImportedProjectMetadata,projectMetadataUsage,serializeProjectMetadata} from '../core/metadata-budget.js'
import {registerProvider} from '../core/providers.js'
import {bitmap,png} from '../core/raster.js'
const unpack=r=>JSON.parse(Buffer.from(r.data,'base64').toString())
const pack=p=>Buffer.from(JSON.stringify(p)).toString('base64')
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const ok=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,name+': '+r.error?.message);return r.result}
 const projectId=ok('project.create',{name:'Metadata QA'}).id
 const c=(name,args={})=>ok(name,{projectId,...args})
 const id=c('asset.create',{name:'Sample',width:2,height:2}).assetId
 const db=e.store.db
 const state=()=>({revision:e.store.load(projectId),counts:Object.fromEntries(['blobs','projects','revisions','audit'].map(table=>[table,db.prepare('SELECT count(*) AS n FROM '+table).get().n]))})
 const reject=(name,args={})=>{const before=state(),r=e.call(name,{projectId,...args});assert.equal(r.ok,false,r.error?.message);assert.deepEqual(state(),before);return r.error}
 return {e,ok,c,id,projectId,state,reject}
}
test('UTF-8 limits are enforced atomically at real asset and style write surfaces',t=>{
 const {e,c,id,projectId,reject}=fixture(t)
 const description='é'.repeat(L.description/2),license='é'.repeat(L.license/2),notes='é'.repeat(L.notes/2),secondary='é'.repeat(L.secondary/2)
 c('asset.update',{assetId:id,patch:{description,license}});c('style.update',{patch:{notes,secondary}})
 assert.equal(e.store.load(projectId).p.assets[id].description,description)
 for(const [field,value] of Object.entries({description,license}))assert.match(reject('asset.update',{assetId:id,patch:{[field]:value+'x'}}).message,/UTF-8 bytes/)
 for(const [field,value] of Object.entries({notes,secondary}))assert.match(reject('style.update',{patch:{[field]:value+'x'}}).message,/UTF-8 bytes/)
 const img=png(bitmap(2,2)).toString('base64'),prov='é'.repeat(L.provenance/2)
 const imported=c('image.import',{name:'native',png:img,provenance:prov,license}).assetId
 assert.equal(e.store.load(projectId).p.assets[imported].provenance,prov)
 reject('image.import',{name:'native',png:img,provenance:prov+'x'})
 reject('image.import',{name:'native',png:img,license:license+'x'})
 const output=c('project.export_file'),dest=c('project.import_file',{data:output.data}).id
 assert.equal(e.store.load(dest).p.assets[imported].provenance,prov)
 assert.deepEqual(e.store.load(dest).p.style,e.store.load(projectId).p.style)
})
test('rules reject non-JSON structure, depth, entries, bytes and dangerous keys without dropping valid content',t=>{
 const {c,reject}=fixture(t),rules={nativeGrid:true,lighting:{direction:'upper-left',contrast:1.5},items:[null,'a',false]}
 assert.deepEqual(c('style.update',{patch:{rules}}).style.rules,rules)
 const cyclic={};cyclic.self=cyclic
 const depth={};let d=depth;for(let i=0;i<L.rulesDepth+2;i++)d=d.n={}
 const wide=Object.fromEntries(Array.from({length:L.rulesEntries+1},(_,i)=>['k'+i,i]))
 const tooMany=Object.fromEntries(Array.from({length:20},(_,i)=>['k'+i,Array.from({length:256},(_,j)=>j)]))
 const tooLarge={a:'é'.repeat(20000),b:'é'.repeat(20000)}
 for(const bad of [[],null,cyclic,depth,wide,tooMany,tooLarge,{x:Infinity},{x:undefined},{x:()=>1},{d:new Date()},{a:Array(2)},{['__proto__']:{polluted:true}},JSON.parse('{"deep":{"constructor":{"prototype":true}}}')])reject('style.update',{patch:{rules:bad}})
 reject('workflow.batch',{steps:[{tool:'style.update',args:{patch:{rules:cyclic}}}]})
 reject('workflow.preview',{steps:[{tool:'style.update',args:{patch:{rules:depth}}}]})
 assert.deepEqual(c('style.get').style.rules,rules)
 assert.equal({}.polluted,undefined)
 // Published MCP schema still describes an object, not an unsupported custom type.
 const schema=list().find(t=>t.name==='style.update').inputSchema.properties.patch.properties.rules
 assert.equal(schema.type,'object')
})
test('aggregate actual preflight rejects a growing project, including batch preview & commit, without revision or blob writes',t=>{
 const {e,c,projectId,reject}=fixture(t)
 const {p,row}=e.store.load(projectId)
 // Existing supported passthrough document data close to the exact limit.
 // A large but valid UTF8 metadata value in an extension proves the aggregate
 // applies to more than the five explicitly bounded text fields.
 const original=Buffer.byteLength(JSON.stringify(p)),remaining=L.projectBytes-original-64
 p.qaExtension='a'.repeat(remaining)
 e.store.save(p,row,'QA valid near-budget baseline')
 const steps=[{tool:'asset.create',args:{name:'Too big',width:8,height:8}}]
 assert.match(reject('workflow.preview',{steps}).message,/Project metadata exceeds/)
 assert.match(reject('workflow.batch',{steps}).message,/Project metadata exceeds/)
 assert.match(reject('asset.create',{name:'Too big',width:8,height:8}).message,/Project metadata exceeds/)
 // No change is forced on the existing project by failed write.
 assert.equal(e.store.load(projectId).p.qaExtension,p.qaExtension)
 const exported=c('project.export_file')
 assert.equal(unpack(exported).project.qaExtension,p.qaExtension)
})
test('legacy v1 long valid metadata remains intact, reports recovery warning and cannot grow beyond aggregate cap',t=>{
 const {e,c,id,projectId,reject}=fixture(t)
 const archive=unpack(c('project.export_file'))
 archive.project.assets[id].description='é'.repeat(L.description)
 archive.project.style.notes='x'.repeat(L.notes+1)
 const currentBytes=Buffer.byteLength(JSON.stringify(archive.project))
 archive.project.extension='z'.repeat(L.projectBytes-currentBytes+1000)
 assert.equal(archive.version,1)
 const result=c('project.import_file',{data:pack(archive)})
 assert.ok(result.metadataWarning.count>=3)
 const dest=result.id,before=e.store.load(dest).p
 assert.equal(before.assets[id].description,archive.project.assets[id].description)
 assert.equal(before.style.notes,archive.project.style.notes)
 assert.equal(before.extension,archive.project.extension)
 const exported=c('project.export_file',{projectId:dest})
 assert.equal(unpack(exported).project.extension,archive.project.extension)
 const oldRow=e.store.load(dest).row,failed=e.call('asset.create',{projectId:dest,name:'Should fail',width:2,height:2})
 assert.equal(failed.ok,false);assert.deepEqual(e.store.load(dest).row,oldRow)
 // Each correction reduces aggregate metadata without touching the other
 // unchanged legacy field. Once within budget ordinary editing resumes.
 assert.ok(e.call('asset.update',{projectId:dest,assetId:id,patch:{description:'Fixed'}}).ok)
 assert.equal(e.store.load(dest).p.style.notes,archive.project.style.notes)
 assert.ok(e.call('style.update',{projectId:dest,patch:{notes:'Fixed'}}).ok)
 assert.ok(e.call('asset.create',{projectId:dest,name:'Restored',width:2,height:2}).ok)
 // The same data is rejected by strict new archive policy.
 assert.throws(()=>validateImportedProjectMetadata(archive.project,{legacy:false}),/UTF-8 bytes|metadata exceeds/)
 // Malformed legacy types and reserved rule keys are not a recovery case.
 for(const modify of [p=>{p.assets[id].description={text:'bad'}},p=>{p.style.notes=123},p=>{p.style.rules=JSON.parse('{"__proto__":{"polluted":1}}')}]) {
  const broken=structuredClone(archive);modify(broken.project);reject('project.import_file',{data:pack(broken)})
 }
})
test('preflight known provider prompt metadata before a potentially paid invocation',async t=>{
 const {e,c,projectId}=fixture(t);let sent=0
 registerProvider({id:'metadata-fixture',name:'Metadata fixture',model:'test',enabled:true,modes:['generate'],async run(){sent++;return {bytes:png(bitmap(2,2))}}})
 const args={projectId,provider:'metadata-fixture',model:'test',confirm:true,prompt:'😀'.repeat(2000)}
 // 4,000 UTF16 code units / 8,000 bytes still fits description, so append
 // sufficient style constraints to exceed full provenance budget.
 c('style.update',{patch:{constraints:Array.from({length:100},(_,i)=>String(i).padStart(96,'x'))}})
 let r=await e.execute('image.generate',args);assert.equal(r.ok,false);assert.equal(sent,0);assert.match(r.error.message,/UTF-8 bytes|provenance/)
})
test('largest shipped legacy native character project imports with aggregate budget headroom',t=>{
 const {c,e}=fixture(t)
 const source=fs.readFileSync(new URL('../sample/character-final-visual-pro/worker-motion.spriteforge',import.meta.url))
 const raw=JSON.parse(source),bytes=Buffer.byteLength(JSON.stringify(raw.project));assert.ok(bytes<L.projectBytes)
 const result=c('project.import_file',{data:source.toString('base64')})
 assert.equal(result.metadataWarning,undefined);assert.equal(Object.keys(e.store.load(result.id).p.assets).length,Object.keys(raw.project.assets).length)
})

test('real SDK, REST and compact lean MCP reject the same oversized UTF-8 write without state change',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path')
 const {studio}=await import('../sdk.js'),{testServer}=await import('../scripts/test-server.js')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js'),{StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-metadata-surfaces-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database})
 let client,server
 try{
  const before=e.store.load('woodland'),args={assetId:'oak',patch:{description:'é'.repeat(L.description/2)+'x'}}
  await assert.rejects(sdk.call('asset.update',args),/UTF-8 bytes/)
  server=await testServer(database)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'asset.update',args})})
  assert.equal((await http.json()).ok,false)
  client=new Client({name:'metadata-budget-qa',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const r=await client.callTool({name:'system.invoke',arguments:{tool:'asset.update',args}})
  assert.equal(r.structuredContent.ok,false);assert.match(r.structuredContent.error.message,/UTF-8 bytes/)
  assert.deepEqual(e.store.load('woodland'),before)
 }finally{await client?.close();await server?.stop();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})

test('structured frame allowance excludes only exact native encodings, not unknown nested metadata',t=>{
 const {e,projectId,id}=fixture(t),{p,row}=e.store.load(projectId),a=p.assets[id],layer=a.layers[0].id
 a.skeleton={bones:[{id:'root',offset:[0,0]}],chains:[],bindings:[]}
 a.frames[0].bonePose={root:{x:0,y:0,degrees:0}}
 a.frames[0].layerOrder=[layer]
 const valid=projectMetadataUsage(p);assert.ok(valid.structuredBytes>0)
 // Unknown free-form text inside an otherwise valid numeric pose cannot be
 // hidden by using the structured allowance.
 a.frames[0].bonePose.root.pasted='x'.repeat(L.projectBytes)
 const invalid=projectMetadataUsage(p)
 assert.ok(invalid.metadataBytes>L.projectBytes)
 const old=e.store.load(projectId)
 assert.throws(()=>e.store.save(p,row,'invalid nested metadata'),/Project metadata exceeds/)
 assert.deepEqual(e.store.load(projectId),old)
 assert.throws(()=>validateImportedProjectMetadata(p,{legacy:false}),/Project metadata exceeds/)
 delete a.frames[0].bonePose.root.pasted
 a.frames[0].bonePose['unlinked-bone']={x:0,y:0,degrees:0}
 assert.ok(projectMetadataUsage(p).structuredBytes<valid.structuredBytes)
 delete a.frames[0].bonePose['unlinked-bone']
 assert.doesNotThrow(()=>e.store.save(p,row,'native frame structured values'))
})
test('separate serialized document limit still bounds a large genuine-shaped numeric rig matrix',()=>{
 const bones=Array.from({length:128},(_,i)=>({id:'bone-'+i,offset:[0,0]}))
 const bonePose=Object.fromEntries(bones.map(({id},i)=>[id,{x:i+.123456789,y:i+.987654321,degrees:i+.192837465}]))
 const frames=Array.from({length:240},()=>({duration:100,tag:'walk',bonePose,overrides:{}}))
 const p={style:{notes:'bounded'},assets:Object.fromEntries(Array.from({length:7},(_,i)=>['asset-'+i,{skeleton:{bones,chains:[],bindings:[]},frames}]))}
 const usage=projectMetadataUsage(p)
 assert.ok(usage.metadataBytes<L.projectBytes,JSON.stringify(usage))
 assert.ok(usage.documentBytes>L.documentBytes&&usage.documentBytes<=18000000,JSON.stringify(usage))
 assert.throws(()=>serializeProjectMetadata(p),/Project document exceeds/)
 assert.throws(()=>validateImportedProjectMetadata(p,{legacy:false}),/Project document exceeds/)
 const warning=validateImportedProjectMetadata(p,{legacy:true})
 assert.ok(warning.count>=1);assert.equal(warning.documentBytes,usage.documentBytes)
})
