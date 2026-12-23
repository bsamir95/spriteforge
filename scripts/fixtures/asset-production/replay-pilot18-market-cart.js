import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot18-market-cart');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const projectId=(await app.call('project.create',{name:'Original market handcart drawing'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const rev=async()=>(await app.call('workspace.inspect',{projectId})).version
const C={ink:'#3d3737',black:'#302e32',shadow:'#4d5942',ground:'#7c8b61',woodD:'#624a39',wood:'#8d6849',woodL:'#b58c5e',woodH:'#d9b07a',grain:'#79563f',clothD:'#7a5145',cloth:'#ac7053',clothL:'#cb9264',clothH:'#e2b77f',linen:'#e5ca9a',linenD:'#b3946d',ironD:'#4c5354',iron:'#737d77',ironL:'#a6ad97',brass:'#c2a670',potD:'#754b40',pot:'#b36f51',leafD:'#395946',leaf:'#64804b',leafL:'#a0ac70'}
const palette=Object.values(C),W=(n,b)=>writeFile(join(out,n),b)
const brush=()=>{const strokes=[];return{strokes,p:(c,points)=>strokes.push({kind:'polygon',filled:true,color:C[c],points}),r:(c,x,y,u,v)=>strokes.push({kind:'rectangle',filled:true,color:C[c],points:[[x,y],[u,v]]}),l:(c,...points)=>strokes.push({kind:'pencil',color:C[c],points}),e:(c,x,y,u,v)=>strokes.push({kind:'ellipse',filled:true,color:C[c],points:[[x,y],[u,v]]})}}
async function layer(asset,i,name,draw){const layerId=i?(await go('layer.create',{assetId:asset.id,name})).layerId:asset.layers[0].id;if(!i)await go('layer.update',{assetId:asset.id,layerId,patch:{name}});const b=brush();draw(b);await go('workflow.batch',{steps:b.strokes.map(o=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,...o}}))});return layerId}
try{
 await go('style.update',{patch:{name:'Quiet warm market',palette,locked:true,pixelScale:1,worldScale:1,tileSize:32,perspective:'Three-quarter',lighting:'Upper left light'}})
 const asset=(await go('asset.create',{name:'Canopied village handcart',width:76,height:60,category:'Original native drawing'})).asset
 const assetId=asset.id
 await go('asset.update',{assetId,patch:{pivot:[36/76,50/60],anchor:[36/76,50/60],collision:{x:9,y:33,width:56,height:14},pixelScale:1,worldScale:1,tileSize:32}})
 await layer(asset,0,'Contact shadow',b=>b.p('shadow',[[3,49],[15,44],[41,42],[65,45],[72,49],[66,53],[51,56],[19,55],[6,53]]))
 await layer(asset,1,'Far wheel and axle',b=>{
  b.e('black',49,31,66,49);b.e('ironD',50,32,65,48);b.e('woodD',52,34,63,46);b.e('black',55,36,61,44)
  b.l('wood',[58,35],[58,45]);b.l('wood',[53,40],[62,40]);b.e('iron',56,38,60,42)
  b.p('black',[[18,37],[58,34],[60,38],[21,42]]);b.l('ironD',[22,38],[56,35])
 })
 const base=await layer(asset,2,'Oak cart body',b=>{
  b.p('ink',[[8,25],[39,22],[65,30],[65,38],[56,47],[13,44],[8,37]])
  b.p('woodD',[[9,27],[39,24],[64,31],[63,38],[55,45],[14,43],[9,36]])
  // Front-facing side and angled nose.
  b.p('wood',[[10,28],[45,27],[55,32],[55,42],[14,40],[10,35]])
  b.p('woodD',[[56,31],[63,31],[62,37],[56,42]])
  b.p('woodL',[[9,26],[39,23],[65,30],[55,33],[12,32]])
  b.p('woodD',[[13,28],[39,25],[59,30],[54,31],[16,30]])
  b.l('woodH',[10,27],[39,24],[46,26]);b.l('woodL',[12,33],[53,34]);b.l('grain',[14,36],[53,37]);b.l('woodL',[15,39],[53,40])
  b.l('ink',[12,41],[55,44]);b.l('woodD',[56,36],[62,32])
  // Pull handles at far right; dark metal rivet and warm top.
  b.p('ink',[[57,41],[72,39],[74,41],[73,44],[56,45]])
  b.p('woodD',[[58,42],[72,40],[73,41],[72,43],[58,44]]);b.l('woodL',[63,41],[70,40])
  b.r('ironD',58,38,59,41);b.l('ironL',[58,38],[58,40])
 })
 await layer(asset,3,'Crates and pottery',b=>{
  b.p('ink',[[15,24],[28,23],[34,27],[34,32],[19,33],[15,30]])
  b.p('wood',[[16,25],[28,24],[32,27],[31,30],[19,31],[16,29]])
  b.l('woodL',[18,25],[28,25],[31,27]);b.l('woodD',[20,28],[30,28]);b.l('woodH',[18,26],[18,29])
  b.e('potD',38,24,50,32);b.e('pot',39,24,48,31);b.l('clothL',[41,25],[40,27],[42,29]);b.e('potD',40,22,47,26);b.l('linenD',[41,23],[46,23])
  b.p('leafD',[[46,23],[47,19],[50,20],[51,17],[54,19],[54,23],[52,25],[49,24]])
  b.l('leaf',[47,22],[50,21],[53,19]);b.l('leafL',[50,20],[52,19])
 })
 await layer(asset,4,'Near wheel',b=>{
  b.e('black',13,34,35,56);b.e('ironD',14,35,34,55);b.e('woodD',16,37,32,53);b.e('black',18,39,30,51)
  b.l('wood',[24,38],[24,52]);b.l('wood',[17,45],[31,45]);b.l('wood',[19,40],[29,50]);b.l('wood',[29,40],[19,50]);b.e('ironD',21,42,27,48);b.e('iron',22,43,26,47)
  b.l('ironL',[15,40],[16,38],[20,36]);b.l('woodL',[18,39],[21,37]);b.l('ironL',[22,43],[24,43]);b.l('ironD',[31,50],[28,53],[24,54])
 })
 await layer(asset,5,'Canopy supports',b=>{
  b.p('black',[[11,12],[14,12],[15,32],[12,34],[11,32]])
  b.l('woodL',[12,14],[13,30]);b.p('ink',[[53,14],[56,15],[56,32],[54,34],[53,32]])
  b.l('woodL',[54,16],[54,30]);b.l('woodD',[13,31],[13,33])
  b.p('ink',[[39,9],[42,10],[43,27],[41,28],[39,26]]);b.l('wood',[40,12],[41,25])
 })
 const source=(await go('asset.create',{name:'Hand-drawn warm oak grain source',width:9,height:5,category:'Native brush sources'})).asset
 const stampId=await layer(source,0,'Sparse horizontal grain',b=>{b.l('grain',[0,2],[3,2],[5,1]);b.l('woodL',[1,3],[4,2]);b.l('grain',[6,3],[8,3])})
 await W('base.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 await W('base-ids.json',JSON.stringify({projectId,assetId,base,sourceAssetId:source.id,sourceLayerId:stampId,colors:C},null,2))
 const before=decode(Buffer.from((await go('render.preview',{assetId})).data,'base64'));await W('cart-base.png',png(before))
 const board=bitmap(76,60);board.data.fill(Buffer.from(color(C.ground)));blit(board,before);await W('cart-base-3x.png',png(resize(board,228,180)))
 console.log({assetId,base,sourceAssetId:source.id,sourceLayerId:stampId})
}finally{app.close()}
