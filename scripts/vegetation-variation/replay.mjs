import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {modules,palette,variants} from './native-modules.mjs'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const digest=b=>createHash('sha256').update(b).digest('hex')
const paletteSet=new Set(palette.map(x=>x.slice(1)))
const pixelAt=(im,x,y)=>im.data.subarray((y*im.width+x)*4,(y*im.width+x)*4+4)
const boardBg='#d6d0b7'
function board(images,factor=1){
 const w=images.length*92+12,h=108
 const img=new PNG({width:w,height:h}),bg=Buffer.from(boardBg.slice(1)+'ff','hex')
 for(let i=0;i<img.data.length;i+=4)img.data.set(bg,i)
 for(const [n,{asset,png}] of images.entries()){
  const im=PNG.sync.read(png),dx=50+n*92-asset.anchor[0],dy=91-asset.anchor[1]
  for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
   const px=pixelAt(im,x,y)
   if(px[3])img.data.set(px,((y+dy)*w+x+dx)*4)
  }
 }
 if(factor===1)return PNG.sync.write(img)
 const larger=new PNG({width:w*factor,height:h*factor})
 for(let y=0;y<larger.height;y++)for(let x=0;x<larger.width;x++)
  larger.data.set(pixelAt(img,Math.floor(x/factor),Math.floor(y/factor)),(y*larger.width+x)*4)
 return PNG.sync.write(larger)
}
function connectivity(images,w,h){
 const mask=new Uint8Array(w*h)
 for(const im of images)for(let n=0;n<mask.length;n++)if(im.data[n*4+3]===255)mask[n]=1
 let seen=0,components=0,total=0
 for(const m of mask)total+=m
 for(let i=0;i<mask.length;i++)if(mask[i]){
  components++;mask[i]=0;const queue=[i]
  for(let p=0;p<queue.length;p++){const j=queue[p],x=j%w,y=Math.floor(j/w);seen++
   for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&v>=0&&u<w&&v<h&&mask[v*w+u]){mask[v*w+u]=0;queue.push(v*w+u)}
  }
 }
 assert.equal(total,seen)
 return {components,opaque:seen}
}
function silhouette(png){
 const a=PNG.sync.read(png),coordinates=[]
 for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++)if(pixelAt(a,x,y)[3])coordinates.push([x,y])
 const x=Math.min(...coordinates.map(p=>p[0])),y=Math.min(...coordinates.map(p=>p[1])),
  x2=Math.max(...coordinates.map(p=>p[0])),y2=Math.max(...coordinates.map(p=>p[1]))
 assert(x>0&&y>0&&x2<a.width-1&&y2<a.height-1,'native transparent margins')
 for(const [x,y] of coordinates){const p=pixelAt(a,x,y);assert.equal(p[3],255);assert(paletteSet.has(p.subarray(0,3).toString('hex')))}
 return {x,y,width:x2-x+1,height:y2-y+1,opaque:coordinates.length}
}
function silhouetteIoU(a,b){
 const masks=[a,b].map(({asset,png})=>{const p=PNG.sync.read(png),s=new Set()
  for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(pixelAt(p,x,y)[3])s.add((x-asset.anchor[0])+','+(y-asset.anchor[1]))
  return s})
 const inter=[...masks[0]].filter(v=>masks[1].has(v)).length
 return +(inter/(masks[0].size+masks[1].size-inter)).toFixed(4)
}
export async function replay(output,{fullProof=true}={}){
 const out=resolve(output);mkdirSync(out,{recursive:true})
 const save=(file,bytes)=>writeFileSync(join(out,file),bytes)
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Riverside grove · modular vegetation library'})).result.id
  const go=(tool,args={})=>app.call(tool,{projectId,...args})
  const call=(tool,args={})=>go(tool,args).then(r=>r.result)
  const ver=()=>go('workspace.inspect').then(r=>r.version)
  const metadata={tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter'}
  await call('style.update',{patch:{...metadata,locked:true,palette}})
  const source={},sourceMetrics={}
  for(const m of modules){
   let r=await call('asset.create',{name:m.name,category:'Vegetation modules',width:m.w,height:m.h})
   const assetId=r.asset.id,layerIds=[]
   for(const [i,l] of m.layers.entries()){
    const layerId=i===0?r.asset.layers[0].id:(await call('layer.create',{assetId,name:l.name})).layerId
    if(!i)await call('layer.update',{assetId,layerId,patch:{name:l.name}})
    layerIds.push(layerId)
    for(const stroke of l.strokes)assert(stroke.points.every(([x,y])=>x>=0&&y>=0&&x<m.w&&y<m.h),'Clipped authored points '+m.key)
    await call('workflow.batch',{steps:l.strokes.map(stroke=>({tool:'draw.stroke',args:{assetId,layerId,...stroke}}))})
   }
   await call('asset.update',{assetId,patch:{...metadata,tags:['native','vegetation-component',m.key]}})
   if(m.definition)await call('modular_component.register',{assetId,definition:m.definition,expectedVersion:await ver()})
   source[m.key]={sourceAssetId:assetId,layerIds}
   const rpng=Buffer.from((await call('render.preview',{assetId})).data,'base64')
   sourceMetrics[m.key]={id:assetId,layerIds,sha256:digest(rpng),strokes:m.layers.reduce((n,l)=>n+l.strokes.length,0),nativeSize:[m.w,m.h]}
   if(fullProof)save('module-'+m.key+'.png',rpng)
  }
  const before=await Promise.all(Object.values(source).map(async s=>(await call('asset.inspect',{assetId:s.sourceAssetId})).asset))
  const rendered=[],assets=[]
  const restoreProject=(await app.call('project.create',{name:'Individual trees round trip'})).result.id
  for(const v of variants){
   const recipe={name:v.name,width:v.width,height:v.height,category:'Nature props',pivot:v.anchor,collision:v.collision,contactGuard:{radius:3,minPixels:2},
    parts:v.parts.map(({key,...part})=>({...source[key],...part,name:key}))}
   let version=await ver(),p=await call('modular_assembly.preview',{recipe,expectedVersion:version})
   assert.equal(await ver(),version)
   assert.deepEqual((await call('modular_assembly.preview',{recipe:p.recipe,expectedVersion:version})),p)
   const ung=structuredClone(recipe);delete ung.contactGuard
   assert.equal((await call('modular_assembly.preview',{recipe:ung,expectedVersion:version})).data,p.data)
   const saved=await go('modular_assembly.apply',{recipe,expectedVersion:version,fingerprint:p.fingerprint})
   assert.equal(saved.version,version+1)
   const {assetId,asset,placements}=saved.result
   const data=(await call('render.preview',{assetId})).data,native=Buffer.from(data,'base64')
   assert.equal(data,p.data);save(v.slug+'.png',native)
   assert.deepEqual(asset.anchor,[v.anchor[0]/v.width,v.anchor[1]/v.height]);assert.deepEqual(asset.collision,v.collision)
   assert.equal(p.metrics.attachmentContacts.length,v.parts.filter(p=>p.attachment).length)
   const layerProof=[],structural=[]
   for(const [i,l] of asset.layers.entries()){
    const b=Buffer.from((await call('render.preview',{assetId,layerId:l.id})).data,'base64')
    if(placements[i].partIndex!==0)structural.push(PNG.sync.read(b))
    const f=v.slug+'-layer-'+i+'.png'
    if(fullProof)save(f,b)
    layerProof.push({name:l.name,layerId:l.id,partIndex:placements[i].partIndex,sha256:digest(b),file:f})
   }
   const structure=connectivity(structural,v.width,v.height)
   assert.equal(structure.components,1,v.slug+' all guarded branches and crowns should form one 4-connected opaque structure')
   const tr=await call('editable_asset.export',{assetId}),pr=await call('editable_asset.preview',{data:tr.data})
   assert.equal(pr.data,data)
   const restored=await app.call('editable_asset.restore',{projectId:restoreProject,data:tr.data,fingerprint:pr.fingerprint,
    expectedVersion:(await app.call('workspace.inspect',{projectId:restoreProject})).version})
   assert.equal((await app.call('render.preview',{projectId:restoreProject,assetId:restored.result.assetId})).result.data,data)
   save(v.slug+'.sfasset.zip',Buffer.from(tr.data,'base64'))
   for(const [i,l] of restored.result.asset.layers.entries()){
    const b=Buffer.from((await app.call('render.preview',{projectId:restoreProject,assetId:restored.result.assetId,layerId:l.id})).result.data,'base64')
    assert.equal(digest(b),layerProof[i].sha256)
   }
   const entry={slug:v.slug,id:assetId,name:v.name,width:v.width,height:v.height,anchor:v.anchor,normalizedAnchor:asset.anchor,collision:v.collision,
    ...metadata,lighting:'upper-left',bounds:silhouette(native),opaqueStructure:structure.opaque,connectedComponents:structure.components,sha256:digest(native),
    sourcePartCount:v.parts.length,layerCount:asset.layers.length,layers:layerProof,attachments:p.metrics.attachmentContacts,recipe:p.recipe,
    exactIndividualRoundTrip:true}
   assets.push(entry);rendered.push({asset:entry,png:native})
   save(v.slug+'.recipe.json',JSON.stringify({format:'spriteforge.modular-assembly.recipe.v1',projectId,recipe:p.recipe},null,2)+'\n')
  }
  for(const old of before)assert.deepEqual((await call('asset.inspect',{assetId:old.id})).asset,old)
  const archive=await call('project.export_file');save('riverside-grove.spriteforge',Buffer.from(archive.data,'base64'))
  const reopened=(await app.call('project.import_file',{data:archive.data})).result.id
  for(const v of assets){
   const actual=await app.call('render.preview',{projectId:reopened,assetId:v.id});assert.equal(digest(Buffer.from(actual.result.data,'base64')),v.sha256)
   const ver2=(await app.call('workspace.inspect',{projectId:reopened})).version
   const reassembly=await app.call('modular_assembly.preview',{projectId:reopened,recipe:v.recipe,expectedVersion:ver2})
   assert.equal(digest(Buffer.from(reassembly.result.data,'base64')),v.sha256)
   for(const l of v.layers){const b=await app.call('render.preview',{projectId:reopened,assetId:v.id,layerId:l.layerId});assert.equal(digest(Buffer.from(b.result.data,'base64')),l.sha256)}
  }
  for(const [key,s] of Object.entries(sourceMetrics)){
   const b=await app.call('render.preview',{projectId:reopened,assetId:s.id});assert.equal(digest(Buffer.from(b.result.data,'base64')),s.sha256,key)
  }
  save('board-native.png',board(rendered));save('board-3x.png',board(rendered,3))
  const pairwise=[];for(let i=0;i<rendered.length;i++)for(let j=i+1;j<rendered.length;j++)pairwise.push({a:assets[i].slug,b:assets[j].slug,iou:silhouetteIoU(rendered[i],rendered[j])})
  const manifest={schemaVersion:1,projectId,portable:'riverside-grove.spriteforge',portableSha256:digest(Buffer.from(archive.data,'base64')),
   lighting:'upper-left',...metadata,palette,styleLocked:true,sourceModules:sourceMetrics,assets,pairwiseSilhouetteIoU:pairwise,
   exactProjectRoundTrip:true,sourceUnchanged:true}
  save('manifest.json',JSON.stringify(manifest,null,2)+'\n')
  return manifest
 }finally{app.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const r=await replay(process.argv[2]??join(root,'sample/night-vegetation-variations'))
 console.log(JSON.stringify({sources:Object.keys(r.sourceModules).length,assets:r.assets.map(v=>({slug:v.slug,id:v.id,layerCount:v.layerCount,contacts:v.attachments.map(x=>x.contactPixels),sha256:v.sha256})),pairwise:r.pairwiseSilhouetteIoU},null,2))
}
