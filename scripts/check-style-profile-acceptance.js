import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'
import { digest } from '../core/store.js'
import { testServer } from './test-server.js'

const temp=mkdtempSync(join(tmpdir(),'spriteforge-style-acceptance-'))
const db=join(temp,'acceptance.sqlite'),out=process.argv[2]?resolve(process.argv[2]):null
if(out)mkdirSync(out,{recursive:true})
const env={...process.env,SPRITEFORGE_DB:db}
const sdk=studio({database:db})
const mcp=new Client({name:'spriteforge-style-acceptance',version:'1'})
const inputTones=['#382729','#6c4940','#986a4b']
const ramp=['#203a45','#3c5a61','#668486','#b0be9c']
const outline='#201e29'
const renderTool='render.preview'
const projectInputs={kind:'lantern',projection:'item-kit',geometrySource:'project',seed:193,shadow:true}
const write=(name,data)=>{if(out)writeFileSync(join(out,name),data)}
const saveJSON=(name,data)=>write(name,JSON.stringify(data,null,2)+'\n')
const asBuffer=data=>Buffer.from(data,'base64')
const rgba=data=>decode(asBuffer(data))
const hash=data=>digest(rgba(data).data)
const shape=(x,y,width,height)=>({mode:'rectangle',x,y,width,height})
const errors=[]
let server
try{
  server=await testServer(db)
  await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const asSDK=(tool,args={})=>sdk.call(tool,args)
  const responseREST=(tool,args={})=>fetch(server.url+'/api/call',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args}),
  })
  const asREST=async(tool,args={})=>{
    const http=await responseREST(tool,args), reply=await http.json()
    assert.equal(http.status,200,JSON.stringify(reply.error))
    return reply
  }
  const asCLI=(tool,args={})=>JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],
    {env,encoding:'utf8',maxBuffer:16*1024*1024}))
  const asMCP=async(tool,{projectId,expectedVersion,...args}={})=>{
    const raw=await mcp.callTool({name:'system.invoke',arguments:{tool,args,
      ...(projectId?{projectId}:{}),...(expectedVersion===undefined?{}:{expectedVersion})}})
    assert.equal(raw.isError??false,false,JSON.stringify(raw.structuredContent?.error))
    return {reply:raw.structuredContent,images:raw.content.filter(x=>x.type==='image').map(x=>x.data)}
  }
  const reject=async(tool,args,status,reason)=>{
    const http=await responseREST(tool,args)
    const r=await http.json()
    assert.equal(http.status,status,JSON.stringify(r))
    assert.match(r.error.message,reason)
    errors.push({tool,status,code:r.error.code,message:r.error.message})
  }
  const parity=async(tool,args,images=[])=>{
    const sdkReply=await asSDK(tool,args), cliReply=asCLI(tool,args), restReply=await asREST(tool,args), mcpResponse=await asMCP(tool,args)
    const sdkWire=JSON.parse(JSON.stringify(sdkReply.result))
    assert.deepEqual(cliReply.result,sdkWire,tool+' CLI')
    assert.deepEqual(restReply.result,sdkWire,tool+' REST')
    assert.equal(cliReply.version,sdkReply.version)
    assert.equal(restReply.version,sdkReply.version)
    assert.equal(mcpResponse.reply.version,sdkReply.version)
    assert.deepEqual(mcpResponse.images,images.map(x=>sdkReply.result[x]),tool+' MCP PNG')
    const expected=Object.fromEntries(Object.entries(sdkWire).filter(([key])=>
      !images.includes(key)&&!(tool==='material_ramp.preview'&&['detailBefore','detailAfter'].includes(key))))
    assert.deepEqual(mcpResponse.reply.result,expected,tool+' MCP non-image')
    return sdkReply
  }

  const {result:{id:projectId}}=await asSDK('project.create',{name:'Style acceptance source'})
  const {result:{id:targetId}}=await asSDK('project.create',{name:'Style acceptance empty target'})
  assert.deepEqual((await asSDK('workspace.inspect',{projectId:targetId})).result.assets,[])
  const profile=structuredClone((await asSDK('style_profile.export',{projectId})).result.profile)
  Object.assign(profile.style,{
    name:'Forge dusk acceptance',renderer:'pixel',perspective:'Front',pixelScale:2,lighting:'Upper right',
    outline:2,outlineColor:outline,materials:{wood:ramp},locked:true,
    palette:[outline,'#244150','#4f6873','#9bb2b4',...inputTones,...ramp,'#d1b38d','#cec9ae'],
  })
  const reviewed=await asSDK('style_profile.preview',{projectId,profile})
  await asSDK('style_profile.apply',{projectId,profile,fingerprint:reviewed.result.fingerprint,expectedVersion:reviewed.version})
  const sourceExport=await parity('style_profile.export',{projectId})
  const portable=JSON.parse(asBuffer(sourceExport.result.data).toString('utf8'))
  assert.deepEqual(portable,sourceExport.result.profile)
  write('forge-dusk.style.json',asBuffer(sourceExport.result.data))
  const invalid=structuredClone(portable);invalid.style.outlineColor='#gggggg'
  await reject('style_profile.preview',{projectId:targetId,profile:invalid},400,/outlineColor/i)
  const draft=await parity('style_profile.preview',{projectId:targetId,profile:portable})
  assert.deepEqual((await asSDK('workspace.inspect',{projectId:targetId})).result.assets,[])
  assert.ok(draft.result.changes.some(c=>c.field==='materials'))
  const applied=await asREST('style_profile.apply',{projectId:targetId,profile:portable,fingerprint:draft.result.fingerprint,
    expectedVersion:draft.version})
  assert.equal(applied.version,draft.version+1)
  await reject('style_profile.apply',{projectId:targetId,profile:portable,fingerprint:draft.result.fingerprint,
    expectedVersion:draft.version},409,/project/i)
  const targetExport=await parity('style_profile.export',{projectId:targetId})
  assert.equal(targetExport.result.data,sourceExport.result.data)
  assert.deepEqual((await asSDK('workspace.inspect',{projectId:targetId})).result.assets,[])

  const fixture=bitmap(24,24)
  // A small hand-authored wood swatch with a hole; not a classifier fixture.
  for(let y=6;y<17;y++)for(let x=6;x<18;x++){
    if(x>=13&&x<=14&&y>=8&&y<=10)continue
    set(fixture,x,y,color(inputTones[x<9?0:x<14?1:2]))
  }
  const inputPng=png(fixture)
  write('input-shutter.png',inputPng)
  const imported=await asSDK('image.import',{projectId,name:'Portable shutter',png:inputPng.toString('base64')})
  const assetId=imported.result.assetId,layerId=imported.result.asset.layers[0].id
  await asSDK('selection.create_mask',{projectId,assetId,...shape(6,8,1,1)})
  await asSDK('protected_regions.save',{projectId,assetId,name:'Preserve dark edge'})
  await asSDK('selection.create_mask',{projectId,assetId,...shape(5,5,14,13)})
  const bundle=await asSDK('editable_asset.export',{projectId,assetId})
  const restorePreview=await asSDK('editable_asset.preview',{projectId:targetId,data:bundle.result.data})
  const restored=await asSDK('editable_asset.restore',{projectId:targetId,data:bundle.result.data,
    fingerprint:restorePreview.result.fingerprint,expectedVersion:restorePreview.version})
  const projects=[{id:projectId,assetId,layerId,label:'source'},
    {id:targetId,assetId:restored.result.assetId,layerId:restored.result.asset.layers[0].id,label:'target'}]
  for(const p of projects){
    const original=(await asSDK(renderTool,{projectId:p.id,assetId:p.assetId})).result.data
    assert.deepEqual(rgba(original).data,fixture.data,p.label+' source fixture')
    assert.equal((await asSDK('protected_regions.list',{projectId:p.id,assetId:p.assetId})).result.regions.length,1)
  }
  const operations=[
    {id:'item-kit',preview:'generator.preview',save:'generator.create',images:['data'],build:()=>projectInputs,
      review:(r)=>r.result.recipe,png:r=>r.result.data},
    {id:'material-finish',preview:'material_finish.preview',save:'material_finish.apply',images:['before','after'],
      build:()=>({material:'wood',lightSource:'project',strength:75}),review:(r,opts)=>({...opts,fingerprint:r.result.fingerprint}),png:r=>r.result.after},
    {id:'material-ramp',preview:'material_ramp.preview',save:'material_ramp.apply',images:['before','after'],
      build:()=>({sourceColors:inputTones,projectMaterial:'wood'}),review:(r,opts)=>({...opts,fingerprint:r.result.fingerprint}),png:r=>r.result.after},
    {id:'outline',preview:'pixel_effect.preview',save:'pixel_effect.apply',images:['before','after'],
      build:()=>({effect:{type:'outline',source:'project'}}),review:(_,opts)=>opts,png:r=>r.result.after},
  ]
  const results=[]
  for(const operation of operations){
    const row={id:operation.id,tool:operation.preview,projects:[]}
    let reference,reviewedRecipe
    for(const [index,p] of projects.entries()){
      const isGenerator=operation.id==='item-kit'
      const opts={...(isGenerator?{}:{assetId:p.assetId,layerId:p.layerId}),...operation.build()}
      const review=await parity(operation.preview,{projectId:p.id,...opts},operation.images)
      const image=operation.png(review)
      if(index===0){reference=image;reviewedRecipe=review.result.recipe}else assert.equal(image,reference,operation.id+' project parity')
      if(isGenerator){
        assert.deepEqual(review.result.recipe,reviewedRecipe)
        assert.deepEqual(review.result.geometry,{source:'project',perspective:'Front',
          camera:{yaw:0,pitch:0,projection:'orthographic'},pixelScale:2,logicalResolution:32,width:64,height:64})
        const fromRecipe=await asSDK('generator.preview',{projectId:p.id,...reviewedRecipe})
        assert.equal(fromRecipe.result.data,image)
        const manualLight=await asSDK('generator.preview',{projectId:p.id,...reviewedRecipe,light:'right'})
        assert.equal(manualLight.result.data,image)
        const opposite=await asSDK('generator.preview',{projectId:p.id,...reviewedRecipe,light:'left'})
        assert.notEqual(hash(opposite.result.data),hash(image),'Item Kit project upper-right light has an actual effect')
      }else{
        assert.notEqual(review.result.before,image,operation.id+' must make a real visual change')
        if(operation.id!=='outline')assert.deepEqual(get(rgba(image),6,8),get(fixture,6,8),'saved protection')
      }
      const create=operation.review(review,opts)
      const args={projectId:p.id,...create,expectedVersion:review.version}
      const saved=index===0
        ? operation.id==='material-finish'? await asSDK(operation.save,args):await asREST(operation.save,args)
        : (await asMCP(operation.save,args)).reply
      assert.equal(saved.version,review.version+1)
      assert.notEqual(saved.result.assetId,p.assetId)
      const persisted=await parity(renderTool,{projectId:p.id,assetId:saved.result.assetId},['data'])
      assert.equal(persisted.result.data,image,operation.id+' preview/save native PNG parity')
      assert.equal(hash(persisted.result.data),hash(image))
      const unchanged=await asSDK(renderTool,{projectId:p.id,assetId:p.assetId})
      assert.deepEqual(rgba(unchanged.result.data).data,fixture.data)
      await reject(operation.save,args,409,/project/i)
      write(operation.id+'-'+p.label+'.png',asBuffer(image))
      row.projects.push({label:p.label,width:rgba(image).w,height:rgba(image).h,rgbaSha256:hash(image),
        pngSha256:digest(asBuffer(image)),previewEqualsSaved:true,previewClients:['SDK','CLI','REST','compact MCP']})
      if(index===0){
        if(isGenerator){
          const exported=await asSDK('export.reusable_asset',{projectId:p.id,assetId:saved.result.assetId})
          assert.deepEqual(exported.result.metadata.camera,review.result.geometry.camera)
          assert.deepEqual(exported.result.metadata.pivot,[32,50])
          assert.deepEqual(exported.result.metadata.pixelGrid,{step:2,span:[64,64],origin:[0,0],aligned:true})
          row.recipe=reviewedRecipe
          row.contract=exported.result.metadata
        }
        if(review.result.projectRamp)row.projectRamp=review.result.projectRamp
        if(review.result.lightSource)row.light={source:review.result.lightSource,effective:review.result.light}
        if(review.result.contour)row.contour=review.result.contour
      }
    }
    results.push(row)
  }
  await reject('generator.preview',{projectId,...projectInputs,width:64},400,/omit camera/i)
  await reject('material_ramp.preview',{projectId,assetId,layerId,sourceColors:inputTones,projectMaterial:'metal'},400,/no saved project ramp/i)
  await reject('material_finish.preview',{projectId,assetId,layerId,material:'wood',lightSource:'project',light:'top-left'},400,/not both/i)
  await reject('pixel_effect.preview',{projectId,assetId,layerId,effect:{type:'outline',source:'project',color:'#223344'}},400,/effect/i)
  for(const p of projects)assert.equal((await asSDK('style_profile.export',{projectId:p.id})).result.data,sourceExport.result.data)
  saveJSON('style-profile-acceptance.json',{
    scope:'Explicit native Style Profile settings only; no recognition, generic perspective conversion or editor UX.',
    profileSha256:digest(asBuffer(sourceExport.result.data)),targetStartedEmpty:true,profileBytesEqual:true,
    sourceUnchanged:true,itemKitInputs:projectInputs,editFixtureInputs:{sourceColors:inputTones,ramp,outline},
    results,rejections:errors,
  })
  console.log('Portable profile accepted: byte-identical export, 8 native preview/save round trips, SDK/CLI/REST/compact MCP parity, and '+errors.length+' invalid/stale guards.')
}finally{
  sdk.close()
  await mcp.close()
  await server?.stop()
  rmSync(temp,{force:true,recursive:true})
}
