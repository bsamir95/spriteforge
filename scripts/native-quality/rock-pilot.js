// Native rock sketch. Every source pixel is produced by SpriteForge draw.stroke,
// never by imported/generated raster. The proof compositor is display-only.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { studio } from '../../sdk.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
export const ROCK_PALETTE={
 outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',
 stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',
 green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',
}
const poly=(ink,points)=>({kind:'polygon',filled:true,color:ROCK_PALETTE[ink],points})
const line=(ink,points)=>({kind:'pencil',color:ROCK_PALETTE[ink],points})
const layers=[
 {name:'Ground · contact and cast shadow',strokes:[
  poly('green1',[[3,23],[8,21],[16,21],[25,22],[34,23],[38,25],[36,27],[31,28],[22,28],[17,29],[10,28],[5,27]]),
  poly('green0',[[5,24],[10,22],[19,23],[25,23],[33,24],[37,26],[33,27],[22,27],[16,28],[9,26]]),
  line('shadow',[[11,26],[17,26],[21,27],[27,26],[32,26]]),
 ]},
 {name:'Granite · primary fractured silhouette',strokes:[
  // A wide granite shelf, not a domed boulder: interrupted shoulder and
  // fractured toe. Top and lower angular front are explicitly connected.
  poly('outline',[[3,19],[4,14],[6,13],[6,10],[10,9],[11,6],[17,5],[20,6],[24,6],[27,8],[27,10],[30,11],[30,14],[29,16],[30,21],[27,24],[25,25],[23,26],[21,25],[15,26],[12,25],[10,26],[7,25],[6,23],[3,22]]),
  poly('stone0',[[4,19],[5,15],[7,14],[7,11],[11,10],[12,7],[17,6],[20,7],[24,7],[26,9],[26,11],[29,12],[29,14],[28,16],[29,21],[26,23],[24,24],[23,25],[21,24],[15,25],[12,24],[10,25],[8,24],[7,22],[4,21]]),
  line('stone1',[[7,11],[11,10],[12,7],[17,6],[20,7],[24,7]]),
 ]},
 {name:'Granite · broad fracture planes',strokes:[
  // Broad, uninterrupted upper-left shelf. Two slopes meet along one ridge;
  // the break line travels diagonally downward across the front.
  poly('stone3',[[7,11],[11,10],[12,7],[17,6],[20,7],[24,7],[26,9],[24,10],[22,10],[18,12],[15,12],[11,14],[8,13],[6,14]]),
  poly('stone2',[[24,7],[26,9],[26,11],[29,12],[29,14],[27,15],[23,15],[22,18],[18,19],[15,18],[15,12],[18,12],[22,10],[24,10]]),
  poly('stone2',[[6,14],[8,13],[11,14],[15,12],[15,18],[12,18],[9,20],[7,18],[5,20],[5,15]]),
  poly('stone1',[[11,14],[15,12],[15,18],[18,19],[22,18],[20,21],[17,23],[15,24],[12,22],[10,24],[8,22],[9,20],[12,18]]),
  poly('stone0',[[26,11],[29,12],[29,14],[28,16],[29,21],[26,23],[24,24],[23,25],[21,24],[15,25],[17,23],[20,21],[22,18],[23,15],[27,15]]),
  poly('stone1',[[27,16],[28,17],[28,20],[25,22],[22,23],[20,22],[22,20],[23,18]]),
  // A single pronounced broken ledge. The dark lip marks an undercut;
  // a slim illuminated cut face is interrupted by natural branching joints.
  poly('stone0',[[6,18],[9,18],[12,17],[15,18],[18,17],[21,17],[23,16],[24,17],[22,19],[18,20],[16,19],[13,19],[10,20],[7,20]]),
  poly('stone2',[[6,17],[9,17],[12,16],[15,17],[18,16],[21,16],[23,15],[23,16],[21,17],[18,18],[15,18],[12,17],[9,19],[6,18]]),
  poly('stone1',[[6,21],[9,20],[12,21],[13,23],[10,24],[8,23],[7,22],[5,21]]),
  poly('stone2',[[7,20],[9,20],[11,21],[10,22],[8,22]]),
 ]},
 {name:'Granite · joint and local edge chips',strokes:[
  // The lit cap is calmer than the first study: small separated chips,
  // one long oblique mineral joint, right side shaded.
  line('stone4',[[12,8],[16,7],[18,7]]),
  line('stone4',[[9,11],[11,10]]),
  line('stone2',[[15,9],[17,9],[19,8],[21,8]]),
  line('stone1',[[19,8],[19,9],[20,10]]),
  line('stone3',[[20,12],[22,11],[24,11]]),
  line('stone1',[[24,12],[24,14],[23,15]]),
  line('stone3',[[8,14],[11,14],[12,15]]),
  line('stone0',[[13,20],[14,21],[14,23]]),
  line('stone2',[[14,21],[16,22]]),
  line('stone0',[[25,18],[24,20],[24,21]]),
  line('stone2',[[24,19],[26,18]]),
 ]},
 {name:'Granite · broken adjoining toe fragment',strokes:[
  // Smaller chip occludes main down-right edge. Distinct low wedge, not a pebble.
  poly('outline',[[27,20],[29,17],[34,17],[37,20],[37,24],[34,27],[30,27],[27,25],[25,24],[25,22]]),
  poly('stone0',[[28,20],[30,18],[34,18],[36,20],[36,24],[34,26],[30,26],[28,24],[26,24],[26,22]]),
  poly('stone2',[[28,20],[30,18],[34,18],[35,19],[33,21],[32,22],[29,21],[27,22]]),
  poly('stone3',[[30,18],[33,18],[34,19],[32,20],[30,20]]),
  poly('stone1',[[29,21],[32,22],[34,21],[34,24],[31,25],[28,24],[27,22]]),
  line('stone0',[[31,22],[31,24],[32,25]]),
  line('stone2',[[29,22],[30,23]]),
  line('stone3',[[28,20],[29,19]]),
 ]},
 {name:'Granite · restrained moss in damp fissures',strokes:[
  // Ground-level moss is patchy, leaves broad faces uninterrupted.
  poly('green0',[[5,20],[7,20],[8,21],[10,21],[10,23],[9,24],[7,23],[6,24],[5,22]]),
  poly('green1',[[6,21],[7,21],[8,22],[9,22],[9,23],[7,23],[6,22]]),
  line('green2',[[6,21],[7,21]]),
  line('green1',[[8,23],[9,23]]),
  poly('green0',[[17,24],[18,23],[20,24],[22,24],[22,25],[20,26],[18,25]]),
  line('green1',[[18,24],[19,24],[20,25]]),
  line('green1',[[20,25],[21,25]]),
 ]},
]
export const ROCK_RECIPE={format:1,name:'Meadow split granite',category:'Nature props',width:40,height:32,palette:Object.values(ROCK_PALETTE),tileSize:32,pixelScale:1,worldScale:1,perspective:'Three-quarter',lighting:'upper-left',anchor:[.5,25/32],pivot:[.5,25/32],collision:{x:6,y:14,width:29,height:12},layers}
const sha=b=>createHash('sha256').update(b).digest('hex')

export async function drawRock(app,projectId,recipe=ROCK_RECIPE){
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 await go('style.update',{patch:{locked:true,palette:recipe.palette,tileSize:recipe.tileSize,pixelScale:recipe.pixelScale,worldScale:recipe.worldScale}})
 const {asset}=await go('asset.create',{name:recipe.name,width:recipe.width,height:recipe.height,category:recipe.category})
 const layerIds=[]
 for(const [i,layer] of recipe.layers.entries()){
  const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId:asset.id,name:layer.name})).layerId
  if(i===0)await go('layer.update',{assetId:asset.id,layerId,patch:{name:layer.name}})
  layerIds.push(layerId)
  for(let j=0;j<layer.strokes.length;j+=80){
   await go('workflow.batch',{steps:layer.strokes.slice(j,j+80).map(stroke=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,...stroke}}))})
  }
 }
 await go('asset.update',{assetId:asset.id,patch:{anchor:recipe.anchor,pivot:recipe.pivot,collision:recipe.collision,tileSize:recipe.tileSize,pixelScale:recipe.pixelScale,worldScale:recipe.worldScale,perspective:recipe.perspective,tags:['native','meadow','granite','split'],description:'Original native pixel study. Fracture planes, damp fissures and ground shadow remain editable.'}})
 return {assetId:asset.id,layerIds}
}

function compositeProof(before,after,scale=1){
 const a=PNG.sync.read(before),b=PNG.sync.read(after),bg=[105,139,89]
 const out=new PNG({width:112*scale,height:48*scale})
 for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){
  const u=Math.floor(x/scale),v=Math.floor(y/scale),i=(y*out.width+x)*4
  const src=u<56?a:b, sx=u%56-8, sy=v-8
  let rgb=bg
  if(sx>=0&&sx<src.width&&sy>=0&&sy<src.height){
   const j=(sy*src.width+sx)*4,alpha=src.data[j+3]/255
   rgb=bg.map((c,k)=>Math.round(c*(1-alpha)+src.data[j+k]*alpha))
  }
  out.data.set([...rgb,255],i)
 }
 return PNG.sync.write(out)
}
export async function makeRockProof(outDir){
 mkdirSync(outDir,{recursive:true})
 const save=(name,b)=>writeFileSync(join(outDir,name),b)
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Native split granite'})).result.id
  const {assetId,layerIds}=await drawRock(app,projectId)
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  const native=Buffer.from((await go('render.preview',{assetId})).data,'base64')
  const baseline=readFileSync(join(root,'sample/nature-pro/rock.png'))
  assert.equal(sha(baseline),'2eb3ba9adf42482f7b3f097d2773c374a63442830e4524ac5cdd0327c7b43609')
  save('rock.png',native)
  for(const [i,layerId] of layerIds.entries())save('rock-layer-'+i+'.png',Buffer.from((await go('render.preview',{assetId,layerId})).data,'base64'))
  const archived=await go('editable_asset.export',{assetId})
  save('candidate.sfasset.zip',Buffer.from(archived.data,'base64'))
  const preview=await go('editable_asset.preview',{data:archived.data})
  assert.deepEqual(Buffer.from(preview.data,'base64'),native)
  const second=(await app.call('project.create',{name:'Rock archive verification'})).result.id
  await app.call('style.update',{projectId:second,patch:{locked:true,palette:ROCK_RECIPE.palette,tileSize:ROCK_RECIPE.tileSize,pixelScale:ROCK_RECIPE.pixelScale,worldScale:ROCK_RECIPE.worldScale}})
  const version=(await app.call('workspace.inspect',{projectId:second})).version
  const restored=(await app.call('editable_asset.restore',{projectId:second,data:archived.data,fingerprint:preview.fingerprint,expectedVersion:version})).result.assetId
  assert.deepEqual(Buffer.from((await app.call('render.preview',{projectId:second,assetId:restored})).result.data,'base64'),native)
  const source=(await go('asset.inspect',{assetId})).asset
  const restoredSpec=(await app.call('asset.inspect',{projectId:second,assetId:restored})).result.asset
  for(const field of ['anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'])assert.deepEqual(restoredSpec[field],source[field])
  const projectFile=await go('project.export_file')
  save('rock.spriteforge',Buffer.from(projectFile.data,'base64'))
  const reopened=(await app.call('project.import_file',{data:projectFile.data})).result.id
  assert.deepEqual(Buffer.from((await app.call('render.preview',{projectId:reopened,assetId})).result.data,'base64'),native)
  save('recipe.json',JSON.stringify(ROCK_RECIPE,null,2)+'\n')
  save('compare-1x.png',compositeProof(baseline,native,1))
  save('compare-4x.png',compositeProof(baseline,native,4))
  const report={schemaVersion:1,kind:'original-native-recipe-pilot-not-reviewed',baselineSha256:sha(baseline),pngSha256:sha(native),size:[ROCK_RECIPE.width,ROCK_RECIPE.height],anchor:source.anchor,pivot:source.pivot,collision:source.collision,tileSize:source.tileSize,pixelScale:source.pixelScale,worldScale:source.worldScale,perspective:source.perspective,layerNames:ROCK_RECIPE.layers.map(l=>l.name),strokeCount:ROCK_RECIPE.layers.reduce((n,l)=>n+l.strokes.length,0),archiveExact:true,projectReopenExact:true,artisticReview:'pending independent review',proofOrder:['original Meadow granite','new Meadow split granite']}
  save('report.json',JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))console.log(JSON.stringify(await makeRockProof(resolve(process.argv[2]||join(root,'sample/native-quality/rock')))))
