// Source-only reference fit benchmark, explicitly reviewed crop/size choices.
// No hidden geometry inference, no mutation of original or project palette.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {bitmap,blit,bounds,decode,map,png,region,resize} from '../core/raster.js'
import {oklab} from '../core/adaptive-palette.js'
const root='sample/pro-reference-environment-fit',manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const baseFile='sample/asset-production-pro/pilot2/willow-market.spriteforge'
const originalBytes=readFileSync(baseFile),e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const savePNG=(name,img)=>writeFileSync(join(root,name+'.png'),png(img))
const assets=[],sources={},report={sourceKind:'GPT ImageGen original artwork, reference-derived staging only',sources:{},assets:[]}
function metrics(base,after){
 let visible=0,changed=0,alphaDelta=0,delta=[],inks=new Set()
 for(let i=0;i<base.data.length;i+=4){
  if(base.data[i+3]!==after.data[i+3])alphaDelta++
  if(!base.data[i+3])continue
  visible++;const x=base.data.readUInt32BE(i)>>>8,y=after.data.readUInt32BE(i)>>>8
  if(x!==y)changed++
  const v=oklab(x),u=oklab(y);delta.push(Math.hypot(...v.map((c,k)=>c-u[k]))*100);inks.add(y)
 }
 delta.sort((a,b)=>a-b)
 return {bounds:bounds(after),visible,changed,alphaDelta,colors:inks.size,meanDeltaE:+(delta.reduce((a,b)=>a+b,0)/visible).toFixed(3),p95:+delta[Math.min(delta.length-1,Math.floor(delta.length*.95))].toFixed(3),max:+delta.at(-1).toFixed(3)}
}
try{
 const projectId=call('project.import_file',{data:originalBytes.toString('base64')}).id
 const original=e.store.load(projectId).p,originalStyle=structuredClone(original.style)
 const stageProjectId=call('project.create',{name:'AI environment source-derived style comparison'}).id
 call('style.update',{projectId:stageProjectId,patch:{...Object.fromEntries(['palette','perspective','tileSize','pixelScale','worldScale','lighting','shadow'].map(k=>[k,originalStyle[k]])),locked:false}})
 for(const spec of manifest.assets){
  if(!sources[spec.source]){
   const path=join(root,spec.source),bytes=readFileSync(path),image=decode(bytes)
   sources[spec.source]={bytes,image}
   const histogram=new Array(256).fill(0)
   for(let i=3;i<image.data.length;i+=4)histogram[image.data[i]]++
   report.sources[spec.source]={sha256:sha(bytes),dimensions:[image.w,image.h],alpha:{transparent:histogram[0],opaque:histogram[255],partial:histogram.slice(1,255).reduce((a,b)=>a+b,0),threshold128:histogram.slice(128).reduce((a,b)=>a+b,0),threshold180:histogram.slice(180).reduce((a,b)=>a+b,0)}}
  }
  const src=sources[spec.source].image,[x,y,w,h]=spec.crop
  assert.ok(x>=0&&y>=0&&x+w<=src.w&&y+h<=src.h)
  const crop=region(src,x,y,w,h),mask=map(crop,c=>c[3]>=128?[...c.slice(0,3),255]:null),box=bounds(mask)
  assert.ok(box);const cropPng=png(crop),data=cropPng.toString('base64')
  const {width,height}=spec,padding=2,fit=Math.min((width-2*padding)/box.w,(height-2*padding)/box.h,1)
  const rw=Math.max(1,Math.round(box.w*fit)),rh=Math.max(1,Math.round(box.h*fit))
  const native=blit(bitmap(width,height),resize(region(mask,box.x,box.y,box.w,box.h),rw,rh),Math.floor((width-rw)/2),Math.floor((height-rh)/2))
  const id=call('image.import',{projectId:stageProjectId,name:spec.name+' sampled reference',png:png(native).toString('base64')}).assetId
  const exact=call('pixel_refinement.grid_inspect',{projectId:stageProjectId,data})
  const approx=call('pixel_refinement.approx_grid_inspect',{projectId:stageProjectId,data})
  const draft=call('reference.prepare_preview',{projectId,data,width,height,padding,alphaThreshold:128})
  const projectColor=decode(Buffer.from(draft.data,'base64'))
  assert.equal(metrics(native,projectColor).alphaDelta,0)
  savePNG(spec.key+'-sampled',native);savePNG(spec.key+'-project-palette',projectColor)
  assets.push({...spec,id,cropSha:sha(cropPng),sourceBox:{x:x+box.x,y:y+box.y,w:box.w,h:box.h},native,data,projectColor,grid:{exact:{status:exact.status,reason:exact.reason},approx:{status:approx.status,reason:approx.reason}}})
 }
 const groupArgs=ids=>({projectId:stageProjectId,assetId:ids[0],companionAssetIds:ids.slice(1),maxColors:32,expectedVersion:e.store.row(stageProjectId).version})
 const inks=new Set()
 for(const a of assets)for(let i=0;i<a.native.data.length;i+=4)if(a.native.data[i+3])inks.add(a.native.data.readUInt32BE(i)>>>8)
 report.originalSampledDistinctRGB=inks.size
 const groupFirst=e.call('pixel_refinement.palette_preview',groupArgs(assets.map(a=>a.id)))
 report.directGroup={ok:groupFirst.ok,error:groupFirst.error?.message}
 let group=groupFirst.result
 if(!groupFirst.ok){
  assert.match(groupFirst.error.message,/8192 distinct visible RGB/)
  // Do not bypass the existing safety budget. Reduce each imported static
  // native source to 64 colors using the existing read-only palette preview;
  // retain sampled source unchanged. Then review together at 32.
  const intermediate=[]
  for(const a of assets){
   const item=call('pixel_refinement.palette_preview',{projectId:stageProjectId,assetId:a.id,maxColors:64,expectedVersion:e.store.row(stageProjectId).version})
   const image=decode(Buffer.from(item.data,'base64'))
   intermediate.push(call('image.import',{projectId:stageProjectId,name:a.name+' 64-color diagnostic',png:item.data}).assetId)
   a.intermediateMetrics=metrics(a.native,image);savePNG(a.key+'-64color',image)
  }
  group=call('pixel_refinement.palette_preview',groupArgs(intermediate))
 }
 report.group={palette:group.palette,metrics:group.metrics,groupReview:group.groupReview,readOnly:true}
 assert.equal(group.groupReview.assets.length,assets.length)
 call('style.update',{projectId:stageProjectId,patch:{palette:group.palette,locked:true}})
 const maxW=Math.max(...assets.map(a=>a.width)),maxH=Math.max(...assets.map(a=>a.height)),board=bitmap(maxW*assets.length,maxH*3)
 for(const [i,a] of assets.entries()){
  const args={projectId:stageProjectId,data:a.data,width:a.width,height:a.height,padding:2,alphaThreshold:128}
  const d=call('reference.prepare_preview',args)
  const id=call('reference.prepare_asset',{...args,expectedVersion:e.store.row(stageProjectId).version,name:a.name+' prepared',fingerprint:d.fingerprint}).assetId
  const rendered=e.store.render(e.store.load(stageProjectId).p.assets[id])
  assert.deepEqual(png(rendered),Buffer.from(d.data,'base64'))
  const m=metrics(a.native,rendered),p=metrics(a.native,a.projectColor);assert.equal(m.alphaDelta,0)
  a.prepared=rendered;a.preparedId=id
  savePNG(a.key+'-shared-palette',rendered)
  for(const [j,im] of [a.native,rendered,a.projectColor].entries())blit(board,im,i*maxW+Math.floor((maxW-im.w)/2),j*maxH+maxH-im.h)
  report.assets.push({key:a.key,source:a.source,sourceBox:a.sourceBox,canvas:[a.width,a.height],sourceCropSha256:a.cropSha,grid:a.grid,intermediateMetrics:a.intermediateMetrics,sharedPalette:m,existingStylePalette:p})
 }
 savePNG('comparison-native',board);savePNG('comparison-2x',resize(board,board.w*2,board.h*2))
 // A single bounded extension trial: retain all existing Willow inks and
 // append 8 representative measured source ramp colors. The trial project
 // is separate; the original palette never changes. Preview only.
 const extension=['#4d494d','#6a6262','#897870','#a7664c','#8f5543','#8f975d','#6f7d4d','#48593e']
 assert.ok(extension.every(v=>group.palette.includes(v)))
 const extensionProjectId=call('project.create',{name:'Willow 28+8 reference palette trial (preview only)'}).id
 call('style.update',{projectId:extensionProjectId,patch:{palette:[...originalStyle.palette,...extension],locked:true}})
 const extensionBoard=bitmap(maxW*assets.length,maxH*2)
 for(const [i,a] of assets.entries()){
  const draft=call('reference.prepare_preview',{projectId:extensionProjectId,data:a.data,width:a.width,height:a.height,padding:2,alphaThreshold:128})
  const img=decode(Buffer.from(draft.data,'base64')),m=metrics(a.native,img)
  assert.equal(m.alphaDelta,0);report.assets[i].extensionPalette=m
  savePNG(a.key+'-extension-palette',img)
  for(const [j,im] of [a.projectColor,img].entries())blit(extensionBoard,im,i*maxW+Math.floor((maxW-im.w)/2),j*maxH+maxH-im.h)
 }
 report.extension={addedColors:extension,retainedColors:originalStyle.palette.length,previewOnly:true,originalProjectUnchanged:true}
 savePNG('extension-native',extensionBoard);savePNG('extension-2x',resize(extensionBoard,extensionBoard.w*2,extensionBoard.h*2))
 const portable=call('project.export_file',{projectId:stageProjectId}).data
 writeFileSync(join(root,'reference-assets.spriteforge'),Buffer.from(portable,'base64'))
 const restored=call('project.import_file',{data:portable}).id
 for(const a of assets)assert.deepEqual(e.store.render(e.store.load(restored).p.assets[a.preparedId]).data,a.prepared.data)
 report.preparedPortableExact=assets.length
 for(const [source,val] of Object.entries(sources))assert.equal(sha(readFileSync(join(root,source))),sha(val.bytes))
 assert.deepEqual(e.store.load(projectId).p.style,originalStyle)
 assert.equal(sha(readFileSync(baseFile)),sha(originalBytes))
 writeFileSync(join(root,'fit-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
