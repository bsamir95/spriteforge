// Original native commercial frontage variation. Working copy of a prior
// SpriteForge-authored workshop; only native SDK paint layers are created.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const source='sample/scene-editable-closure-pro/evidence/field-selected.spriteforge'
const assetId='b004bb3c-bbc'
const colors={ink:'#342A32',deep:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',leaf0:'#28483D',leaf1:'#3E6548',leaf2:'#58804D',leaf3:'#79A15A',leaf4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',cloth0:'#31535A',cloth1:'#47777C',cloth2:'#70A2A0',cloth3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
const layerDefs=[
 {name:'Roof · sheltered shingle joints and masonry wear',strokes:[]},
 {name:'Shop · recessed merchandise window and produce bin',strokes:[]},
 {name:'Shop · canvas canopy with hanging edge',strokes:[]},
 {name:'Shop · hand-painted wooden sign and hardware',strokes:[]},
]
const p=(i,c,points)=>layerDefs[i].strokes.push({kind:'polygon',filled:true,color:colors[c],points})
const l=(i,c,...points)=>layerDefs[i].strokes.push({kind:'pencil',color:colors[c],points})
// Sparse, full native clusters belonging to individual courses. Existing roof
// and chimney silhouette unchanged; no randomized surface noise.
l(0,'roof3',[45,20],[47,19],[50,19])
l(0,'roof1',[44,23],[47,22],[49,22])
l(0,'roof2',[52,18],[54,17],[57,16])
l(0,'roof1',[53,23],[56,22],[58,22])
l(0,'roof3',[49,26],[51,25],[53,25])
l(0,'roof1',[48,28],[52,28],[54,27])
l(0,'roof2',[60,24],[61,24],[64,23])
l(0,'roof1',[55,32],[58,31],[60,31])
l(0,'roof3',[57,29],[58,28],[60,28])
l(0,'roof1',[64,35],[67,34],[70,34])
l(0,'roof2',[73,36],[76,35])
l(0,'roof0',[73,38],[77,37])
l(0,'stone2',[68,18],[71,18])
l(0,'stone4',[66,19],[67,19])
l(0,'stone1',[69,24],[72,25])
l(0,'stone2',[73,67],[76,66],[78,65])
l(0,'stone0',[74,72],[78,69])
l(0,'stone3',[56,67],[58,67],[59,66])
l(0,'stone2',[57,72],[60,72])
// Existing front-left opening deepened and enlarged downward into a recessed
// sales window. Lower lip and produce trays explicitly occlude its opening.
p(1,'ink',[[18,54],[33,54],[33,67],[18,67]])
p(1,'wood0',[[19,55],[32,55],[32,66],[19,66]])
p(1,'deep',[[21,56],[30,56],[30,64],[21,64]])
p(1,'cloth0',[[22,56],[29,56],[29,61],[22,61]])
l(1,'cloth1',[23,57],[23,60])
l(1,'cloth2',[24,57],[25,57])
l(1,'wood2',[19,55],[19,65])
l(1,'wood1',[30,56],[30,64])
l(1,'wood1',[22,60],[29,60])
// Readable small pears, warm apple clusters, jars. No one-pixel colour noise.
p(1,'roof1',[[22,62],[24,61],[26,62],[26,64],[22,64]])
p(1,'roof2',[[23,62],[24,62],[24,63],[23,63]])
p(1,'leaf1',[[26,63],[27,61],[29,61],[29,64],[26,64]])
l(1,'leaf3',[27,62],[28,62])
p(1,'ink',[[17,65],[33,65],[35,66],[35,68],[18,69],[17,68]])
p(1,'wood1',[[18,65],[33,65],[34,66],[34,67],[18,68]])
l(1,'wood2',[19,65],[31,65])
// Box rests on same footprint as the old planter. Coarse wood side, visible
// lid and angled edge. Old leaf silhouette intentionally replaced.
p(1,'stone3',[[17,69],[32,69],[32,78],[17,78]])
l(1,'stone2',[17,71],[18,71]);l(1,'stone4',[30,70],[32,70])
p(1,'ink',[[16,72],[30,71],[33,73],[32,81],[17,82],[15,79]])
p(1,'wood0',[[17,74],[30,73],[31,75],[31,80],[18,81],[16,79]])
p(1,'wood1',[[18,75],[28,74],[28,79],[18,80]])
p(1,'wood2',[[18,74],[28,73],[30,74],[27,75],[18,76]])
l(1,'wood0',[20,77],[27,76])
l(1,'wood0',[20,79],[27,78])
l(1,'wood2',[19,76],[19,79])
p(1,'deep',[[18,73],[20,70],[25,70],[27,71],[30,71],[30,74],[18,75]])
p(1,'leaf0',[[18,73],[20,69],[22,69],[23,71],[25,70],[26,73],[23,74],[19,74]])
p(1,'leaf2',[[19,72],[20,70],[22,70],[22,72],[20,73]])
l(1,'leaf3',[20,70],[21,70]);l(1,'leaf1',[24,71],[25,72])
p(1,'roof1',[[25,72],[26,69],[28,69],[29,71],[31,70],[31,73],[28,74],[25,74]])
l(1,'roof2',[26,70],[27,70]);l(1,'roof2',[29,71],[30,71])
l(1,'wood0',[29,75],[29,79]);l(1,'wood2',[17,80],[26,79])
// A single cloth awning, calmer than a bright carnival stripe. Its main plane
// pitches forward and its hanging seam is a separate shaded surface.
p(2,'ink',[[18,48],[60,48],[63,53],[65,56],[65,59],[14,59],[14,56]])
p(2,'cloth0',[[19,49],[59,49],[62,54],[64,56],[64,58],[15,58],[15,56]])
p(2,'cloth1',[[19,49],[59,49],[62,54],[63,55],[16,55]])
p(2,'cloth2',[[21,49],[30,49],[28,53],[18,54]])
p(2,'cloth1',[[31,49],[40,49],[41,54],[28,54]])
p(2,'cloth2',[[41,49],[48,49],[50,53],[42,54]])
p(2,'cloth1',[[49,49],[59,49],[61,54],[51,54]])
// Canvas seam and muted side highlight; slight hem rhythm, not stipple.
l(2,'cloth3',[20,49],[27,49])
l(2,'cloth3',[42,49],[46,49])
l(2,'cloth1',[29,51],[28,53]);l(2,'cloth0',[40,50],[41,54]);l(2,'cloth1',[49,52],[50,54])
l(2,'cloth0',[16,55],[63,55])
p(2,'cloth1',[[16,56],[28,56],[28,57],[16,57]])
p(2,'cloth1',[[31,56],[41,56],[41,57],[31,57]])
p(2,'cloth1',[[44,56],[54,56],[54,57],[44,57]])
l(2,'cloth1',[57,56],[62,56])
l(2,'deep',[15,58],[64,58])
// Hardware: under the awning, sign reads as a grain sheaf on a wood plaque.
p(3,'ink',[[53,59],[61,59],[62,61],[62,65],[53,65]])
p(3,'wood0',[[54,60],[61,60],[61,64],[54,64]])
l(3,'wood2',[54,60],[60,60])
l(3,'gold1',[57,64],[57,61])
l(3,'gold1',[57,62],[55,61])
l(3,'gold2',[57,62],[59,61])
l(3,'gold0',[57,63],[59,62])
l(3,'ink',[54,59],[54,58])
l(3,'ink',[60,59],[60,58])
export const BUILDING_RECIPE={schemaVersion:1,name:'Hearthstone village provisions',source,sourceSha256:'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7',sourceAssetId:assetId,width:96,height:96,tileSize:32,pixelScale:1,worldScale:32,anchor:[.5,1],pivot:[42/96,84/96],collision:{x:15,y:66,width:66,height:18},perspective:'Three-quarter',palette:Object.values(colors),layers:layerDefs}
const sha=b=>createHash('sha256').update(b).digest('hex')
const fromData=s=>Buffer.from(s,'base64')
export async function makeBuildingProof(outDir){
 mkdirSync(outDir,{recursive:true})
 const save=(name,b)=>writeFileSync(join(outDir,name),b)
 const sourceBytes=readFileSync(join(root,source));assert.equal(sha(sourceBytes),BUILDING_RECIPE.sourceSha256)
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  const original=(await go('asset.inspect',{assetId})).asset
  for(const k of ['width','height','tileSize','pixelScale','worldScale','anchor','pivot','collision','perspective'])assert.deepEqual(original[k],BUILDING_RECIPE[k])
  const baseline=fromData((await go('render.preview',{assetId})).data)
  const beforeLayers=[]
  for(const layer of original.layers)beforeLayers.push((await go('render.preview',{assetId,layerId:layer.id})).data)
  const fork=(await go('asset.duplicate',{assetId,name:BUILDING_RECIPE.name})).assetId
  for(const [i,s] of layerDefs.entries()){
   const {layerId}=await go('layer.create',{assetId:fork,name:s.name})
   await go('workflow.batch',{steps:s.strokes.map(stroke=>({tool:'draw.stroke',args:{assetId:fork,layerId,...stroke}}))})
   save('overlay-'+i+'.png',fromData((await go('render.preview',{assetId:fork,layerId})).data))
  }
  const final=(await go('asset.inspect',{assetId:fork})).asset
  const candidate=fromData((await go('render.preview',{assetId:fork})).data)
  for(const [i,layer] of final.layers.slice(0,6).entries())assert.equal((await go('render.preview',{assetId:fork,layerId:layer.id})).data,beforeLayers[i])
  assert.equal((await go('render.preview',{assetId})).data,baseline.toString('base64'))
  for(const k of ['width','height','tileSize','pixelScale','worldScale','anchor','pivot','collision','perspective'])assert.deepEqual(final[k],original[k])
  const arch=await go('editable_asset.export',{assetId:fork})
  const preview=await go('editable_asset.preview',{data:arch.data})
  assert.equal(preview.data,candidate.toString('base64'))
  const verify=(await app.call('project.create',{name:'Restore merchant frontage'})).result.id
  await app.call('style.update',{projectId:verify,patch:{palette:BUILDING_RECIPE.palette,locked:true,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter'}})
  const version=(await app.call('workspace.inspect',{projectId:verify})).version
  const restored=(await app.call('editable_asset.restore',{projectId:verify,data:arch.data,fingerprint:preview.fingerprint,expectedVersion:version})).result.assetId
  assert.equal((await app.call('render.preview',{projectId:verify,assetId:restored})).result.data,candidate.toString('base64'))
  const afterRestore=(await app.call('asset.inspect',{projectId:verify,assetId:restored})).result.asset
  const metadata=['width','height','tileSize','pixelScale','worldScale','anchor','pivot','collision','perspective']
  for(const k of metadata)assert.deepEqual(afterRestore[k],original[k])
  assert.deepEqual(afterRestore.layers.map(l=>l.name),final.layers.map(l=>l.name))
  // Rendered native layers remain isolated and the source survives untouched.
  const restoredPortable=(await app.call('project.export_file',{projectId:verify})).result.data
  const reopened=(await app.call('project.import_file',{data:restoredPortable})).result.id
  assert.equal((await app.call('render.preview',{projectId:reopened,assetId:restored})).result.data,candidate.toString('base64'))
  const a=PNG.sync.read(baseline),b=PNG.sync.read(candidate)
  const allowed=new Set(BUILDING_RECIPE.palette.map(c=>c.slice(1).toLowerCase()))
  let changed=0,add=0,remove=0
  for(let i=0;i<a.data.length;i+=4){if(!a.data.subarray(i,i+4).equals(b.data.subarray(i,i+4)))changed++;if(!a.data[i+3]&&b.data[i+3])add++;if(a.data[i+3]&&!b.data[i+3])remove++;if(b.data[i+3])assert.ok(allowed.has(b.data.subarray(i,i+3).toString('hex')))}
  assert.ok(changed>200&&remove===0)
  const board=new PNG({width:224,height:108})
  const bg=[105,139,89]
  for(let y=0;y<board.height;y++)for(let x=0;x<board.width;x++){
   const k=(y*board.width+x)*4,src=x<112?a:b,sx=x%112-8,sy=y-6
   if(sx<0||sx>=96||sy<0||sy>=96){board.data.set([...bg,255],k);continue}
   const j=(sy*96+sx)*4,alpha=src.data[j+3]/255;board.data.set([...bg.map((c,i)=>Math.round(c*(1-alpha)+src.data[j+i]*alpha)),255],k)
  }
  const zoom=new PNG({width:board.width*4,height:board.height*4})
  for(let y=0;y<zoom.height;y++)for(let x=0;x<zoom.width;x++){
   const k=(y*zoom.width+x)*4,j=(Math.floor(y/4)*board.width+Math.floor(x/4))*4
   zoom.data.set(board.data.subarray(j,j+4),k)
  }
  save('before.png',baseline);save('building.png',candidate);save('compare-1x.png',PNG.sync.write(board));save('compare-4x.png',PNG.sync.write(zoom))
  save('candidate.sfasset.zip',fromData(arch.data));save('building.spriteforge',fromData(restoredPortable))
  save('recipe.json',JSON.stringify(BUILDING_RECIPE,null,2)+'\n')
  const report={source,sourceHash:sha(sourceBytes),beforeHash:sha(baseline),candidateSha256:sha(candidate),metadata:Object.fromEntries(metadata.map(k=>[k,original[k]])),layers:final.layers.map(l=>l.name),strokeCount:layerDefs.reduce((n,l)=>n+l.strokes.length,0),changedPixels:changed,addedAlphaPixels:add,removedAlphaPixels:remove,sourceUnchanged:true,originalSixLayersExact:true,archiveExact:true,portableExact:true,review:'pending independent visual QA'}
  save('report.json',JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))console.log(JSON.stringify(await makeBuildingProof(resolve(process.argv[2]||join(root,'sample/native-quality/building')))))
