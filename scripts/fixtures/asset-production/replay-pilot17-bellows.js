import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot17-bellows')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const projectId=(await app.call('project.create',{name:'Original blacksmith bellows material study'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={ink:'#3a3536',deep:'#583b35',woodD:'#72523c',wood:'#a27a50',woodL:'#bc9464',woodH:'#dcbb83',grain:'#8e6949',leatherD:'#553e3c',leather:'#80584a',leatherL:'#a3785c',leatherH:'#be9271',ironD:'#4b5157',iron:'#707a7c',ironL:'#a4aba5',ironH:'#c7c5ac',brass:'#bca06d',ground:'#788b60',shade:'#556b4e'}
const palette=Object.values(C),W=(n,b)=>writeFile(join(out,n),b)
const brush=()=>{let strokes=[];return {strokes,p:(c,points)=>strokes.push({kind:'polygon',filled:true,color:C[c],points}),r:(c,x,y,u,v)=>strokes.push({kind:'rectangle',filled:true,color:C[c],points:[[x,y],[u,v]]}),l:(c,...points)=>strokes.push({kind:'pencil',color:C[c],points})}}
async function layer(asset,i,name,draw){let layerId=i?(await go('layer.create',{assetId:asset.id,name})).layerId:asset.layers[0].id;if(!i)await go('layer.update',{assetId:asset.id,layerId,patch:{name}});let b=brush();draw(b);await go('workflow.batch',{steps:b.strokes.map(o=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,...o}}))});return layerId}
try{
 await go('style.update',{patch:{name:'Warm handmade blacksmith',palette,locked:true,tileSize:32,pixelScale:1,worldScale:1,perspective:'Three-quarter',lighting:'Upper left light'}})
 const asset=(await go('asset.create',{name:'Blacksmith bellows · original',width:56,height:44,category:'Native material studies'})).asset
 const id=asset.id
 await go('asset.update',{assetId:id,patch:{anchor:[28/56,35/44],pivot:[28/56,35/44],collision:{x:11,y:26,width:35,height:8},pixelScale:1,worldScale:1,tileSize:32}})
 await layer(asset,0,'Ground contact',b=>b.p('shade',[[5,33],[12,30],[35,29],[49,32],[53,35],[46,38],[17,38],[8,36]]))
 await layer(asset,1,'Lower oak frame',b=>{
   b.p('ink',[[11,22],[17,20],[38,22],[44,25],[46,29],[43,34],[18,35],[12,31]])
   b.p('woodD',[[13,24],[18,22],[37,24],[44,27],[43,31],[39,33],[19,33],[14,30]])
   b.l('woodL',[14,29],[18,32],[30,32]);b.l('wood',[32,32],[40,32],[43,30])
   b.p('ink',[[40,27],[49,30],[54,29],[54,33],[49,34],[43,31]])
   b.p('wood',[[43,28],[49,31],[53,30],[53,32],[49,33],[44,30]])
 })
 const leather=await layer(asset,2,'Leather folded chamber',b=>{
   b.p('deep',[[12,18],[20,15],[34,16],[42,18],[46,24],[44,29],[37,32],[19,31],[13,27],[11,23]])
   b.p('leather',[[14,19],[20,17],[34,18],[41,20],[43,25],[41,29],[36,30],[20,29],[15,26],[13,23]])
   b.p('leatherL',[[14,21],[20,19],[32,21],[41,22],[42,24],[36,24],[24,22],[15,23]])
   b.p('leatherD',[[14,24],[22,23],[34,25],[42,24],[42,26],[35,27],[22,25],[15,26]])
   b.p('leatherL',[[18,27],[26,26],[36,28],[41,27],[39,29],[34,29],[24,28],[19,29]])
   b.l('leatherH',[17,21],[21,20],[27,21]);b.l('leatherD',[26,30],[35,30],[40,28])
 })
 const wood=await layer(asset,3,'Upper oak board',b=>{
   b.p('ink',[[12,16],[18,12],[27,8],[37,8],[43,11],[46,15],[43,20],[36,23],[19,23],[12,20]])
   b.p('woodD',[[13,17],[18,13],[27,9],[36,9],[42,12],[44,15],[42,19],[35,21],[20,22],[14,19]])
   b.p('wood',[[14,16],[20,12],[28,9],[36,9],[41,12],[43,15],[39,18],[32,20],[20,20],[15,18]])
   b.l('woodL',[16,15],[22,12],[29,10],[36,10],[40,12])
   b.l('woodH',[23,12],[28,11],[32,11]);b.l('grain',[16,18],[22,19],[31,19],[37,18])
   b.p('ink',[[41,12],[47,10],[53,11],[54,14],[52,16],[46,15],[42,16]])
   b.p('woodD',[[43,13],[48,11],[52,12],[53,14],[51,15],[46,14],[43,15]])
   b.l('woodL',[47,12],[50,12],[52,13])
 })
 const iron=await layer(asset,4,'Iron nozzle and fasteners',b=>{
   b.p('ink',[[3,21],[11,16],[15,16],[18,19],[16,24],[9,27],[3,26],[2,23]])
   b.p('ironD',[[3,22],[11,18],[15,18],[16,20],[15,23],[9,25],[4,25]])
   b.p('iron',[[4,22],[11,19],[14,19],[14,21],[8,24],[4,24]])
   b.l('ironL',[4,22],[8,20],[12,19]);b.l('ironH',[5,22],[7,21])
   b.p('ironD',[[10,18],[12,17],[14,20],[13,24],[11,25],[10,22]])
   b.l('ironL',[11,19],[12,21],[11,23]);b.r('brass',20,16,21,17);b.l('ironD',[20,17],[21,17]);b.r('brass',36,14,37,15);b.l('ironD',[36,15],[37,15]);b.r('grain',40,15,41,16)
 })
 const preview=async()=>Buffer.from((await go('render.preview',{assetId:id})).data,'base64')
 const before=await preview();await W('bellows-before.png',before)
 // Author small sparse transparent native stamps, not a texture generator preset.
 const stamp=(await go('asset.create',{name:'Oak grain cluster brush · original',width:11,height:5,category:'Native brush sources'})).asset
 const sourceLayer=await layer(stamp,0,'Sparse grain',b=>{b.l('grain',[1,2],[4,2],[6,1]);b.l('woodL',[2,3],[5,2]);b.l('grain',[7,3],[9,3])})
 await W('grain-stamp.png',Buffer.from((await go('render.preview',{assetId:stamp.id})).data,'base64'))
 const leatherStamp=(await go('asset.create',{name:'Leather crease brush · original',width:7,height:3,category:'Native brush sources'})).asset
 const leatherSource=await layer(leatherStamp,0,'Short worn crease',b=>{b.l('leatherD',[0,2],[3,1],[5,1]);b.l('leatherH',[2,0],[4,0])})
 await W('leather-stamp.png',Buffer.from((await go('render.preview',{assetId:leatherStamp.id})).data,'base64'))
 await W('base.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 await W('base-ids.json',JSON.stringify({projectId,id,leather,wood,iron,sourceAssetId:stamp.id,sourceLayerId:sourceLayer,leatherSourceAssetId:leatherStamp.id,leatherSourceLayerId:leatherSource,colors:C},null,2))
 const canvas=bitmap(56,44);canvas.data.fill(Buffer.from(color(C.ground)));blit(canvas,decode(before));await W('bellows-before-3x.png',png(resize(canvas,168,132)))
 console.log({projectId,id,leather,wood,iron,sourceAssetId:stamp.id,sourceLayerId:sourceLayer})
}finally{app.close()}
