import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot12-undergrowth');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const source='sample/asset-production-pro/pilot10-quiet-materials/quiet-materials.spriteforge'
const bytes=await readFile(source),projectId=(await app.call('project.import_file',{data:bytes.toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={ground:'#647F57',groundDark:'#506F4F',deep:'#365B43',leafD:'#45694B',leaf:'#5B7D50',leafL:'#7C9765',leafH:'#9BB278',stalk:'#7D7C58',petalD:'#B49B57',petal:'#D2B86D',petalH:'#E7CD89',twig:'#796C53'}
const palette=[...new Set([...Object.values(C),'#68845A','#6E895D','#A68A6B','#94775C','#9D8163','#AF9272','#B69A78','#7D7C6B','#9A9180','#B1A18B'])]
const write=(n,data)=>writeFile(join(out,n),data)
const sha=b=>createHash('sha256').update(b).digest('hex')
const defs=[
 {slug:'woodland-fern',name:'Woodland fern',width:24,height:22,foot:[12,18],layers:[
 ['Contact shade',b=>{b.p('groundDark',[[7,17],[10,16],[17,16],[20,18],[17,20],[10,20],[6,19]])}],
 ['Rear fronds',b=>{
  b.p('deep',[[12,18],[10,13],[9,10],[5,7],[3,4],[4,3],[7,5],[9,5],[9,7],[12,8],[11,10],[13,12],[14,17]])
  b.p('leaf',[[11,15],[10,10],[7,7],[5,5],[8,6],[10,9],[12,12],[13,16]])
  b.p('deep',[[13,18],[14,12],[17,8],[20,6],[21,6],[20,9],[18,9],[19,11],[16,12],[16,15],[14,18]])
  b.p('leafD',[[14,15],[16,11],[18,8],[20,7],[18,10],[17,12],[15,15]])
 }],
 ['Fresh fronds',b=>{
  b.p('leafD',[[11,18],[8,15],[3,14],[2,11],[4,10],[7,11],[7,9],[10,11],[10,13],[13,15]])
  b.p('leafL',[[4,11],[6,11],[8,13],[11,15],[8,14],[5,13]])
  b.l('leafH',[3,11],[5,12],[7,12])
  b.p('leafD',[[12,18],[11,13],[12,9],[12,6],[14,2],[16,3],[15,6],[17,6],[15,9],[15,11],[13,14],[14,18]])
  b.p('leafL',[[12,12],[13,7],[14,4],[15,3],[14,8],[15,8],[13,12]])
  b.l('leafH',[14,4],[13,7])
  b.p('leafD',[[12,18],[16,13],[19,13],[22,15],[20,17],[17,15],[17,17],[15,17],[14,19]])
  b.p('leafL',[[15,16],[18,14],[20,14],[21,15],[18,15],[16,17]])
  b.p('leafD',[[12,18],[10,16],[8,16],[6,17],[4,18],[5,19],[8,18],[10,19],[12,20]])
  b.l('leafL',[6,17],[9,17],[12,19])
  b.l('stalk',[12,18],[12,16],[13,14])
 }]
 ]},
 {slug:'meadow-tuft',name:'Meadow tuft',width:20,height:18,foot:[10,14],layers:[
 ['Contact shade',b=>b.p('groundDark',[[5,13],[9,12],[14,12],[17,14],[14,16],[7,15]])],
 ['Blades',b=>{
  b.p('deep',[[10,15],[7,11],[4,8],[3,5],[5,6],[8,9],[9,11],[8,4],[10,2],[11,7],[11,11],[14,6],[17,5],[16,8],[13,11],[13,14]])
  b.p('leafD',[[7,14],[6,11],[2,9],[3,8],[6,9],[8,12],[10,13],[10,15]])
  b.p('leaf',[[9,13],[9,7],[10,4],[10,10],[11,13],[13,9],[15,7],[14,10],[13,13],[14,15],[10,15]])
  b.p('leafL',[[6,9],[7,10],[9,13],[7,12],[4,9]])
  b.l('leafL',[9,5],[10,8],[10,11]);b.l('leafH',[9,4],[9,6])
  b.l('leafL',[13,12],[15,8])
  b.p('leafD',[[12,14],[14,11],[17,10],[18,11],[15,12],[13,15]])
  b.l('leafL',[15,11],[17,10])
 }]
 ]},
 {slug:'woodland-wildflower',name:'Woodland yellow wildflowers',width:20,height:22,foot:[10,18],layers:[
 ['Contact shade',b=>b.p('groundDark',[[5,17],[8,16],[13,16],[16,18],[13,20],[7,20],[4,18]])],
 ['Stems and leaves',b=>{
  b.l('leafD',[10,18],[9,13],[7,7]);b.l('leafD',[11,18],[13,12],[14,8]);b.l('leaf',[10,17],[10,10],[11,4])
  b.p('leafD',[[9,16],[6,14],[4,11],[6,11],[9,13],[10,16]])
  b.p('leafL',[[5,11],[7,12],[9,14],[7,14]])
  b.p('leafD',[[11,17],[13,14],[16,12],[18,12],[16,15],[13,16]])
  b.p('leafL',[[13,15],[15,13],[17,12],[16,14]])
  b.p('leafD',[[10,12],[7,10],[7,9],[10,10],[11,13]])
  b.l('leafL',[8,10],[10,11])
 }],
 ['Flowers',b=>{
  b.p('petalD',[[8,3],[10,2],[12,2],[13,4],[13,6],[11,7],[9,6],[8,5]])
  b.p('petal',[[9,3],[11,3],[12,4],[12,5],[10,6],[9,5]])
  b.l('petalH',[9,3],[10,3]);b.l('petalD',[11,5],[11,5])
  b.p('petalD',[[4,6],[6,4],[8,5],[9,7],[7,9],[5,8],[4,7]])
  b.p('petal',[[5,6],[6,5],[8,6],[7,8],[5,7]])
  b.l('petalH',[5,6],[6,5])
  b.p('petalD',[[12,8],[14,6],[16,7],[17,9],[15,11],[13,10],[12,9]])
  b.p('petal',[[13,8],[14,7],[16,8],[15,10],[13,9]])
  b.l('petalH',[13,8],[14,7])
 }]
 ]},
 {slug:'woodland-bush',name:'Low woodland bush',width:30,height:24,foot:[15,20],collision:{x:9,y:17,width:12,height:6},layers:[
 ['Contact shade',b=>b.p('groundDark',[[4,17],[12,16],[21,17],[27,20],[25,22],[13,22],[5,21],[3,19]])],
 ['Low foliage mass',b=>{
  b.p('deep',[[3,14],[4,10],[7,10],[7,7],[10,4],[15,4],[17,6],[20,4],[24,6],[24,9],[27,10],[28,14],[27,18],[23,20],[18,20],[16,21],[10,20],[6,19],[3,17]])
  b.p('leafD',[[4,13],[7,12],[6,9],[9,6],[12,5],[16,7],[19,6],[22,6],[24,10],[26,11],[27,15],[25,17],[22,19],[16,19],[13,20],[8,18],[5,17]])
  b.p('leaf',[[5,12],[7,10],[9,11],[8,8],[11,6],[14,6],[17,8],[16,10],[13,11],[12,14],[8,15],[6,14]])
  b.p('leaf',[[17,9],[19,7],[22,7],[24,10],[23,12],[25,13],[24,15],[20,17],[17,15],[15,12]])
  b.p('leafD',[[7,16],[11,14],[15,15],[17,17],[15,19],[11,19],[8,18]])
  b.p('leaf',[[9,15],[12,14],[14,15],[15,17],[12,18],[9,17]])
 }],
 ['Directional leaf planes',b=>{
  b.p('leafL',[[8,10],[9,8],[11,7],[13,7],[15,8],[13,9],[11,10],[10,12]])
  b.p('leafL',[[17,9],[20,8],[22,9],[21,11],[19,11],[18,13],[16,12]])
  b.p('leafL',[[7,13],[9,12],[11,13],[10,14],[8,14]])
  b.p('leafL',[[10,15],[12,15],[14,16],[12,17],[10,17]])
  b.l('leafH',[10,8],[11,7],[12,7]);b.l('leafH',[18,9],[20,8])
  b.l('leafD',[20,14],[21,16],[24,14]);b.l('twig',[14,20],[15,19],[16,20])
 }]
 ]}
]
const brush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const rows=[]
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 for(const spec of defs){
  const {asset}=await go('asset.create',{name:spec.name,width:spec.width,height:spec.height,category:'Woodland undergrowth'}),assetId=asset.id
  const normalized=[spec.foot[0]/spec.width,spec.foot[1]/spec.height],record={slug:spec.slug,name:spec.name,width:spec.width,height:spec.height,foot:spec.foot,collision:spec.collision??null,assetId,operations:[]}
  await go('asset.update',{assetId,patch:{anchor:normalized,pivot:normalized,...(spec.collision?{collision:spec.collision}:{}),tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','woodland','undergrowth'],description:'Original editable native pixel undergrowth. Selective outlines and upper-left lighting; 32px logical tile.'}})
  for(const [i,[lname,fn]] of spec.layers.entries()){
   const layerId=i?(await go('layer.create',{assetId,name:lname})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId,layerId,patch:{name:lname}})
   const b=brush();fn(b);await go('workflow.batch',{steps:b.ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))});record.operations.push({name:lname,strokes:b.ops})
  }
  const {data}=await go('render.preview',{assetId}),pngBytes=Buffer.from(data,'base64'),im=decode(pngBytes),allowed=new Set(palette.map(v=>v.slice(1).toLowerCase()))
  let n=0,minX=im.w,minY=im.h,maxX=-1,maxY=-1
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const i=(y*im.w+x)*4,a=im.data[i+3];assert.ok(a===0||a===255)
   if(a){assert.ok(allowed.has(im.data.subarray(i,i+3).toString('hex')));n++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  }
  assert.ok(n>20&&minX>0&&minY>0&&maxX<im.w-1&&maxY<im.h-1)
  const info=(await go('asset.inspect',{assetId})).asset;assert.deepEqual(info.pivot,normalized);assert.deepEqual(info.anchor,normalized);if(spec.collision)assert.deepEqual(info.collision,spec.collision)
  const archive=await go('editable_asset.export',{assetId}),preview=await go('editable_asset.preview',{data:archive.data});assert.equal(preview.data,data)
  const pid=(await app.call('project.create',{name:'Restore '+spec.slug})).result.id,restored=(await app.call('editable_asset.restore',{projectId:pid,data:archive.data,fingerprint:preview.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})).result
  assert.equal((await app.call('render.preview',{projectId:pid,assetId:restored.assetId})).result.data,data)
  await write(spec.slug+'.png',pngBytes);await write(spec.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  rows.push({...record,im,data,hash:sha(pngBytes),opaquePixels:n,bounds:[minX,minY,maxX,maxY],archiveRestoresExactly:true})
 }
 // Scene comparison at true native scale; route-sized quiet foreground and no dense scatter.
 const existing=(await go('workspace.inspect')).assets,byName=new Map(existing.map(a=>[a.name,a]))
 console.log('assets',existing.map(a=>a.name))
 const quiet=existing.filter(a=>a.name.toLowerCase().includes('meadow')&&a.width===32)
 assert.ok(quiet.length>=3)
 const background=decode(Buffer.from((await go('render.preview',{assetId:quiet[0].id})).data,'base64'))
 const sheet=bitmap(160,32)
 for(const [i,r] of rows.entries()){blit(sheet,background,i*40,0);blit(sheet,r.im,i*40+4+Math.floor((32-r.im.w)/2),26-r.foot[1])}
 await write('undergrowth-sheet-native.png',png(sheet));await write('undergrowth-sheet-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 const mapId=(await go('tileset.save',{name:'Woodland uneven clearing',grid:Array.from({length:10},()=> '00000000000000'),baseTiles:{foregroundAssetId:existing.find(a=>a.width===32&&a.name.toLowerCase().includes('track')).id,backgroundAssetId:quiet[0].id,backgroundVariantAssetIds:quiet.slice(1).map(a=>a.id),variants:true}})).assetId
 const placements=[[0,76,62],[1,99,75],[0,85,82],[1,113,88],[2,117,65],[3,171,56],[0,181,67],[1,193,79],[2,218,111],[1,205,116],[1,231,124],[3,320,98],[0,335,111],[1,308,114],[2,74,241],[0,90,252],[3,278,241],[1,259,257],[0,292,260],[2,312,247]]
 const scene={mapId,spawn:[7,5],blocked:[],props:placements.map(([i,x,y])=>{const r=rows[i];return {assetId:r.assetId,x,y,anchor:r.foot,...(r.collision?{collisionFootprints:[{dx:r.collision.x+r.collision.width/2-r.foot[0],dy:r.collision.y+r.collision.height/2-r.foot[1],width:r.collision.width,height:r.collision.height}]}:{})}})}
 const composed=await go('scene.stage.preview',{scene});await write('undergrowth-clearing-native.png',Buffer.from(composed.data,'base64'))
 const stage=await app.call('scene.stage.preview',{projectId,scene}),saved=await go('scene.stage.save',{scene,name:'Woodland undergrowth native clearing',expectedVersion:stage.version})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,composed.data)
 const file=(await go('project.export_file')).data;await write('woodland-undergrowth.spriteforge',Buffer.from(file,'base64'))
 const restored=(await app.call('project.import_file',{data:file})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:restored,assetId:saved.assetId})).result.data,composed.data)
 assert.deepEqual(await readFile(source),bytes)
 const variants=new Set(rows.map(r=>r.hash));assert.equal(variants.size,4)
 await write('undergrowth-proof.json',JSON.stringify({source,palette,items:rows.map(({im,data,...r})=>r),scene,savedId:saved.assetId,resolution:[448,320],portableRestoreExact:true},null,2))
 console.log(rows.map(r=>({slug:r.slug,opaque:r.opaquePixels,bounds:r.bounds,pivot:r.foot,hash:r.hash})))
}finally{app.close()}
