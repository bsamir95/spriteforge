import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const warmSide=process.argv.includes('--warm-side')
const out=resolve(process.argv[2]||'sample/asset-production-pro/pilot17-native');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native material brush studies'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const recipes={}, proof={}
async function blank(key,name,w,h,names,anchor,collision){
 const {asset}=await go('asset.create',{name,width:w,height:h,category:'Material studies'});const assetId=asset.id,layers=[]
 for(let i=0;i<names.length;i++){
  const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:names[i]})).layerId
  if(i===0)await go('layer.update',{assetId,layerId,patch:{name:names[i]}})
  layers.push({name:names[i],id:layerId})
 }
 await go('asset.update',{assetId,patch:{pivot:anchor,anchor,...(collision?{collision}:{}),tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','material-study'],description:'Original native SDK drawing from blank; no imported pixels.'}})
 const recipe=recipes[key]={name,width:w,height:h,layers:names,commands:[]}
 proof[key]={assetId,layers,width:w,height:h,pivot:anchor,collision:collision??null}
 const ops=[],p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points}),l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points}),r=(ink,x,y,ww,hh)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+ww-1,y+hh-1]]})
 async function flush(i){recipe.commands.push({layer:names[i],strokes:structuredClone(ops)});for(let s=0;s<ops.length;s+=65)await go('workflow.batch',{steps:ops.slice(s,s+65).map(o=>({tool:'draw.stroke',args:{assetId,layerId:layers[i].id,...o}}))});ops.length=0}
 async function preview(suffix='base',layerId){const p=(await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data;writeFileSync(join(out,key+'-'+suffix+'.png'),Buffer.from(p,'base64'));return p}
 return {p,l,r,flush,preview,assetId,layers}
}
// Stone with broad clean front for texture/mask; glyph separate and notch in silhouette.
const stone=await blank('marker','Carved stone waymarker',48,56,['Ground shadow','Stone silhouette and planes','Engraved direction mark','Moss at base'],[.5,48/56],{x:10,y:42,width:30,height:9})
{
const {p,l,r,flush}=stone
p('green0',[[7,45],[15,42],[31,43],[40,44],[45,47],[43,51],[31,52],[14,51],[7,49]])
p('shadow',[[12,46],[18,44],[30,45],[38,46],[40,48],[30,50],[15,49]])
await flush(0)
p('outline',[[10,43],[9,16],[11,12],[15,9],[18,9],[20,5],[27,5],[30,8],[33,8],[38,12],[41,17],[40,43],[37,48],[29,50],[12,49],[8,47]])
p('stone0',[[11,43],[10,16],[12,12],[16,10],[19,10],[21,6],[27,6],[30,9],[33,9],[37,12],[40,17],[39,43],[36,47],[29,49],[12,48],[9,47]])
// Right face recedes, cap remains lighter.
p('stone1',[[31,11],[36,12],[39,17],[38,42],[35,46],[30,48],[30,16]])
p('stone2',[[11,17],[15,13],[20,12],[28,12],[31,15],[30,43],[28,47],[13,46],[12,43]])
p('stone3',[[12,17],[16,13],[21,13],[28,13],[29,16],[28,42],[26,45],[14,45],[13,41]])
p('stone4',[[12,14],[16,10],[20,10],[22,7],[27,7],[30,10],[33,10],[36,13],[31,15],[26,14],[20,13],[15,15]])
l('stone1',[31,19],[31,32],[30,43]); l('stone2',[34,18],[36,22],[37,28])
p('stone1',[[10,44],[15,43],[18,45],[24,45],[29,43],[33,44],[29,47],[14,48],[10,47]])
await flush(1)
// recessed weathered way arrow, its protected semantic layer must not receive stamp.
p('stone1',[[16,23],[21,19],[25,23],[23,23],[23,30],[26,30],[24,34],[17,34],[15,30],[19,30],[19,23]])
p('stone0',[[17,23],[21,20],[24,23],[22,23],[22,31],[24,31],[23,33],[18,33],[17,31],[20,31],[20,23]])
l('stone4',[16,24],[16,29]);l('stone4',[18,35],[23,35])
r('stone2',16,39,3,1);r('stone2',21,39,5,1)
await flush(2)
// Moss inset at base; no checkerboard.
p('green0',[[10,44],[14,43],[17,45],[20,44],[23,46],[19,48],[13,48],[10,47]])
p('green1',[[11,44],[14,44],[17,46],[19,45],[21,46],[18,47],[13,47]])
l('green2',[12,45],[14,44],[16,45])
p('green0',[[29,46],[33,44],[36,45],[40,45],[39,48],[35,49],[31,48]])
p('green1',[[31,46],[34,45],[36,46],[38,46],[36,48],[33,48]])
l('green2',[34,45],[35,45])
await flush(3)
}
await stone.preview()
const cloth=await blank('shelter','Weathered canvas field shelter',64,56,['Ground shadow','Timber stakes','Rear cloth side and entry','Canvas front planes','Ropes and hems'],[.5,48/56],{x:6,y:35,width:52,height:15})
{
const {p,l,r,flush}=cloth
p('green0',[[4,41],[15,37],[28,38],[47,39],[58,43],[61,47],[55,51],[38,52],[19,51],[5,48]])
p('shadow',[[9,43],[18,40],[28,41],[45,42],[56,45],[55,48],[36,49],[16,48],[8,46]])
await flush(0)
p('outline',[[29,11],[32,9],[34,11],[34,43],[31,45],[29,43]])
p('wood1',[[30,11],[32,10],[33,12],[33,42],[31,44],[30,42]])
l('wood3',[31,12],[31,39])
p('outline',[[5,40],[8,38],[10,39],[11,47],[9,50],[6,49]])
p('wood1',[[6,40],[8,39],[9,40],[10,47],[8,49],[7,48]])
p('outline',[[55,37],[58,35],[60,37],[59,46],[56,47],[54,44]])
p('wood1',[[56,37],[58,36],[59,37],[58,45],[56,46],[55,44]])
await flush(1)
// Broad shaded rear slope, black entry recessed; cloth and wood independent.
p('outline',[[7,35],[28,12],[32,8],[44,12],[58,32],[61,39],[57,45],[46,46],[39,48],[9,47],[4,43]])
p('wood0',[[8,35],[29,13],[32,9],[43,13],[57,32],[60,39],[56,44],[46,45],[39,47],[9,46],[5,43]])
p(warmSide?'wood0':'stone1',[[32,10],[43,14],[56,32],[59,38],[55,43],[46,44],[39,45],[39,33]])
p(warmSide?'wood1':'stone2',[[33,11],[43,15],[54,32],[57,39],[54,42],[46,43],[41,43],[40,32]])
if(warmSide){
 // Broad tension plane from ridge to right hem, tapered across the cloth.
 p('wood2',[[35,13],[39,15],[45,25],[51,35],[53,39],[49,41],[44,32],[40,23]])
 p('wood1',[[40,16],[43,16],[47,23],[52,31],[56,39],[54,40],[49,32],[44,24]])
 l('wood3',[36,15],[38,19],[40,22]);l('wood0',[48,28],[52,35],[54,40])
}
// entrance opens in front gable, dark inner floor and a far support.
p('outline',[[18,43],[29,19],[31,16],[33,21],[42,43],[39,47],[20,46]])
p('shadow',[[20,42],[29,21],[31,18],[33,22],[40,42],[38,45],[21,45]])
p('wood0',[[21,43],[29,26],[31,23],[33,28],[38,43],[33,44],[24,44]])
p('outline',[[22,41],[29,27],[31,24],[33,28],[37,41],[31,42]])
l('wood2',[25,43],[31,43],[35,43])
await flush(2)
// Front cloth left and right gable margins: large tensioned folds taper to hem.
p('wood0',[[6,39],[28,13],[32,9],[38,22],[46,41],[41,43],[34,25],[31,20],[20,44],[9,45],[5,43]])
p('wood3',[[7,39],[28,14],[31,11],[35,20],[40,30],[44,40],[41,42],[34,24],[31,19],[19,43],[10,44],[6,42]])
p('wood4',[[9,38],[27,17],[28,19],[24,28],[19,39],[13,42],[9,42],[7,41]])
p('wood2',[[30,13],[32,13],[36,21],[42,35],[43,39],[41,40],[35,25],[32,20],[30,18]])
p('wood3',[[35,21],[36,23],[42,36],[43,38],[42,38],[38,29]])
// long angled folds restrained; preserve open triangle.
p('wood2',[[9,41],[13,39],[17,33],[19,32],[17,38],[15,43],[10,44]])
l('wood4',[12,37],[17,31],[22,24]);l('gold1',[29,15],[30,13])
await flush(3)
// Rolled hem, rope distinct, no stamp crosses.
l('wood0',[5,43],[9,46],[18,45]);l('wood2',[7,43],[10,44],[15,44])
l('wood0',[40,43],[46,45],[54,44],[58,41]);l('wood2',[46,43],[53,42])
l('wood4',[12,34],[8,44],[8,47]);l('wood2',[13,34],[9,43])
l('wood3',[51,28],[57,40],[57,44]);l('wood0',[52,29],[58,40])
l('wood4',[30,15],[31,12]);l('wood0',[31,11],[43,15])
await flush(4)
}
await cloth.preview()
// stamps are separate native SDK artworks with transparent surrounding pixels.
// Each has sparse clusters, not noise. Stamp palette remains project colours.
const sm=await blank('stone-stamp','Sparse stone weathering stamp',13,11,['Stone cluster'],[.5,.5],null)
{
const {p,l,r,flush}=sm
p('stone2',[[2,2],[5,2],[6,3],[4,4],[2,4]])
l('stone4',[2,1],[4,1]);l('stone2',[8,6],[10,6],[11,7]);l('stone4',[9,5],[10,5])
r('stone2',1,8,2,1);l('stone4',[4,9],[5,9]);await flush(0)
}
await sm.preview()
const cm=await blank('cloth-stamp','Sparse canvas weave stamp',13,11,['Woven cluster'],[.5,.5],null)
{
const {p,l,r,flush}=cm
l('wood2',[2,3],[4,3],[5,4]);l('wood4',[1,2],[3,2]);l('wood2',[7,7],[10,7]);l('wood4',[8,6],[10,6])
l('wood2',[3,8],[4,8]);l('wood4',[5,9],[6,9]);await flush(0)
}
await cm.preview()
for(const [k,v] of Object.entries(proof)){
 const a=(await go('asset.inspect',{assetId:v.assetId})).asset;v.source=a.source;v.strokes=recipes[k].commands.reduce((n,l)=>n+l.strokes.length,0)
 const archive=(await go('editable_asset.export',{assetId:v.assetId})).data;writeFileSync(join(out,k+'.sfasset.zip'),Buffer.from(archive,'base64'))
}
const exported=(await go('project.export_file')).data
writeFileSync(join(out,'material-studies.spriteforge'),Buffer.from(exported,'base64'))
const reopened=(await app.call('project.import_file',{data:exported})).result.id
for(const [k,v] of Object.entries(proof))assert.equal((await app.call('render.preview',{projectId:reopened,assetId:v.assetId})).result.data,(await go('render.preview',{assetId:v.assetId})).data)
writeFileSync(join(out,'recipes.json'),JSON.stringify(recipes,null,2));writeFileSync(join(out,'proof.json'),JSON.stringify({projectId,exactReopen:true,assets:proof},null,2));app.close()
