import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { itemKitCamera,itemKitFrontCamera } from '../core/item-kit.js'
import { decode,get } from '../core/raster.js'
import { render,studio } from '../sdk.js'

const opts={kind:'lantern',projection:'item-kit',geometrySource:'project',seed:193,shadow:false,light:'left'}
function fixture(t,database=':memory:'){
  const e=new Engine(database)
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  return {e,call}
}
const im=data=>decode(typeof data==='string'?Buffer.from(data,'base64'):data)
function assertDoubled(sm,lg){
  assert.deepEqual([sm.w,sm.h,lg.w,lg.h],[32,32,64,64])
  for(let y=0;y<lg.h;y++)for(let x=0;x<lg.w;x++)
    assert.deepEqual(get(lg,x,y),get(sm,Math.floor(x/2),Math.floor(y/2)))
}

test('two real orthographic native cameras change geometry, and both 64px outputs are exact 2× logical grids',()=>{
  for(const kind of ['lantern','chest']){
    const all=[]
    for(const [perspective,camera] of [['Three-quarter',itemKitCamera],['Front',itemKitFrontCamera]]){
      const material={...opts,kind}, a=render(material,{perspective,pixelScale:1}),
        b=render(material,{perspective,pixelScale:2})
      assert.equal(a.validation.status,'Passed')
      assert.equal(b.validation.status,'Passed')
      assert.deepEqual(a.geometry,{source:'project',perspective,camera,pixelScale:1,logicalResolution:32,width:32,height:32})
      assert.deepEqual(b.geometry,{source:'project',perspective,camera,pixelScale:2,logicalResolution:32,width:64,height:64})
      assert.equal(a.recipe.geometrySource,undefined)
      assert.deepEqual(a.recipe.camera,camera)
      assert.equal(b.recipe.resolution,32)
      assertDoubled(im(a.png),im(b.png))
      assert.deepEqual(render(a.recipe,{perspective:'Isometric',pixelScale:13}).png,a.png)
      all.push(a.png)
    }
    assert.notDeepEqual(all[0],all[1])
  }
})

test('project opt-in fails closed on unsupported context and ambiguous overrides; legacy manual ignores project geometry',t=>{
  const {e,call}=fixture(t)
  const preview='generator.preview', historical=call('workspace.inspect').version
  assert.match(e.call(preview,{kind:'cottage',geometrySource:'project'}).error.message,/only for Item Kit/i)
  for(const patch of [{width:192},{height:192},{resolution:80},{camera:itemKitCamera}])
    assert.match(e.call(preview,{...opts,...patch}).error.message,/omit camera, width, height and resolution/i)
  assert.match(e.call(preview,{kind:'cottage',camera:itemKitCamera}).error.message,/only for Item Kit/i)
  assert.equal(call('workspace.inspect').version,historical)
  call('style.update',{patch:{perspective:'Front with a low top tilt'}})
  assert.match(e.call(preview,opts).error.message,/must be Three-quarter or Front/i)
  call('style.update',{patch:{perspective:'Front',pixelScale:3}})
  assert.match(e.call(preview,opts).error.message,/must be 1 or 2/i)
  const {geometrySource,...manual}=opts
  const explicit={...manual,width:32,height:32,resolution:32}
  const local=call(preview,explicit)
  assert.equal(local.result.geometry.perspective,'Three-quarter')
  assert.equal(local.result.geometry.source,'manual')
  assert.equal(local.result.recipe.camera,undefined)
  const accepted=call(preview,{...explicit,camera:itemKitFrontCamera})
  assert.equal(accepted.result.geometry.perspective,'Front')
  assert.notEqual(accepted.result.data,local.result.data)
})

test('concrete recipe saves/replays immutable geometry, preserves old camera metadata and portable file reopen',t=>{
  const {e,call}=fixture(t)
  call('style.update',{patch:{perspective:'Front',pixelScale:2}})
  const preview=call('generator.preview',opts)
  const concrete=preview.result.recipe
  const before=call('workspace.inspect').version
  assert.equal(preview.version,before)
  const saved=call('generator.create',{...concrete,expectedVersion:preview.version})
  const assetId=saved.result.assetId
  assert.deepEqual(saved.result.asset.generator,concrete)
  assert.equal(saved.result.asset.pixelScale,2)
  assert.equal(saved.result.asset.perspective,'Front')
  const source=call('export.reusable_asset',{assetId}).result.metadata
  assert.deepEqual(source.camera,itemKitFrontCamera)
  assert.deepEqual(source.pivot,[32,50])
  assert.deepEqual(source.pixelGrid,{step:2,span:[64,64],origin:[0,0],aligned:true})
  assert.equal(call('render.preview',{assetId}).result.data,preview.result.data)
  call('style.update',{patch:{perspective:'Three-quarter',pixelScale:1}})
  assert.equal(e.call('generator.create',{...concrete,expectedVersion:preview.version}).error.code,'CONFLICT')
  assert.equal(call('generator.preview',concrete).result.data,preview.result.data)
  assert.notEqual(call('generator.preview',opts).result.data,preview.result.data)
  assert.equal(call('render.preview',{assetId}).result.data,preview.result.data)
  assert.deepEqual(call('export.reusable_asset',{assetId}).result.metadata,source)
  const same=call('generator.remix',{assetId,patch:{name:'Matching camera'}})
  assert.equal(call('render.preview',{assetId:same.result.assetId}).result.data,preview.result.data)
  const remixed=call('generator.remix',{assetId,patch:{geometrySource:'project'}})
  assert.deepEqual(remixed.result.asset.generator.camera,itemKitCamera)
  assert.equal(remixed.result.asset.width,32)
  const archive=call('project.export_file')
  const {id:projectId}=call('project.import_file',{data:archive.result.data}).result
  assert.deepEqual(call('export.reusable_asset',{projectId,assetId}).result.metadata,source)
})

test('project Item Kit preview and create agree through CLI, SDK and compact MCP',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'spriteforge-item-kit-geo-')), database=join(dir,'studio.sqlite')
  const {call}=fixture(t,database)
  // after hooks run in registration order: close every fixture DB before deleting its files.
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
  call('style.update',{patch:{perspective:'Front',pixelScale:2}})
  const env={...process.env,SPRITEFORGE_DB:database}
  const sdk=studio({database}),client=new Client({name:'item-geometry-test',version:'1'})
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const tool='generator.preview',expected=call(tool,opts)
    const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(opts)],{env,encoding:'utf8'}))
    assert.deepEqual(cli.result,expected.result)
    assert.deepEqual((await sdk.call(tool,opts)).result,expected.result)
    const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:opts}})
    assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
    assert.deepEqual(remote.content.filter(x=>x.type==='image').map(x=>x.data),[expected.result.data])
    assert.deepEqual(remote.structuredContent.result.recipe,expected.result.recipe)
    assert.deepEqual(remote.structuredContent.result.geometry,expected.result.geometry)
    const create=await client.callTool({name:'system.invoke',arguments:{tool:'generator.create',
      args:expected.result.recipe,expectedVersion:expected.version}})
    assert.equal(create.isError??false,false,JSON.stringify(create.structuredContent?.error))
    assert.equal(call('render.preview',{assetId:create.structuredContent.result.assetId}).result.data,expected.result.data)
  }finally{await client.close();sdk.close()}
})
