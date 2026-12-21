import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'
import { digest } from '../core/store.js'
import { readPackage } from '../core/reusable-asset-import.js'
import { zip } from '../core/pack.js'
import { studio } from '../sdk.js'

function fixture(t,database=':memory:'){
  const engine=new Engine(database)
  t.after(()=>engine.store.db.close())
  const call=(tool,args={})=>{
    const answer=engine.call(tool,args)
    assert.ok(answer.ok,answer.error?.message)
    return answer
  }
  const make=(name,w,h,tone)=>{
    const art=bitmap(w,h)
    for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++)set(art,x,y,color(tone))
    const {result:{assetId}}=call('image.import',{name,png:png(art).toString('base64'),provenance:'Original native sample'})
    const {result:{layerId}}=call('layer.create',{assetId,name:'Separate trim'})
    call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,points:[[1,1],[3,3]],color:'#918edd99'})
    call('selection.create_mask',{assetId,mode:'rectangle',x:2,y:2,width:3,height:3})
    call('layer.mask',{assetId,layerId})
    call('protected_regions.save',{assetId,name:'Fasteners'})
    call('layer.update',{assetId,layerId,patch:{opacity:.75,x:1}})
    return assetId
  }
  const assetIds=[make('Watermill',12,9,'#4d2738'),make('Road Sign',8,10,'#427267ac'),make('Lamp',10,8,'#516b90')]
  return {engine,call,assetIds}
}
const asImage=bytes=>decode(Buffer.from(bytes,'base64'))

test('editable kit preserves order and native pixel layers, saved or reopened; one Undo removes every new draft',async t=>{
  const path=mkdtempSync(join(tmpdir(),'spriteforge-editable-kit-')),database=join(path,'spriteforge.sqlite')
  const {engine,call,assetIds}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(path,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  const ordered=[assetIds[1],assetIds[0],assetIds[2]]
  const originals=ordered.map(assetId=>call('render.preview',{assetId}).result.data)
  const v=call('workspace.inspect').version
  const pack=call('editable_kit.export',{assetIds:ordered,name:'Village Tools'})
  const {data,metadata,fileName,archiveSha256}=pack.result
  assert.equal(fileName,'Village-Tools.sfkit.zip')
  assert.equal(digest(Buffer.from(data,'base64')),archiveSha256)
  assert.deepEqual(metadata.items.map(i=>i.name),['Road Sign','Watermill','Lamp'])
  assert.equal(pack.version,v)
  assert.equal(call('editable_kit.export',{assetIds:ordered,name:'Village Tools'}).result.data,data)
  const {id:projectId}=call('project.create',{name:'Independent game'}).result
  const existing=call('asset.create',{projectId,id:ordered[0],name:'Road Sign'}).result.asset
  const beforeStyle=engine.store.load(projectId).p.style
  const sdk=studio({database,projectId})
  let preview,restored
  try{
    preview=await sdk.call('editable_kit.preview',{data})
    assert.deepEqual(preview.result.metadata,metadata)
    const sheet=asImage(preview.result.data)
    assert.deepEqual([sheet.w,sheet.h],[44,10])
    const offset=[0,16,32]
    for(let i=0;i<originals.length;i++){
      const original=asImage(originals[i])
      for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++)
        assert.deepEqual(get(sheet,x+offset[i],y),get(original,x,y))
    }
    restored=await sdk.call('editable_kit.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
    assert.equal(restored.version,preview.version+1)
    assert.equal(restored.result.count,3)
  }finally{sdk.close()}
  const reopened=studio({database,projectId})
  try{
    for(const [i,assetId] of restored.result.assetIds.entries()){
      const detail=(await reopened.call('asset.inspect',{assetId})).result.asset
      assert.deepEqual(detail.layers,call('asset.inspect',{assetId:ordered[i]}).result.asset.layers)
      assert.equal(detail.protectedRegionCount,1)
      assert.equal((await reopened.call('render.preview',{assetId})).result.data,originals[i])
      assert.equal(call('render.preview',{assetId:ordered[i]}).result.data,originals[i])
    }
    assert.deepEqual(engine.store.load(projectId).p.style,beforeStyle)
    assert.deepEqual((await reopened.call('asset.inspect',{assetId:ordered[0]})).result.asset,existing)
    await reopened.call('history.undo')
    assert.deepEqual(Object.keys(engine.store.load(projectId).p.assets),[ordered[0]])
    await reopened.call('history.redo')
    assert.equal(Object.keys(engine.store.load(projectId).p.assets).length,4)
  }finally{reopened.close()}
})

test('last-member corruption, oversized decompression and stale reviews fail without any kit writes',t=>{
  const {engine,call,assetIds}=fixture(t)
  const data=call('editable_kit.export',{assetIds}).result.data
  const pkg=readPackage(Buffer.from(data,'base64'),()=>new Map(Object.entries({
    'manifest.json':4096,'01/asset.json':6e5,'01/pixels.rgba':15e6,'02/asset.json':6e5,
    '02/pixels.rgba':15e6,'03/asset.json':6e5,'03/pixels.rgba':15e6,
  })))
  const {id:projectId}=call('project.create',{name:'Destination'}).result
  const before=call('workspace.inspect',{projectId}).version
  const restore=(archive,fingerprint,expectedVersion=before)=>engine.call('editable_kit.restore',{projectId,data:archive,fingerprint,expectedVersion})
  const preview=call('editable_kit.preview',{projectId,data})
  assert.equal(preview.version,before)
  const manifest=JSON.parse(pkg['manifest.json']), pixels=Buffer.from(pkg['03/pixels.rgba'])
  pixels[0]^=1
  const rezip=contents=>zip(contents).toString('base64')
  let bad=rezip({...pkg,'03/pixels.rgba':pixels})
  assert.match(restore(bad,digest(Buffer.from(bad,'base64'))).error.message,/member hash mismatch/i)
  manifest.members[2].pixelsSha256=digest(pixels)
  bad=rezip({...pkg,'manifest.json':Buffer.from(JSON.stringify(manifest)),'03/pixels.rgba':pixels})
  assert.match(restore(bad,digest(Buffer.from(bad,'base64'))).error.message,/pixel hash mismatch/i)
  bad=rezip({...pkg,'01/pixels.rgba':Buffer.alloc(12_500_000),'02/pixels.rgba':Buffer.alloc(12_500_000)})
  assert.match(restore(bad,digest(Buffer.from(bad,'base64'))).error.message,/expanded-size limit/i)
  const renamed={...pkg,'outside.txt':pkg['03/asset.json']}
  delete renamed['03/asset.json']
  bad=rezip(renamed)
  assert.match(restore(bad,digest(Buffer.from(bad,'base64'))).error.message,/unexpected zip entry/i)
  assert.equal(restore(data,digest('stale')).error.code,'CONFLICT')
  assert.equal(call('workspace.inspect',{projectId}).version,before)
  assert.deepEqual(engine.store.load(projectId).p.assets,{})
  call('asset.create',{projectId,name:'Concurrent edit'})
  assert.equal(restore(data,preview.result.fingerprint).error.code,'CONFLICT')
  assert.match(engine.call('editable_kit.export',{assetIds:[assetIds[0],assetIds[0]]}).error.message,/distinct/i)
  assert.equal(engine.call('editable_kit.export',{assetIds:assetIds.slice(0,1)}).ok,false)
  const single=call('editable_asset.export',{assetId:assetIds[0]}).result.data
  assert.equal(engine.call('editable_kit.preview',{projectId,data:single}).ok,false)
  assert.equal(engine.call('editable_asset.preview',{projectId,data}).ok,false)
})

test('compact lean MCP emits one native archive resource and one native preview PNG without duplicated binary fields',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'spriteforge-editable-kit-mcp-')),database=join(temp,'studio.sqlite')
  const {call,assetIds}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  const client=new Client({name:'editable-kit-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
      env:{...process.env,SPRITEFORGE_DB:database}}))
    const invoke=async(tool,{expectedVersion,...args})=>{
      const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}})
      assert.equal(r.isError??false,false,JSON.stringify(r.structuredContent?.error))
      return r
    }
    const expected=call('editable_kit.export',{assetIds}).result
    const sent=await invoke('editable_kit.export',{assetIds})
    const resource=sent.content.filter(x=>x.type==='resource')
    assert.equal(resource.length,1)
    assert.equal(resource[0].resource.blob,expected.data)
    assert.equal(resource[0].resource.mimeType,'application/zip')
    assert.equal(resource[0].resource.uri,'urn:spriteforge:editable-kit:'+expected.archiveSha256)
    assert.ok(!('data' in sent.structuredContent.result))
    const args={data:expected.data}
    const preview=await invoke('editable_kit.preview',args)
    assert.deepEqual(preview.content.filter(x=>x.type==='image').map(x=>x.data),[call('editable_kit.preview',args).result.data])
    assert.ok(!('data' in preview.structuredContent.result))
    const {version,result:{fingerprint}}=preview.structuredContent
    const restored=await invoke('editable_kit.restore',{...args,fingerprint,expectedVersion:version})
    assert.equal(restored.structuredContent.result.assetIds.length,3)
    assert.equal(restored.structuredContent.version,version+1)
  }finally{await client.close()}
})
