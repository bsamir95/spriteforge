// Original native broadleaf drawing: authored silhouette, branching and crown clusters.
// Every visible pilot pixel is drawn by SDK tools; PNGJS only composes inspection boards.
import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const native=JSON.parse(readFileSync(join(root,'sample/nature-pro/nature-tree-rock-recipe.json')))
const baseline=native.assets['Meadow broadleaf']
export const palette=native.palette
const C=Object.fromEntries(['outline','shadow','wood0','wood1','wood2','wood3','wood4','stone0','stone1','stone2','stone3','stone4','green0','green1','green2','green3','green4'].map((key,i)=>[key,palette[i]]))
const layers=['Ground contact shadow','Trunk · branches and roots','Crown · silhouette and occlusion','Crown · major planes','Crown · edge clusters']
const recipe={schemaVersion:1,name:'Meadow old oak',width:64,height:80,tileSize:32,pixelScale:1,worldScale:1,anchor:baseline.anchor,collision:baseline.collision,palette,lighting:'upper-left',layers:layers.map(name=>({name,strokes:[]}))}
const p=(layer,color,points)=>recipe.layers[layer].strokes.push({kind:'polygon',filled:true,color:C[color],points})
const l=(layer,color,...points)=>recipe.layers[layer].strokes.push({kind:'pencil',color:C[color],points})
// Spread shadow, same world anchor/foot as existing tree, no floating or excess shadow.
p(0,'green0',[[20,70],[27,67],[37,67],[46,69],[49,71],[45,73],[36,73],[30,74],[23,72]])
p(0,'shadow',[[26,70],[31,68],[38,68],[44,70],[41,72],[33,72],[29,71]])
// Trunk - structural split angled toward asymmetric crown, three grounded roots.
p(1,'outline',[[29,27],[34,29],[35,37],[42,29],[46,27],[49,30],[45,35],[39,41],[37,48],[36,57],[37,65],[42,69],[44,70],[42,72],[39,71],[35,69],[32,71],[27,71],[23,73],[19,72],[23,69],[26,67],[28,62],[28,54],[27,47],[22,40],[13,35],[12,31],[15,30],[24,36],[29,42],[31,39],[28,34]])
p(1,'wood0',[[30,29],[33,31],[34,40],[37,39],[43,31],[46,29],[46,31],[43,35],[38,41],[35,49],[34,57],[35,64],[36,67],[40,69],[41,70],[39,70],[34,68],[31,70],[27,70],[23,72],[21,72],[25,69],[29,65],[30,60],[30,54],[29,46],[25,41],[16,35],[14,32],[16,32],[24,38],[30,44],[32,41],[30,34]])
p(1,'wood1',[[30,33],[32,34],[33,41],[31,45],[31,51],[32,57],[31,63],[29,67],[26,69],[23,71],[26,68],[29,64],[30,58],[29,50],[27,45],[23,40],[17,35],[18,35],[26,39]])
p(1,'wood1',[[34,45],[35,42],[39,37],[44,32],[43,35],[38,41],[37,44],[35,50],[34,55]])
p(1,'wood2',[[29,46],[31,46],[30,53],[31,58],[30,63],[28,66],[29,60]])
l(1,'wood3',[29,48],[29,52]);l(1,'wood2',[30,56],[30,60]);l(1,'wood1',[35,60],[35,65],[37,68])
l(1,'shadow',[33,50],[33,55],[34,58]);l(1,'wood2',[26,68],[23,70]);l(1,'wood0',[35,66],[38,69],[41,70])
// A low fork peeks out of the drooping crown, connecting to the
// smaller right shoulder rather than a straight cylindrical trunk.
p(1,'outline',[[32,55],[35,48],[41,44],[43,42],[46,42],[46,45],[40,49],[37,54],[35,59],[33,59]])
p(1,'wood0',[[34,55],[36,49],[41,46],[44,43],[45,43],[44,45],[39,49],[37,53],[35,57],[34,57]])
l(1,'wood1',[35,52],[37,49],[40,47]);l(1,'wood2',[35,53],[36,51])
// Silhouette is a deliberate wide irregular canopy with a sagging left branch,
// distinct upper peak, notched right shoulder and sparse lower leaf fringes.
p(2,'green0',[[16,11],[20,9],[23,9],[23,6],[27,5],[31,5],[34,7],[37,7],[38,9],[42,8],[46,10],[47,13],[50,13],[52,15],[51,18],[55,19],[57,22],[57,25],[60,26],[61,30],[59,32],[60,35],[57,38],[52,39],[52,42],[48,43],[46,46],[42,47],[39,45],[37,47],[34,48],[32,46],[30,42],[28,43],[27,46],[23,45],[20,47],[17,45],[15,46],[11,44],[10,41],[7,41],[5,38],[6,36],[3,34],[2,31],[4,28],[3,25],[6,22],[6,19],[9,16],[12,16],[12,13]])
// Soft rim ink only in lower overlapping pockets (green0 remains canopy edge).
p(2,'green1',[[16,12],[20,10],[24,10],[24,7],[28,6],[31,6],[34,8],[37,8],[39,10],[43,9],[45,11],[46,14],[50,14],[51,16],[50,19],[54,20],[56,23],[56,26],[59,27],[60,30],[57,32],[59,35],[56,37],[52,38],[50,41],[47,41],[45,44],[42,45],[39,43],[36,45],[34,45],[31,43],[29,39],[26,42],[25,44],[22,43],[19,45],[16,43],[14,44],[11,42],[11,39],[8,40],[6,37],[7,35],[4,33],[3,31],[5,28],[4,25],[7,23],[7,20],[10,17],[13,17],[13,14]])
// Canopy planes: high left, upper central shelf, front branch swept right. Dark
// wedges are overlap/occlusion shapes, not circular leaf balls.
p(3,'green2',[[8,22],[12,19],[15,19],[16,14],[20,12],[24,13],[26,10],[30,9],[33,11],[34,15],[31,19],[28,20],[27,24],[23,26],[19,25],[17,29],[13,29],[11,32],[8,30],[6,27]])
p(3,'green3',[[9,22],[13,19],[16,20],[18,16],[21,13],[25,14],[27,11],[30,10],[32,12],[31,15],[28,17],[25,17],[23,21],[20,20],[17,24],[13,24],[12,26],[8,26]])
p(3,'green2',[[32,12],[36,10],[40,11],[42,10],[45,12],[45,15],[49,17],[49,21],[46,24],[43,24],[41,28],[38,27],[35,29],[31,26],[29,23],[32,20],[31,18]])
p(3,'green3',[[35,12],[38,11],[41,12],[43,12],[44,15],[41,17],[38,17],[36,20],[33,19]])
p(3,'green0',[[46,23],[49,21],[51,22],[54,21],[55,26],[58,28],[58,31],[55,34],[52,32],[48,35],[45,33],[41,32],[41,29]])
p(3,'green2',[[45,25],[48,23],[51,24],[53,23],[55,27],[57,28],[57,30],[53,31],[50,30],[47,33],[44,31],[42,31],[43,28]])
p(3,'green0',[[13,31],[17,29],[21,28],[24,29],[28,29],[31,33],[28,37],[25,40],[22,41],[20,43],[17,41],[13,42],[11,38],[9,37],[8,34]])
p(3,'green2',[[11,32],[15,30],[19,31],[21,29],[25,30],[28,33],[26,35],[23,35],[21,39],[17,38],[15,40],[12,38],[10,35]])
p(3,'green3',[[12,32],[16,31],[20,32],[19,34],[16,34],[14,36],[12,35]])
p(3,'green0',[[31,31],[36,29],[39,30],[43,32],[46,34],[49,35],[48,38],[45,40],[42,41],[39,43],[36,41],[34,44],[31,42],[30,39],[28,37]])
p(3,'green2',[[31,32],[35,30],[39,32],[41,31],[45,34],[46,36],[44,38],[40,37],[38,39],[35,37],[32,39],[30,36]])
p(3,'green3',[[33,32],[36,31],[39,33],[38,35],[35,35],[33,36],[31,35]])
// Connect crowns with irregular leafy shoulders across the main planes.
p(3,'green2',[[23,20],[27,19],[31,21],[34,21],[36,24],[34,27],[30,27],[28,30],[24,28],[21,29],[19,26],[20,23]])
p(3,'green3',[[23,22],[26,20],[29,22],[31,22],[32,24],[28,25],[26,27],[23,26],[22,24]])
// Local leaf clusters, staggered placement and different lengths. Dense detail
// on illuminated upper-left; lower right kept still and low contrast.
for(const [color,points] of [
 ['green4',[[20,14],[22,13],[24,14]]],
 ['green4',[[26,12],[28,11],[29,11]]],
 ['green4',[[12,21],[14,20]]],
 ['green4',[[17,18],[18,17],[20,17]]],
 ['green4',[[24,23],[26,22],[28,23]]],
 ['green4',[[35,13],[37,12]]],
 ['green3',[[31,17],[32,16]]],
 ['green3',[[34,24],[35,23],[36,23]]],
 ['green3',[[40,18],[42,19]]],
 ['green3',[[46,25],[48,24]]],
 ['green3',[[50,27],[52,26]]],
 ['green3',[[22,32],[24,31]]],
 ['green3',[[17,36],[19,35]]],
 ['green3',[[38,34],[40,33]]],
 ['green2',[[13,40],[15,39]]],
 ['green2',[[44,40],[46,39]]],
 ['green1',[[37,42],[38,43]]],
 ['green1',[[51,34],[53,34]]],
 ['green1',[[24,39],[26,38]]],
 ['green1',[[30,27],[31,26]]],
 ['green2',[[19,26],[21,25]]],
 ['green2',[[24,18],[25,19]]],
])l(4,color,...points)
for(const [color,points] of [
 ['green3',[[7,26],[8,25],[10,25],[11,26],[10,28],[8,28]]],
 ['green2',[[15,15],[17,14],[18,15],[17,17],[15,17]]],
 ['green3',[[14,23],[17,21],[18,22],[17,24],[15,24]]],
 ['green2',[[19,20],[21,18],[23,19],[22,21],[20,21]]],
 ['green3',[[26,15],[28,14],[30,15],[29,16],[27,17],[26,16]]],
 ['green2',[[32,13],[34,14],[34,16],[33,17],[32,16]]],
 ['green3',[[36,16],[38,15],[39,16],[38,18],[36,18]]],
 ['green2',[[29,26],[31,25],[34,26],[33,28],[31,29],[29,28]]],
 ['green2',[[15,28],[17,26],[20,27],[19,29],[17,30]]],
 ['green2',[[14,34],[16,34],[17,35],[16,37],[14,36]]],
 ['green3',[[25,29],[27,28],[29,29],[28,31],[26,31]]],
 ['green2',[[42,21],[44,20],[46,21],[45,23],[43,23]]],
 ['green2',[[48,28],[50,27],[51,29],[50,30],[48,30]]],
 ['green1',[[55,32],[57,32],[58,34],[56,36],[54,35]]],
 ['green1',[[31,40],[34,39],[34,41],[33,42],[31,41]]],
 ['green1',[[40,39],[42,38],[43,39],[42,41],[40,41]]],
 ['green1',[[21,41],[23,40],[24,42],[22,44],[20,43]]],
])p(4,color,points)

// Interleaved contour accents instead of one heavy uniform margin; keep the
// broad volume readable and avoid generated stipple. A few shallow tips
// differ in length and rhythm across the leaf surface.
for(const [color,points] of [
 ['green2',[[18,13],[19,12],[21,12],[20,14],[18,14]]],
 ['green1',[[23,9],[25,7],[27,6],[29,7],[27,8],[25,10]]],
 ['green2',[[30,7],[33,8],[34,9],[32,10],[30,9]]],
 ['green2',[[39,10],[41,10],[42,12],[40,13],[38,13]]],
 ['green1',[[46,15],[48,14],[50,16],[49,17],[47,17]]],
 ['green2',[[8,18],[10,17],[12,18],[11,19],[9,20]]],
 ['green1',[[4,28],[6,27],[7,29],[6,31],[4,32]]],
 ['green2',[[8,31],[10,30],[12,31],[11,32],[9,33]]],
 ['green1',[[7,35],[9,35],[10,37],[9,39],[7,37]]],
 ['green1',[[14,41],[16,40],[18,41],[17,43],[15,44],[13,43]]],
 ['green0',[[18,37],[20,37],[22,38],[21,40],[19,39]]],
 ['green1',[[27,40],[29,39],[30,41],[28,43],[26,43]]],
 ['green1',[[34,43],[36,42],[38,43],[37,45],[35,46]]],
 ['green2',[[34,36],[36,35],[38,36],[37,38],[35,38]]],
 ['green1',[[45,40],[47,39],[48,41],[46,43],[44,42]]],
 ['green1',[[51,37],[53,36],[55,37],[54,38],[51,39]]],
 ['green1',[[58,30],[60,29],[59,31],[57,32]]],
 ['green2',[[52,21],[54,21],[55,23],[53,24],[51,23]]],
])p(4,color,points)
for(const [color,points] of [
 ['green4',[[19,15],[20,14]]],
 ['green4',[[26,16],[27,15]]],
 ['green3',[[34,19],[35,18],[37,18]]],
 ['green3',[[27,19],[28,18]]],
 ['green2',[[31,23],[32,24]]],
 ['green2',[[14,25],[16,26]]],
 ['green2',[[22,28],[24,27]]],
 ['green3',[[11,33],[12,32]]],
 ['green2',[[25,35],[27,34]]],
 ['green1',[[23,36],[25,37]]],
 ['green3',[[44,28],[45,27]]],
 ['green2',[[55,30],[56,29]]],
 ['green1',[[47,35],[49,36]]],
 ['green1',[[36,40],[38,40]]],
])l(4,color,...points)
const hash=b=>createHash('sha256').update(b).digest('hex')
function setPixel(img,x,y,r,g,b,a=255){
 const i=(y*img.width+x)*4;img.data.set([r,g,b,a],i)
}
function nativeProof(old,newer){
 const a=PNG.sync.read(old),b=PNG.sync.read(newer),board=new PNG({width:160,height:96})
 // Same native garden grass background sampled from an existing scene; two
 // equal 64x80 cells, gutter and margin are proof only, not asset pixels.
 const grass=PNG.sync.read(readFileSync(join(root,'sample/quality-learning-pro/environment/review-context-town-native.png')))
 for(let y=0;y<96;y++)for(let x=0;x<160;x++){
   const i=(y*grass.width+(x%64)+300)*4
   setPixel(board,x,y,...grass.data.subarray(i,i+4))
 }
 for(const [k,img] of [a,b].entries())for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){
   const i=(y*img.width+x)*4;if(img.data[i+3]===255)setPixel(board,8+k*80+x,8+y,...img.data.subarray(i,i+4))
 }
 return PNG.sync.write(board)
}
function enlarge(bytes,factor){const src=PNG.sync.read(bytes),out=new PNG({width:src.width*factor,height:src.height*factor});for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){const i=(Math.floor(y/factor)*src.width+Math.floor(x/factor))*4;setPixel(out,x,y,...src.data.subarray(i,i+4))}return PNG.sync.write(out)}
function stats(bytes){const img=PNG.sync.read(bytes),colors=new Map(),used=new Set(palette.map(x=>x.toLowerCase())),alpha=new Set();let opaque=0,minx=64,miny=80,maxx=-1,maxy=-1,contact=0
 for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){const i=(y*img.width+x)*4,a=img.data[i+3];alpha.add(a);if(a===0)continue;const c='#'+Buffer.from(img.data.subarray(i,i+3)).toString('hex');assert(used.has(c));colors.set(c,(colors.get(c)||0)+1);opaque++;minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);if(x>=27&&x<38&&y>=61&&y<71)contact++}
 assert.equal(img.width,64);assert.equal(img.height,80);assert.deepEqual([...alpha].sort((a,b)=>a-b),[0,255]);assert(contact>40)
 return {width:64,height:80,opaque,bounds:[minx,miny,maxx,maxy],contactPixels:contact,colors:Object.fromEntries(colors)}
}
export async function makeTree(output){
 const target=resolve(output);mkdirSync(target,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Native quality old oak'})).result.id
  const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
  await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
  const {asset}=await go('asset.create',{name:recipe.name,width:recipe.width,height:recipe.height,category:'Nature props'}),assetId=asset.id
  const ids=[]
  for(const [i,layer] of recipe.layers.entries()){
    const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:layer.name})).layerId
    if(!i)await go('layer.update',{assetId,layerId,patch:{name:layer.name}})
    ids.push(layerId)
    for(let n=0;n<layer.strokes.length;n+=80) await go('workflow.batch',{steps:layer.strokes.slice(n,n+80).map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
  }
  await go('asset.update',{assetId,patch:{anchor:recipe.anchor,pivot:recipe.anchor,collision:recipe.collision,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','meadow','nature','quality-pilot'],description:'Original, editable hand-authored canopy planes and irregular fork.'}})
  const {data}=await go('render.preview',{assetId}),png=Buffer.from(data,'base64')
  const save=(name,b)=>writeFileSync(join(target,name),b)
  const old=readFileSync(join(root,'sample/nature-pro/tree.png')),beforeHash=hash(old)
  assert.equal(beforeHash,'bc1d546023aaeef0f4cea4f154aaaafb37d461edb3ca1bc5fb3ea28fdda17c43')
  save('old-oak.png',png)
  for(let i=0;i<ids.length;i++)save('layer-'+i+'.png',Buffer.from((await go('render.preview',{assetId,layerId:ids[i]})).data,'base64'))
  const archive=await go('editable_asset.export',{assetId})
  const preview=await go('editable_asset.preview',{data:archive.data});assert.equal(preview.data,data)
  const fresh=(await app.call('project.create',{name:'Restored old oak'})).result.id
  const version=(await app.call('workspace.inspect',{projectId:fresh})).version
  const restored=(await app.call('editable_asset.restore',{projectId:fresh,data:archive.data,fingerprint:preview.fingerprint,expectedVersion:version})).result.assetId
  assert.equal((await app.call('render.preview',{projectId:fresh,assetId:restored})).result.data,data)
  save('old-oak.sfasset.zip',Buffer.from(archive.data,'base64'))
  const project=await go('project.export_file');save('old-oak.spriteforge',Buffer.from(project.data,'base64'))
  const reopened=(await app.call('project.import_file',{data:project.data})).result.id
  assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,data)
  const proof=nativeProof(old,png);save('before-after-1x.png',proof);save('before-after-4x.png',enlarge(proof,4))
  const metrics={beforeSha256:beforeHash,candidateSha256:hash(png),exactRoundTrip:true,anchor:recipe.anchor,collision:recipe.collision,layerCount:ids.length,nativeOnly:true,baseline:stats(old),candidate:stats(png)}
  save('recipe.json',JSON.stringify(recipe,null,2)+'\n');save('metrics.json',JSON.stringify(metrics,null,2)+'\n')
  return metrics
 }finally{app.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(await makeTree(process.argv[2]||join(root,'sample/native-quality/tree')))
