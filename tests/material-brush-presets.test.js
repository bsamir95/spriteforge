import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { decode, get, color } from '../core/raster.js'
import { createHash } from 'node:crypto'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const prefix='material_brush_preset.',base='#927454',joint='#694936',light='#bf9b68',alt='#597b68',palette=[base,joint,light,alt],
 settings={baseColors:[base],spacing:6,rotation:90,variation:'mirror-xy',seed:7,margin:1}
const img=data=>decode(Buffer.from(data,'base64'))
const jsonData=o=>Buffer.from(JSON.stringify(o)).toString('base64')
async function fixture(t,database=':memory:'){
 const app=studio({database})
 t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 await call('style.update',{patch:{locked:true,palette}})
 const src=await call('asset.create',{name:'Native chips',width:8,height:6})
 const sourceAssetId=src.assetId,sourceLayerId=src.asset.layers[0].id
 await call('asset.update',{assetId:sourceAssetId,patch:{license:'CC0'}})
 for(const [x,y,c] of [[2,1,light],[4,1,joint],[3,2,light]])await call('draw.set_pixel',{assetId:sourceAssetId,layerId:sourceLayerId,x,y,color:c})
 const target=await call('asset.create',{name:'Stone panel',width:24,height:16})
 const assetId=target.assetId,layerId=target.asset.layers[0].id
 await call('draw.stroke',{assetId,kind:'rectangle',filled:true,points:[[1,1],[22,14]],color:base})
 await call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:1,width:22,height:14})
 const source={sourceAssetId,sourceLayerId,sourceRect:{x:2,y:1,width:3,height:2}}
 const spec={name:'Stone chips',...source,settings}
 const targetArgs={assetId,layerId,points:[[5,5],[18,10]]}
 const read=async(id=assetId,projectId)=>img((await call('render.preview',{assetId:id,...(projectId?{projectId}:{})})).data)
 const version=async()=>(await app.call('workspace.inspect')).version
 const save=async(args={})=>call(prefix+'save',{...spec,...args})
 return {app,call,source,spec,targetArgs,read,version,save}
}
test('named crop preset replays direct material brush exactly, one revision and portable project reopen',async t=>{
 const f=await fixture(t),{app,call,source,spec,targetArgs,read,version,save}=f
 const old=await read(),srcBefore=await read(source.sourceAssetId),baseVersion=await version()
 const saved=await app.call(prefix+'save',spec),row=saved.result.preset,presetId=row.id
 assert.equal(saved.version,baseVersion+1);assert.equal(row.status,'ready');assert.equal(row.paletteCompatible,true)
 assert.equal((await call(prefix+'list')).total,1);assert.deepEqual((await call(prefix+'get',{presetId})).preset,row)
 assert.equal(row.sourceFingerprint.length,64);assert.equal(row.data,undefined)
 const direct=await app.call('material_brush.preview',{...targetArgs,...source,...settings})
 const q=await app.call(prefix+'preview',{...targetArgs,presetId})
 const {presetId:_id,...withoutId}=q.result
 assert.deepEqual(withoutId,direct.result)
 assert.equal(q.version,saved.version)
 const committed=await app.call(prefix+'apply',{...targetArgs,presetId,fingerprint:q.result.fingerprint,expectedVersion:q.version})
 assert.equal(committed.version,saved.version+1)
 assert.deepEqual((await read()).data,img(q.result.after).data)
 assert.deepEqual((await read(source.sourceAssetId)).data,srcBefore.data)
 await call('history.undo');assert.deepEqual((await read()).data,old.data)
 const archive=await call('project.export_file'),reopen=await call('project.import_file',{data:archive.data,name:'Brush project copy'})
 const restored=await call(prefix+'get',{projectId:reopen.id,presetId})
 assert.deepEqual(restored.preset,row)
 const replay=await call(prefix+'preview',{projectId:reopen.id,presetId,...targetArgs})
 assert.deepEqual(replay.after,q.result.after)
 await call(prefix+'delete',{presetId});assert.equal((await call(prefix+'list')).total,0)
 assert.deepEqual((await read(source.sourceAssetId)).data,srcBefore.data)
 await call('history.undo');assert.deepEqual((await call(prefix+'get',{presetId})).preset,row)
})

test('crop pin ignores rename/outside edits; inside changes, missing/invalid source and explicit re-save',async t=>{
 const f=await fixture(t),{app,call,source,spec,targetArgs,save,version}=f
 const row=(await save()).preset,presetId=row.id,status=async()=>(await call(prefix+'get',{presetId})).preset.status
 await call('asset.update',{assetId:source.sourceAssetId,patch:{name:'Renamed texture'}})
 await call('draw.set_pixel',{assetId:source.sourceAssetId,layerId:source.sourceLayerId,x:0,y:0,color:alt})
 assert.equal(await status(),'ready')
 const q=await app.call(prefix+'preview',{presetId,...targetArgs})
 await call('draw.set_pixel',{assetId:source.sourceAssetId,layerId:source.sourceLayerId,x:2,y:1,color:alt})
 assert.equal(await status(),'stale')
 const v=await version()
 await assert.rejects(()=>app.call(prefix+'preview',{presetId,...targetArgs}),/stale/)
 await assert.rejects(()=>app.call(prefix+'export',{presetId}),/stale/)
 await assert.rejects(()=>app.call(prefix+'apply',{presetId,...targetArgs,fingerprint:q.result.fingerprint,expectedVersion:v}),/stale/)
 assert.equal(await version(),v)
 const refresh=(await save({presetId})).preset
 assert.equal(refresh.id,presetId);assert.notEqual(refresh.sourceFingerprint,row.sourceFingerprint)
 assert.equal(await status(),'ready')
 await call('history.undo');assert.equal(await status(),'stale')
 await call('history.undo');assert.equal(await status(),'ready')
 await call('draw.set_pixel',{assetId:source.sourceAssetId,layerId:source.sourceLayerId,x:2,y:2,color:'#92745480'})
 // Under legacy locked drawing ink source alpha is snapped; set partial
 // exact raw with canvas.write_region for a meaningful invalid crop.
 await call('canvas.write_region',{assetId:source.sourceAssetId,layerId:source.sourceLayerId,x:2,y:2,width:1,height:1,rgba:Buffer.from([...color(base).slice(0,3),128]).toString('base64')})
 assert.equal(await status(),'stale')
 await assert.rejects(()=>save({presetId}),/fully opaque or transparent/)
 await call('asset.delete',{assetId:source.sourceAssetId})
 assert.equal(await status(),'missing')
 await assert.rejects(()=>app.call(prefix+'export',{presetId}),/missing/)
 const project=await call('project.export_file'),reopened=await call('project.import_file',{data:project.data})
 assert.equal((await call(prefix+'get',{projectId:reopened.id,presetId})).preset.status,'missing')
})

test('portable brush imports cross-project without original source; exact native crop and recipe, palette rejection atomic',async t=>{
 const f=await fixture(t),{app,call,source,spec,targetArgs,read,save}=f
 const row=(await save()).preset,presetId=row.id,archive=await call(prefix+'export',{presetId})
 assert.equal(archive.mimeType,'application/json');assert.match(archive.fileName,/\.sfbrush\.json$/)
 const doc=JSON.parse(Buffer.from(archive.data,'base64'))
 assert.equal(doc.source.width,3);assert.equal(doc.source.height,2)
 assert.equal(doc.source.fingerprint,row.sourceFingerprint);assert.equal(doc.source.license,'CC0')
 assert.equal(doc.source.provenance,'')
 const legacy=await app.call(prefix+'preview',{presetId,...targetArgs})
 const {id:projectId}=await call('project.create',{name:'Portable blank'})
 const cross=(tool,args={})=>call(tool,{projectId,...args})
 await cross('style.update',{patch:{locked:true,palette:[base,alt]}})
 const v=async()=>(await app.call('workspace.inspect',{projectId})).version,invalidV=await v()
 await assert.rejects(()=>cross(prefix+'import',{data:archive.data}),/locked project palette/)
 assert.equal(await v(),invalidV)
 assert.equal((await cross(prefix+'list')).total,0)
 await cross('style.update',{patch:{locked:true,palette}})
 const start=await v()
 const imported=await cross(prefix+'import',{data:archive.data})
 assert.equal(await v(),start+1);assert.equal(imported.preset.status,'ready')
 assert.notEqual(imported.assetId,source.sourceAssetId);assert.equal(imported.preset.sourceFingerprint,row.sourceFingerprint)
 assert.deepEqual(imported.preset.sourceRect,{x:0,y:0,width:3,height:2})
 const native=await read(imported.assetId,projectId)
 assert.deepEqual(native.data,Buffer.from(doc.source.rgba,'base64'))
 const target=await cross('asset.create',{name:'Other project target',width:24,height:16})
 await cross('draw.stroke',{assetId:target.assetId,kind:'rectangle',filled:true,points:[[1,1],[22,14]],color:base})
 await cross('selection.create_mask',{assetId:target.assetId,mode:'rectangle',x:1,y:1,width:22,height:14})
 const args={presetId:imported.preset.id,assetId:target.assetId,layerId:target.asset.layers[0].id,points:targetArgs.points}
 const q=await app.call(prefix+'preview',{projectId,...args})
 assert.equal(q.result.after,legacy.result.after)
 assert.equal(q.result.changedMask,legacy.result.changedMask)
 await app.call(prefix+'apply',{projectId,...args,expectedVersion:q.version,fingerprint:q.result.fingerprint})
 assert.deepEqual((await read(target.assetId,projectId)).data,img(q.result.after).data)
 // One Undo removes imported source+record if immediately after import.
 const undoProject=(await call('project.create',{name:'Undo import'})).id
 await call('style.update',{projectId:undoProject,patch:{locked:true,palette}})
 const another=await call(prefix+'import',{projectId:undoProject,data:archive.data})
 await call('history.undo',{projectId:undoProject})
 assert.equal((await call(prefix+'list',{projectId:undoProject})).total,0)
 await assert.rejects(()=>read(another.assetId,undoProject),/Asset not found/)
 await call('history.redo',{projectId:undoProject})
 assert.deepEqual((await read(another.assetId,undoProject)).data,native.data)
})

test('strict identities, malformed portable data, project schema and stale review leave no writes',async t=>{
 const f=await fixture(t),{app,call,source,spec,targetArgs,save,version}=f
 const row=(await save()).preset,presetId=row.id,v=await version()
 await assert.rejects(()=>save({name:'sToNe ChIpS'}),/Duplicate/)
 await assert.rejects(()=>save({name:'Duplicate colors',settings:{...settings,baseColors:[base,base.toUpperCase()]}}),/unique/)
 assert.equal(await version(),v)
 const q=await app.call(prefix+'preview',{presetId,...targetArgs})
 await assert.rejects(()=>app.call(prefix+'apply',{presetId,...targetArgs,expectedVersion:q.version,fingerprint:q.result.fingerprint,baseColors:[alt]}),/changed; preview again/)
 assert.equal(await version(),v)
 const portable=await call(prefix+'export',{presetId}),doc=JSON.parse(Buffer.from(portable.data,'base64'))
 const corrupt=structuredClone(doc);corrupt.source.rgba=Buffer.alloc(24,255).toString('base64')
 const wrongAlpha=structuredClone(doc),data=Buffer.from(doc.source.rgba,'base64');data[3]=127
 wrongAlpha.source.rgba=data.toString('base64');wrongAlpha.source.fingerprint=createHash('sha256').update(JSON.stringify([3,2])).update(data).digest('hex')
 for(const invalid of [
  jsonData(corrupt),jsonData(wrongAlpha),jsonData({...doc,unknown:'x'}),jsonData({...doc,settings:{...settings,spacing:999}}),'not base64'
 ])await assert.rejects(()=>call(prefix+'import',{name:'Should reject',data:invalid}))
 assert.equal(await version(),v)
 const archive=await call('project.export_file'),raw=JSON.parse(Buffer.from(archive.data,'base64'))
 raw.project.materialBrushPresets.push({...raw.project.materialBrushPresets[0],id:'duplicate'})
 await assert.rejects(()=>call('project.import_file',{data:jsonData(raw)}),/Duplicate/)
 assert.equal(await version(),v)
})

test('SDK, CLI, compact-lean MCP share exact preset replay with explicit base color override',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'sf-brush-preset-'))
 const database=join(dir,'studio.sqlite'),f=await fixture(t,database),{app,call,source,targetArgs,save,read}=f
 let client; t.after(async()=>{try{await client?.close()}finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}})
 const row=(await save()).preset,presetId=row.id
 await call('draw.stroke',{assetId:targetArgs.assetId,layerId:targetArgs.layerId,kind:'rectangle',filled:true,points:[[1,1],[22,14]],color:alt})
 const args={presetId,...targetArgs,baseColors:[alt]}
 const q=await app.call(prefix+'preview',args)
 assert.ok(q.result.changed)
 const expected=await call('material_brush.preview',{...targetArgs,...source,...settings,baseColors:[alt]})
 assert.equal(q.result.after,expected.after)
 assert.deepEqual((await call(prefix+'get',{presetId})).preset.settings.baseColors,[base])
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database}}));assert.ok(r.ok,r.error?.message);return r}
 const qc=cli(prefix+'preview',args)
 assert.equal(qc.version,q.version);assert.equal(qc.result.after,q.result.after);assert.equal(qc.result.fingerprint,q.result.fingerprint)
 client=new Client({name:'material-brush-preset-transport-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:database}}))
 const invoke=async(tool,params)=>{const {expectedVersion,...args}=params;const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const mp=await invoke(prefix+'preview',args),payload=mp.structuredContent.result,imgs=mp.content.filter(c=>c.type==='image')
 assert.equal(payload.fingerprint,q.result.fingerprint)
 assert.equal(payload.before??imgs[0]?.data,q.result.before)
 assert.equal(payload.after??imgs[1]?.data,q.result.after)
 assert.equal(payload.changedMask??imgs[2]?.data,q.result.changedMask)
 const applied=await invoke(prefix+'apply',{...args,fingerprint:payload.fingerprint,expectedVersion:mp.structuredContent.version})
 assert.equal(applied.structuredContent.version,q.version+1)
 const committed=cli('render.preview',{assetId:targetArgs.assetId}).result.data
 assert.deepEqual(img(committed).data,img(q.result.after).data)
 assert.deepEqual((await read()).data,img(q.result.after).data)
})
