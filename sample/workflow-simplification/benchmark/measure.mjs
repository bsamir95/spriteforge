import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {studio} from '../../../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {decode} from '../../../core/raster.js'
const out=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,out),b)
const source=readFileSync(new URL('../../reference-visible-surface/sarcophagus-sealed.png',out))
const maskSpec=JSON.parse(readFileSync(new URL('../../reference-visible-surface/sarcophagus-proof.json',out)))
const palette=['#342a32','#694936','#896047','#b18b52','#d9a36a','#e0b969','#eac58a','#f1d79a']
const ramp=[palette[0],palette[3],palette[5],palette[7]]
const byte=x=>Buffer.byteLength(JSON.stringify(x)),sha=x=>createHash('sha256').update(x).digest('hex')
const fullModes=['sdk-direct','sdk-batch','mcp-full-direct','mcp-lean-batch']
const image=(r)=>r.result.data
const exportMeta=m=>({name:m.name,category:m.category,width:m.width,height:m.height,pivot:m.pivot,anchor:m.anchor,collision:m.collision,pixelScale:m.pixelScale,tileSize:m.tileSize,worldScale:m.worldScale,perspective:m.perspective,source:m.source,status:m.status,approved:m.approved,hasSelection:m.hasSelection,materialMaskCount:m.materialMaskCount,layerNames:m.layers.map(l=>l.name),frameCount:m.frames.length})
async function adapter(mode){
 const remote=mode.startsWith('mcp'),lean=mode.includes('lean'),log=[]
 const sdk=remote?null:studio({database:':memory:'})
 let client,catalog
 if(remote){
  client=new Client({name:'workflow-benchmark',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js',...(lean?['--compact','--lean']:[])],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
  const st=performance.now(),list=await client.listTools();catalog={tools:list.tools.length,bytes:byte(list),milliseconds:performance.now()-st}
 }
 const call=async(tool,args={},opts={})=>{
  let r,raw,requestBytes,responseBytes,start=performance.now()
  if(remote){
   const listed=!lean||['workflow.preview','workflow.batch','system.invoke','system.search','system.describe'].includes(tool)
   const {expectedVersion,projectId,...inner}=args
   const arguments_=listed?args:{tool,args:inner,...(expectedVersion!==undefined?{expectedVersion}:{}),...(projectId!==undefined?{projectId}:{})},name=listed?tool:'system.invoke'
   const request={name,arguments:arguments_,...(opts.full?{_meta:{'spriteforge/responseProfile':'full'}}:{})}
   requestBytes=byte(request)
   raw=await client.callTool(request)
   responseBytes=byte(raw)
   r=raw.structuredContent
   assert.ok(!raw.isError&&r?.ok,JSON.stringify(raw).slice(0,1400))
   const images=raw.content.filter(x=>x.type==='image').map(x=>x.data),z=r.result
   let i=0
   if(z.mimeType==='image/png'&&!z.data&&images.length&&!['reference_style.adapt_preview','reference_component.preview'].includes(tool))z.data=images[i++]
   if(tool==='material_masks.preview')z.mask=images[i++]
   if(tool==='reference_style.adapt_preview'){z.before=images[0];z.after=images[1];z.changedMask=images[2]}
   if(tool==='reference_component.preview'){z.before=images[0];z.component=images[1];z.rest=images[2]}
  }else{
   requestBytes=byte({tool,args});raw=await sdk.call(tool,args);r=raw;assert.ok(r.ok,r.error?.message)
  }
  // JSON result payload (not JSON-RPC framing); MCP byte count captured before
  // reconstructing structured result image fields from MCP image content.
  const ms=performance.now()-start
  log.push({tool,requestBytes,responseBytes:remote?responseBytes:byte(r),milliseconds:ms})
  return r
 }
 return {call,log,catalog,close:()=>remote?client.close():sdk.close()}
}
const steps=[
 {tool:'asset.create',args:{name:'Original native copper pot',width:32,height:32},as:'pot'},
 {tool:'layer.create',args:{assetId:'$pot.assetId',name:'Body'},as:'body'},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$body.layerId',kind:'ellipse',filled:true,color:'#342a32',points:[[7,10],[24,26]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$body.layerId',kind:'ellipse',filled:true,color:'#896047',points:[[8,11],[23,24]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$body.layerId',kind:'rectangle',filled:true,color:'#b18b52',points:[[11,8],[20,11]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$body.layerId',kind:'rectangle',filled:true,color:'#342a32',points:[[10,7],[21,8]]}},
 {tool:'layer.create',args:{assetId:'$pot.assetId',name:'Light and handle'},as:'light'},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$light.layerId',kind:'pencil',color:'#342a32',points:[[23,13],[27,13],[28,15],[28,19],[26,21],[23,21]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$light.layerId',kind:'pencil',color:'#d9a36a',points:[[10,15],[11,13],[13,13]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$light.layerId',kind:'pencil',color:'#b18b52',points:[[10,16],[10,19],[11,21]]}},
 {tool:'draw.stroke',args:{assetId:'$pot.assetId',layerId:'$light.layerId',kind:'pencil',color:'#694936',points:[[16,24],[20,23],[22,21]]}},
 {tool:'asset.update',args:{assetId:'$pot.assetId',patch:{pivot:[0.5,0.8125],anchor:[0.5,0.8125],collision:{x:9,y:21,width:14,height:5},pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}}}
]
async function run(mode,kind){
 const context=await adapter(mode),{call,log,catalog}=context,start=performance.now(),batched=mode.includes('batch')
 try{
  const state=await call('style.update',{patch:{palette,materials:{metal:ramp},locked:false}})
  let assetId,version=state.version,originalId,originalData,expectedUndoVersion
  if(kind==='reference'){
   const importR=await call('image.import',{name:'CC0 ochre ornament QA',png:source.toString('base64')})
   originalId=importR.result.assetId;version=importR.version
   const a=importR.result.asset,changedLayers=importR.result.changedLayers
   const oneLayer=(a?.layerCount??a?.layers?.length)===1&&changedLayers?.length===1
   const layerId=a?.layers?.[0]?.id??(oneLayer?changedLayers[0]:(await call('asset.inspect',{assetId:originalId})).result.asset.layers[0].id)
   if(a?.layers?.length===1&&changedLayers?.length===1)assert.equal(layerId,changedLayers[0])
   originalData=image(await call('render.preview',{assetId:originalId}))
   const mask={assetId:originalId,layerIds:[layerId],colors:maskSpec.colors}
   const maskPrev=await call('material_masks.preview',mask);assert.equal(maskPrev.result.selectedPixels,292);assert.ok(maskPrev.result.mask)
   const saved=await call('material_masks.save',{...mask,name:'Reviewed ochre scope',fingerprint:maskPrev.result.fingerprint,expectedVersion:maskPrev.version})
   const active=await call('material_masks.activate',{assetId:originalId,maskId:saved.result.maskId})
   const splitArgs={assetId:originalId,layerId,name:'Ochre material layer',expectedVersion:active.version}
   const splitPrev=await call('reference_component.preview',splitArgs);assert.ok(splitPrev.result.component&&splitPrev.result.rest)
   const split=await call('reference_component.apply',{...splitArgs,fingerprint:splitPrev.result.fingerprint})
   const part={layerId:split.result.layerId,projectMaterial:'metal',mode:'relative-lightness',detailPalette:palette,preserveContacts:true}
   const req={assetId:split.result.assetId,parts:[part],expectedVersion:split.version}
   const review=await call('reference_style.adapt_preview',req);assert.ok(review.result.canApply&&review.result.after)
   // Approval is explicit for a previously reviewed, fixed QA fixture. No action hidden in batch.
   const apply=await call('reference_style.adapt_apply',{...req,fingerprint:review.result.fingerprint,approved:true});assetId=apply.result.assetId
   expectedUndoVersion=apply.version
   const pngResult=await call('render.preview',{assetId});assert.equal(image(pngResult),review.result.after)
   assert.equal(image(await call('render.preview',{assetId:originalId})),originalData)
  }else if(batched){
   const preview=await call('workflow.preview',{steps,importantAliases:['pot']})
   assert.equal(preview.version,version);assert.ok(preview.result.reviewToken);assert.notEqual(preview.result.validation.status,'Failed');assert.ok(preview.result.data)
   const commit=await call('workflow.batch',{steps,importantAliases:['pot'],reviewToken:preview.result.reviewToken,expectedVersion:preview.version})
   assert.equal(commit.version,version+1);assert.equal(commit.result.data,preview.result.data);assetId=commit.result.assetId;expectedUndoVersion=commit.version
  }else{
   const bindings={}
   for(const s of steps){
    const args=Object.fromEntries(Object.entries(s.args).map(([k,x])=>[k,typeof x==='string'&&x.startsWith('$')?bindings[x.slice(1).split('.')[0]][x.split('.')[1]]:x]))
    const r=await call(s.tool,args);if(s.as)bindings[s.as]=r.result
    if(!assetId)assetId=r.result.assetId
    expectedUndoVersion=r.version
   }
   const reviewed=await call('render.preview',{assetId});assert.ok(image(reviewed))
  }
  // Common standalone QA read guarantees same exported validation payload scope,
  // even though batch already validates the preview and atomically commits.
  const qa=await call('quality.validate_asset',{assetId});assert.notEqual(qa.result.validation.status,'Failed')
  const exported=await call('export.asset',{assetId,format:'png'}),png=Buffer.from(image(exported),'base64')
  const metadata=await call('export.asset',{assetId,format:'json'})
  const desc=exportMeta(JSON.parse(Buffer.from(metadata.result.data,'base64')))
  const finished=performance.now()-start,executionCalls=log.length,requestBytes=log.reduce((s,x)=>s+x.requestBytes,0),responseBytes=log.reduce((s,x)=>s+x.responseBytes,0)
  const perAPI=log.slice()
  // Post-measure verification: undo exact operation(s), check source and restored pixel status.
  if(kind==='reference'){await call('history.undo');assert.equal(image(await call('render.preview',{assetId:originalId})),originalData);const list=await call('workspace.inspect');assert.ok(!list.result.assets.some(a=>a.id===assetId))}
  else if(batched){await call('history.undo');const list=await call('workspace.inspect');assert.ok(!list.result.assets.some(a=>a.id===assetId))}
  else{for(let i=0;i<steps.length;i++)await call('history.undo');const list=await call('workspace.inspect');assert.ok(!list.result.assets.some(a=>a.id===assetId))}
  put(kind+'-'+mode+'.png',png)
  return {mode,kind,calls:executionCalls,requestBytes,responseBytes,milliseconds:finished,catalog,qa:qa.result.validation.status,qaWarnings:qa.result.validation.warnings,pngSha256:sha(png),rgbaSha256:sha(decode(png).data),metadata:desc,sourceRasterExact:kind==='reference',referenceNamedMaskMetadataIntentionallyAdded:kind==='reference',usedGenericBatch:kind==='blank'&&batched,undoVerified:true,undoVerificationCalls:log.length-executionCalls,perAPI}
 }finally{await context.close()}
}
const results=[]
for(const kind of ['reference','blank'])for(const mode of fullModes){const r=await run(mode,kind);results.push(r);console.log(kind,mode,r.calls,r.responseBytes,Math.round(r.milliseconds),r.pngSha256.slice(0,12))}
for(const kind of ['reference','blank']){
 const cells=results.filter(r=>r.kind===kind),first=cells[0]
 for(const item of cells){assert.equal(item.pngSha256,first.pngSha256);assert.deepEqual(item.metadata,first.metadata)}
}
put('results.json',JSON.stringify({node:process.version,platform:process.platform,method:'JSON encoded application payload only (exclude transport framing); no startup or schema catalogue in execution timer; one fresh in-memory state each; fixed QA fixture pre-reviewed, no measured human latency',results},null,2))
