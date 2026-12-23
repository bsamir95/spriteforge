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
import {decode,get,color} from '../core/raster.js'

const rect=(x,y,w,h)=>({start:[x,y],segments:[[x+w,y],[x+w,y+h],[x,y+h]].map(to=>({kind:'line',to})),closed:true})
const original={contours:[rect(4,4,20,26),rect(9,9,8,10)],fill:'#98755a'}
const revised={contours:[rect(7,5,18,26),rect(11,12,7,8)],fill:'#817a52'}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const create=()=>call('asset.create',{name:'Native shape test',width:64,height:64}).result.asset
 const ver=()=>call('workspace.inspect').version
 const render=assetId=>call('render.preview',{assetId}).result.data
 const preview=o=>call('native_contour.preview',{...o,expectedVersion:ver()})
 const apply=(o,p)=>call('native_contour.apply',{...o,expectedVersion:p.version,fingerprint:p.result.fingerprint})
 return {e,call,create,render,preview,apply,ver}
}
test('Editable contour replacement preserves independent layers, exact native pixels, portable project and ZIP',t=>{
 const {e,call,create,preview,apply,render,ver}=fixture(t),a=create(),assetId=a.id,base=a.layers[0].id
 call('draw.stroke',{assetId,layerId:base,kind:'rectangle',filled:true,color:'#aa7755',points:[[1,1],[35,35]]})
 const before=render(assetId),o={assetId,...original},p=preview(o)
 assert.equal(render(assetId),before)
 const v=ver(),r=apply(o,p).result
 assert.equal(ver(),v+1)
 assert.equal(r.asset.layers.length,2)
 assert.equal(r.asset.layers[1].hasNativeContour,true)
 assert.equal(r.asset.layers[1].nativeContour,undefined)
 assert.equal(render(assetId),p.result.data)
 const layerId=r.layerId,inspect=()=>call('native_contour.inspect',{assetId,layerId}).result
 assert.deepEqual(inspect().recipe,original);assert.equal(inspect().editable,true)
 const q={assetId,layerId,...revised},p2=preview(q),r2=apply(q,p2)
 assert.equal(r2.result.layerId,layerId)
 assert.equal(r2.result.asset.layers.length,2)
 const im=decode(Buffer.from(render(assetId),'base64'))
 assert.deepEqual(get(im,4,4),color('#aa7755'))
 assert.deepEqual(get(im,8,8),color('#817a52'))
 call('history.undo');assert.equal(render(assetId),p.result.data);assert.deepEqual(inspect().recipe,original)
 call('history.redo');assert.equal(render(assetId),p2.result.data)
 const archive=call('editable_asset.export',{assetId}).result.data
 const av=call('editable_asset.preview',{data:archive})
 const restored=call('editable_asset.restore',{data:archive,fingerprint:av.result.fingerprint,expectedVersion:ver()}).result.assetId
 assert.equal(render(restored),p2.result.data)
 assert.deepEqual(call('native_contour.inspect',{assetId:restored,layerId}).result.recipe,revised)
 const project=call('project.export_file').result.data,imported=call('project.import_file',{data:project}).result.id
 assert.deepEqual(call('native_contour.inspect',{projectId:imported,assetId,layerId}).result.recipe,revised)
 const old=render(assetId)
 call('draw.stroke',{assetId,layerId,kind:'pencil',color:'#123456',points:[[2,2]]})
 assert.equal(inspect().editable,false)
 assert.match(e.call('native_contour.preview',{...q,expectedVersion:ver()}).error.message,/manual edits/)
 const staleArchive=call('editable_asset.export',{assetId}).result.data
 const sv=call('editable_asset.preview',{data:staleArchive})
 const sr=call('editable_asset.restore',{data:staleArchive,fingerprint:sv.result.fingerprint,expectedVersion:ver()}).result.assetId
 assert.equal(call('native_contour.inspect',{assetId:sr,layerId}).result.editable,false)
 assert.notEqual(render(assetId),old)
})
test('Review version, protected old erasure, selection coverage, no-op, stale geometry and palette lock',t=>{
 const {e,call,create,preview,apply,render,ver}=fixture(t),assetId=create().id
 call('style.update',{patch:{palette:['#98755a','#817a52'],locked:true}})
 const o={assetId,...original,fill:'#98765b'},p=preview(o)
 const raw=decode(Buffer.from(p.result.layerData,'base64'));assert.deepEqual(get(raw,5,5),color('#98755a'))
 const layerId=apply(o,p).result.layerId,q={assetId,layerId,...revised}
 const before=render(assetId),v=ver()
 assert.equal(e.call('native_contour.preview',{...o,layerId,expectedVersion:v}).ok,false)
 call('selection.create_mask',{assetId,mode:'rectangle',x:4,y:4,width:1,height:1})
 call('protected_regions.save',{assetId,name:'Old pixel'})
 call('selection.create_mask',{assetId,mode:'clear'})
 const r=e.call('native_contour.preview',{...q,expectedVersion:ver()})
 assert.match(r.error.message,/protected pixel/)
 assert.equal(render(assetId),before)
 call('protected_regions.remove',{assetId,regionId:call('protected_regions.list',{assetId}).result.regions[0].id})
 call('selection.create_mask',{assetId,mode:'rectangle',x:7,y:5,width:18,height:26})
 assert.match(e.call('native_contour.preview',{...q,expectedVersion:ver()}).error.message,/complete selection/)
 call('selection.create_mask',{assetId,mode:'clear'})
 const next=preview(q)
 call('layer.update',{assetId,layerId,patch:{x:1}})
 assert.equal(e.call('native_contour.apply',{...q,expectedVersion:next.version,fingerprint:next.result.fingerprint}).ok,false)
 assert.match(e.call('native_contour.inspect',{assetId,layerId}).result.reason,/aligned/)
 call('layer.update',{assetId,layerId,patch:{x:0}})
 call('transform.resize',{assetId,width:32,height:32})
 assert.equal(call('native_contour.inspect',{assetId,layerId}).result.editable,false)
})
test('SDK, CLI and compact lean MCP native contour preview/apply use exact same native PNG',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-native-contour-')),database=join(dir,'test.sqlite')
 const {create,ver,render}=fixture(t,database),assets=[create(),create(),create()]
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'native-contour-qa',version:'1'})
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const outputs=[]
  const invoke=async(tool,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})}
  const cli=(tool,args)=>{const x=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(x.status,0,x.stderr||x.stdout);return JSON.parse(x.stdout)}
  for(let i=0;i<3;i++){
   const q={assetId:assets[i].id,...original,expectedVersion:ver()}
   let p
   if(i===0)p=(await sdk.call('native_contour.preview',q)).result
   if(i===1)p=cli('native_contour.preview',q).result
   if(i===2){const r=await invoke('native_contour.preview',q);assert.ok(!r.isError,JSON.stringify(r.structuredContent));p={...r.structuredContent.result,data:r.content.find(c=>c.type==='image').data}}
   outputs.push(p.data)
   const app={...q,fingerprint:p.fingerprint}
   const applied=i===0?await sdk.call('native_contour.apply',app):i===1?cli('native_contour.apply',app):(await invoke('native_contour.apply',app)).structuredContent
   assert.ok(applied.ok,JSON.stringify(applied.error));assert.equal(render(q.assetId),p.data)
  }
  assert.ok(outputs.every(p=>p===outputs[0]))
 }finally{await client.close();sdk.close()}
})
