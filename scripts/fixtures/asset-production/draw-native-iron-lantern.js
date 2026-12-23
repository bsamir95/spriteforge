import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]||'sample/asset-production-pro/pilot18-lantern');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Original native cast-iron hanging lantern'})).result.id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const name='Cast iron hanging street lantern',width=56,height=64
const {asset}=await go('asset.create',{name,width,height,category:'Town props'})
const assetId=asset.id, names=['Wall plate and swan neck','Lantern suspension ring','Warm glass facets','Iron roof curve','Iron roof highlights','Open iron frame','Base and finial']
const layers=[]
for(let i=0;i<names.length;i++){
 const lid=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:names[i]})).layerId
 if(i===0)await go('layer.update',{assetId,layerId:lid,patch:{name:names[i]}})
 layers.push({name:names[i],id:lid})
}
await go('asset.update',{assetId,patch:{pivot:[42/width,10/height],anchor:[42/width,10/height],tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','lantern','detail-study'],description:'An original detail-scale wall-hung lantern, metal and tinted glass. Anchor is suspension fixture; not a world-scale freestanding prop.'}})
const recipe={name,width,height,layers:names,strokes:[],paths:[]}
const ops=[]
const p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points})
const l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points})
const r=(ink,x,y,w,h)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+w-1,y+h-1]]})
async function flush(i){recipe.strokes.push({layer:names[i],strokes:structuredClone(ops)});for(let s=0;s<ops.length;s+=70)await go('workflow.batch',{steps:ops.slice(s,s+70).map(o=>({tool:'draw.stroke',args:{assetId,layerId:layers[i].id,...o}}))});ops.length=0}
async function path(i,contours,fill,stroke){const args={assetId,layerId:layers[i].id,contours,...(fill?{fill:C[fill]}:{}),...(stroke?{stroke:{color:C[stroke[0]],startWidth:stroke[1],endWidth:stroke[2]}}:{})}
 const pre=await call('draw.native_path_preview',args);await call('draw.native_path',{...args,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
 assert.equal((await go('render.preview',{assetId})).data,pre.result.data)
 recipe.paths.push({layer:names[i],contours,fill,stroke,changedPixels:pre.result.changedPixels})
}
const line=to=>({kind:'line',to}),quad=(control,to)=>({kind:'quadratic',control,to}),cubic=(control1,control2,to)=>({kind:'cubic',control1,control2,to})
const closed=(start,segments)=>({start,segments,closed:true})
const open=(start,segments)=>({start,segments,closed:false})
const preview=async(file,layerId)=>{const data=(await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data;writeFileSync(join(out,file),Buffer.from(data,'base64'));return data}
// Cast-iron wall plate; curved bracket drawn with native path, open transparent negative space.
p('outline',[[43,5],[49,6],[52,8],[52,28],[49,31],[43,30],[41,28],[41,8]])
p('stone0',[[43,6],[49,7],[51,9],[51,27],[48,29],[44,29],[42,27],[42,8]])
p('stone1',[[43,7],[47,8],[47,27],[44,28],[43,26]])
l('stone2',[43,9],[43,24]);r('outline',46,11,3,3);r('stone3',46,11,1,1);r('outline',46,24,3,3);r('stone2',46,24,1,1)
await flush(0)
const bracket=[open([45,12],[cubic([39,6],[27,5],[21,11]),quad([18,14],[22,16]),quad([26,16],[27,13])])]
await path(0,bracket,null,['outline',5,3])
await path(0,[open([44,11],[cubic([38,7],[28,7],[22,11]),quad([20,13],[22,14])])],null,['stone1',2,1])
// Hook and ring compound contour use even-odd hole, native path.
const ring=[closed([22,15],[quad([27,13],[30,18]),quad([31,22],[27,25]),quad([22,26],[19,21]),quad([18,17],[22,15])]),closed([23,18],[quad([27,16],[28,20]),quad([27,23],[24,22]),quad([21,21],[23,18])])]
await path(1,ring,'stone0',['outline',1,1])
l('stone2',[22,16],[25,16]);l('stone1',[20,18],[20,21]);await flush(1)
// Tinted glass trapezoids, body cast iron silhouette; no AA. Left glass lighter than right.
p('outline',[[10,28],[37,28],[41,32],[37,48],[33,51],[16,52],[11,48],[7,33]])
p('wood0',[[11,29],[36,29],[40,32],[36,48],[33,50],[16,51],[12,47],[8,33]])
p('gold0',[[12,31],[23,30],[23,47],[16,49],[13,46],[10,34]])
p('gold1',[[13,32],[21,31],[21,46],[16,47],[14,45],[12,35]])
p('gold2',[[14,33],[19,32],[19,40],[17,44],[15,42],[14,37]])
p('wood3',[[25,30],[35,31],[37,33],[34,46],[27,48],[25,46]])
p('gold0',[[26,32],[34,33],[35,35],[33,44],[28,46],[26,45]])
p('gold1',[[27,32],[30,33],[30,40],[28,44],[27,42]])
// candle silhouette inside pane read by cool base and warm rising flame.
p('wood0',[[22,44],[26,44],[27,47],[26,49],[21,49],[20,47]])
p('roof2',[[22,43],[23,39],[25,36],[26,39],[27,42],[25,45],[23,45]])
p('gold2',[[24,39],[25,38],[25,41],[24,43]])
await flush(2)
// Native domed roof cap contour intentionally isolated for editable replay.
const roof=[closed([8,30],[quad([10,27],[15,26]),cubic([17,24],[19,21],[24,20]),quad([29,20],[32,23]),quad([35,26],[39,28]),line([42,31]),quad([27,35],[8,33]),line([8,30])])]
await path(3,roof,'stone0',['outline',1,1])
// Highlights on separate layer so re-edit of contour can preserve them; no clipped outer edge highlights.
p('stone1',[[11,29],[15,27],[19,23],[24,21],[28,22],[25,24],[20,26],[18,28],[14,30]])
p('stone2',[[17,27],[21,24],[24,23],[26,23],[24,25],[20,27]])
l('stone2',[11,31],[18,31],[23,30]);l('stone1',[28,32],[34,31],[39,31]);p('outline',[[8,32],[19,33],[30,33],[41,31],[41,33],[30,35],[20,35],[9,34]])
await flush(4)
// slender front mullions, metal hinge and support rails. Glass remains visible and differentiated.
p('outline',[[9,33],[12,34],[16,49],[15,52],[12,50]])
p('stone1',[[10,34],[11,34],[15,48],[14,50],[13,48]])
p('outline',[[22,34],[25,34],[26,49],[23,51],[22,50]])
p('stone0',[[23,35],[24,35],[25,48],[24,49],[23,48]])
l('stone2',[23,35],[23,40],[24,45])
p('outline',[[37,33],[40,33],[37,49],[34,51],[33,50]])
p('stone0',[[38,34],[39,34],[36,48],[34,50],[35,47]])
p('outline',[[12,48],[18,49],[24,50],[33,49],[37,47],[37,50],[33,52],[24,53],[16,52],[12,51]])
p('stone1',[[14,49],[20,51],[24,51],[33,50],[35,49],[33,51],[24,52],[17,51]])
l('stone2',[15,50],[20,51]);r('gold0',34,41,2,3);r('gold1',34,41,1,1)
await flush(5)
// Stepped bottom tray, lower finial and precise highlights.
p('outline',[[14,52],[34,52],[36,54],[34,57],[27,58],[26,61],[23,61],[22,58],[16,57],[13,55]])
p('stone0',[[15,53],[33,53],[35,54],[33,56],[27,57],[26,59],[24,60],[23,57],[17,56],[14,55]])
p('stone1',[[15,53],[24,54],[33,53],[32,55],[24,56],[17,55]])
l('stone2',[16,54],[23,54]);r('stone1',24,57,1,2)
await flush(6)
const data=await preview('lantern.png')
for(let i=0;i<layers.length;i++)await preview('layer-'+i+'.png',layers[i].id)
const archive=(await go('project.export_file')).data;writeFileSync(join(out,'lantern.spriteforge'),Buffer.from(archive,'base64'))
const reopened=(await app.call('project.import_file',{data:archive})).result.id
assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,data)
writeFileSync(join(out,'lantern.sfasset.zip'),Buffer.from((await go('editable_asset.export',{assetId})).data,'base64'))
writeFileSync(join(out,'recipe.json'),JSON.stringify(recipe,null,2))
writeFileSync(join(out,'proof.json'),JSON.stringify({projectId,assetId,layers,pivot:[42/width,10/height],width,height,source:'Drawing',paths:recipe.paths.length,strokes:recipe.strokes.reduce((n,v)=>n+v.strokes.length,0),roofRecipe:recipe.paths.at(-1),exactReopen:true},null,2));app.close()
