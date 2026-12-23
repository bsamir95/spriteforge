import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import '../core/pixel-diagnostic-tools.js'
import {bitmap,png,set,decode} from '../core/raster.js'
import {digest} from '../core/store.js'
import {studio} from '../sdk.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
test('diagnostic public review creates one editable copy and raw RGBA outside selection is exact',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
 const b=bitmap(16,16)
 for(let i=2;i<10;i++)set(b,i,i,[10,20,30,255])
 set(b,12,12,[30,40,50,64]);set(b,13,13,[44,55,66,120]);set(b,0,0,[240,100,30,0])
 const data=png(b).toString('base64'),old=e.store.load('woodland').p
 const d=call('pixel_refinement.diagnostic_inspect',{data,protectedIndices:[221]})
 assert.equal(d.result.counts.partialAlpha.total,2)
 assert.deepEqual(d.result.candidateIndices.partialAlpha,[204])
 assert.equal(d.result.counts.partialAlpha.editable,1)
 assert.equal(call('workspace.inspect').version,d.version)
 assert.deepEqual(e.store.load('woodland').p,old)
 const args={data,protectedIndices:[221],action:'make-opaque',indices:[204],expectedVersion:d.version}
 assert.equal(e.call('pixel_refinement.diagnostic_preview',{...args,indices:[221]}).ok,false)
 const preview=call('pixel_refinement.diagnostic_preview',args)
 const expected=Buffer.from(b.data);expected[204*4+3]=255
 assert.deepEqual(decode(Buffer.from(preview.result.data,'base64')).data,expected)
 assert.equal(preview.result.outputSha256,digest(expected))
 assert.equal(preview.result.hiddenRgbPixels,1)
 assert.equal(e.call('pixel_refinement.diagnostic_create_copy',{...args,fingerprint:'0'.repeat(64)}).ok,false)
 assert.equal(e.call('pixel_refinement.diagnostic_create_copy',{...args,protectedIndices:[],fingerprint:preview.result.fingerprint}).ok,false)
 assert.deepEqual(e.store.load('woodland').p,old)
 const saved=call('pixel_refinement.diagnostic_create_copy',{...args,fingerprint:preview.result.fingerprint})
 assert.equal(saved.version,d.version+1)
 const a=e.store.load('woodland').p.assets[saved.result.assetId]
 assert.deepEqual(e.store.pixels(a,a.layers[0].pixels).data,expected)
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,old)
 call('history.redo')
 const project=call('project.export_file').result.data,opened=call('project.import_file',{data:project}).result.id
 const restored=e.store.load(opened).p.assets[saved.result.assetId]
 assert.deepEqual(e.store.pixels(restored,restored.layers[0].pixels).data,expected)
})

test('candidate list limits retain all counts',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const b=bitmap(24,24)
 for(let y=0;y<24;y++)for(let x=0;x<24;x++)set(b,x,y,[65,95,120,80])
 const data=png(b).toString('base64')
 for(const [limit,len] of [[undefined,256],[0,0],[4096,576]]){
   const args={data,...(limit===undefined?{}:{candidateLimit:limit})}
   const r=e.call('pixel_refinement.diagnostic_inspect',args);assert.ok(r.ok,r.error?.message)
   assert.equal(r.result.counts.partialAlpha.total,576)
   assert.equal(r.result.counts.partialAlpha.editable,576)
   assert.equal(r.result.candidateIndices.partialAlpha.length,len)
   assert.equal(r.result.candidateIndicesTruncated.partialAlpha,len<576)
 }
})

test('actual SDK CLI compact lean MCP diagnostic/preview/copy have identical PNG and no duplicate base64',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-diag-api-')),database=join(dir,'test.sqlite')
 const sdk=studio({database}),client=new Client({name:'diagnostic-refinement-qa',version:'1'})
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const b=bitmap(16,16)
 for(let i=2;i<10;i++)set(b,i,i,[10,20,30,255])
 set(b,12,12,[30,40,50,64]);set(b,13,13,[44,55,66,120])
 const data=png(b).toString('base64'),env={...process.env,SPRITEFORGE_DB:database}
 const inspect=[],preview=[]
 try{
   await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
   const cli=(name,args)=>{const r=spawnSync(process.execPath,['cli.js',name,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
   const invoke=async(name,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool:name,args:rest,expectedVersion}})}
   const mcpr=async(name,args,hasImage)=>{
     const r=await invoke(name,args);assert.ok(!r.isError,JSON.stringify(r.structuredContent))
     const images=r.content.filter(c=>c.type==='image');assert.equal(images.length,hasImage?1:0)
     if(hasImage){
       assert.ok(!JSON.stringify(r.structuredContent).includes(images[0].data),'PNG must not be duplicated in structured JSON')
       return {...r.structuredContent,result:{...r.structuredContent.result,data:images[0].data}}
     }
     return r.structuredContent
   }
   for(let i=0;i<3;i++){
     const args={data,protectedIndices:[221],candidateLimit:16}
     const d= i===0?await sdk.call('pixel_refinement.diagnostic_inspect',args):i===1?cli('pixel_refinement.diagnostic_inspect',args):await mcpr('pixel_refinement.diagnostic_inspect',args,true)
     assert.ok(d.ok,JSON.stringify(d.error));inspect.push(d.result.data)
     assert.deepEqual(d.result.candidateIndices.partialAlpha,[204])
     const req={data,protectedIndices:[221],action:'make-opaque',indices:[204],expectedVersion:d.version}
     const p=i===0?await sdk.call('pixel_refinement.diagnostic_preview',req):i===1?cli('pixel_refinement.diagnostic_preview',req):await mcpr('pixel_refinement.diagnostic_preview',req,true)
     assert.ok(p.ok,JSON.stringify(p.error));preview.push(p.result.data)
     const save={...req,fingerprint:p.result.fingerprint,name:'Parity '+i}
     const done=i===0?await sdk.call('pixel_refinement.diagnostic_create_copy',save):i===1?cli('pixel_refinement.diagnostic_create_copy',save):await mcpr('pixel_refinement.diagnostic_create_copy',save,false)
     assert.ok(done.ok,JSON.stringify(done.error))
     assert.equal((await sdk.call('render.preview',{assetId:done.result.assetId})).result.data,p.result.data)
   }
   assert.ok(inspect.every(x=>x===inspect[0]));assert.ok(preview.every(x=>x===preview[0]))
 }finally{await client.close();sdk.close()}
})
