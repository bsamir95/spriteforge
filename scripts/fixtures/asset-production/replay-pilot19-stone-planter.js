import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot19-planter')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Carved garden planter native relief study'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result,W=(n,b)=>writeFile(join(out,n),b)
const C={outline:'#41443f',stoneD:'#66675d',stone:'#89897b',stoneL:'#a9a89a',stoneH:'#cac6ac',side:'#76776c',ground:'#7c8b61',shadow:'#4d5942',soil:'#66503a',greenD:'#415940',green:'#698151',greenL:'#98aa66',flower:'#bf8b61',cream:'#dec19a'}
const ramp=[C.outline,C.stoneD,C.stone,C.stoneL,C.stoneH]
const brush=()=>{const strokes=[];return{strokes,p:(c,points)=>strokes.push({kind:'polygon',filled:true,color:C[c]??c,points}),r:(c,x,y,u,v)=>strokes.push({kind:'rectangle',filled:true,color:C[c]??c,points:[[x,y],[u,v]]}),l:(c,...points)=>strokes.push({kind:'pencil',color:C[c]??c,points})}}
async function layer(asset,i,name,draw){const layerId=i?(await go('layer.create',{assetId:asset.id,name})).layerId:asset.layers[0].id;if(!i)await go('layer.update',{assetId:asset.id,layerId,patch:{name}});const b=brush();draw(b);await go('workflow.batch',{steps:b.strokes.map(o=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,...o}}))});return layerId}
try{
 // The imported guide itself is independent of project art palette. Here we
 // author it with native tools while unlocked, then lock the artwork palette.
 await go('style.update',{patch:{name:'Warm muted stone garden',locked:false,palette:Object.values(C),pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter',lighting:'Upper left light'}})
 const asset=(await go('asset.create',{name:'Carved stone garden planter',width:40,height:38,category:'Relief studies'})).asset
 const assetId=asset.id
 await go('asset.update',{assetId,patch:{pivot:[20/40,32/38],anchor:[20/40,32/38],collision:{x:6,y:23,width:27,height:10},pixelScale:1,worldScale:32,tileSize:32}})
 await layer(asset,0,'Ground contact',b=>b.p('shadow',[[3,30],[10,28],[28,28],[37,31],[31,34],[12,35],[4,33]]))
 const stone=await layer(asset,1,'Stone wall and carved panel',b=>{
  b.p('outline',[[6,14],[12,9],[32,9],[36,14],[34,26],[31,32],[9,33],[5,29]])
  b.p('stoneD',[[7,15],[13,11],[31,11],[34,15],[32,26],[31,30],[10,31],[7,28]])
  b.p('stone',[[8,16],[12,13],[28,13],[30,16],[29,28],[10,29],[8,27]])
  b.p('side',[[30,16],[33,14],[33,25],[31,30],[29,29]])
  b.l('stoneL',[9,17],[9,27],[11,29]);b.l('stoneD',[12,30],[27,30],[29,28])
  b.p('stoneL',[[7,13],[12,10],[31,10],[34,14],[29,17],[8,17]])
  b.p('outline',[[10,13],[14,11],[29,11],[31,13],[28,15],[12,15]])
  b.p('soil',[[12,13],[15,12],[28,12],[29,13],[27,14],[14,14]])
  b.l('stoneH',[8,13],[12,11],[25,11]);b.l('stoneH',[8,15],[11,16],[23,16]);b.l('stoneD',[24,16],[30,16],[33,14])
 })
 await layer(asset,2,'Garden leaves and flowers',b=>{
  b.l('greenD',[15,13],[13,8],[9,6]);b.p('greenD',[[8,4],[13,5],[16,9],[12,10],[9,8]])
  b.p('green',[[9,5],[13,6],[14,8],[12,9],[9,7]]);b.l('greenL',[9,5],[12,6])
  b.l('greenD',[20,13],[19,5],[20,2]);b.p('green',[[18,5],[20,3],[22,6],[21,8],[19,9]])
  b.l('greenL',[20,4],[20,6]);b.l('greenD',[25,14],[26,8],[30,4]);b.p('green',[[28,4],[32,3],[33,5],[30,9],[27,9]])
  b.l('greenL',[29,5],[31,4]);b.p('flower',[[19,1],[21,1],[23,3],[21,5],[19,5],[17,3]]);b.r('cream',19,2,20,3)
 })
 const guide=(await go('asset.create',{name:'Authored grayscale leaf relief height guide',width:40,height:38,category:'Height guides'})).asset
 const guideLayerId=await layer(guide,0,'Gray height — raised leaf',b=>{
  // Flat wall followed by a deliberately authored 3-step relief profile.
  // No silhouette is inferred; white represents high relief, gray is flat.
  b.p('#808080',[[8,16],[12,13],[28,13],[30,16],[29,28],[10,29],[8,27]])
  b.p('#969696',[[13,23],[16,20],[20,18],[25,18],[26,19],[25,23],[21,26],[17,27],[14,25]])
  b.p('#b0b0b0',[[15,23],[18,20],[21,19],[24,19],[24,22],[21,25],[18,25]])
  b.p('#c8c8c8',[[17,23],[20,20],[23,20],[22,23],[20,24],[18,24]])
  b.l('#949494',[13,27],[16,25],[17,24])
 })
 await go('style.update',{patch:{locked:true,palette:Object.values(C)}})
 const pngOf=async(id)=>(await go('render.preview',{assetId:id})).data
 await W('planter-before.png',Buffer.from(await pngOf(assetId),'base64'));await W('height-guide.png',Buffer.from(await pngOf(guide.id),'base64'))
 await W('base.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 await W('base-ids.json',JSON.stringify({assetId,layerId:stone,guideAssetId:guide.id,guideLayerId,colors:C,ramp},null,2))
 const before=decode(Buffer.from(await pngOf(assetId),'base64')),board=bitmap(40,38);board.data.fill(Buffer.from(color(C.ground)));blit(board,before);await W('planter-before-3x.png',png(resize(board,120,114)))
 console.log({assetId,layerId:stone,guideAssetId:guide.id,guideLayerId})
}finally{app.close()}
