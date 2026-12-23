import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const refine=process.argv.includes('--stack-refined')
const out=resolve(process.argv[2]||'sample/asset-production-pro/pilot19-world-props');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native compact world props at tile32'})).result.id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const recipe={},proof={}
const open=(start,segments)=>({start,segments,closed:false})
const closed=(start,segments)=>({start,segments,closed:true})
const line=to=>({kind:'line',to}),quad=(control,to)=>({kind:'quadratic',control,to}),cubic=(control1,control2,to)=>({kind:'cubic',control1,control2,to})
async function blank(key,name,width,height,names,anchor,collision,desc){
 const {asset}=await go('asset.create',{name,width,height,category:'Town props'}),assetId=asset.id,layers=[]
 for(let i=0;i<names.length;i++){const lid=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:names[i]})).layerId;if(i===0)await go('layer.update',{assetId,layerId:lid,patch:{name:names[i]}});layers.push({name:names[i],id:lid})}
 await go('asset.update',{assetId,patch:{pivot:anchor,anchor,...(collision?{collision}:{}),tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','world-scale','town'],description:desc}})
 recipe[key]={name,width,height,commands:[],paths:[]};proof[key]={assetId,width,height,layers,pivot:anchor,collision:collision??null}
 const ops=[],p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points}),l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points}),r=(ink,x,y,w,h)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+w-1,y+h-1]]})
 async function flush(i){recipe[key].commands.push({layer:names[i],strokes:structuredClone(ops)});for(let s=0;s<ops.length;s+=70)await go('workflow.batch',{steps:ops.slice(s,s+70).map(o=>({tool:'draw.stroke',args:{assetId,layerId:layers[i].id,...o}}))});ops.length=0}
 async function path(i,contours,fill,stroke){const args={assetId,layerId:layers[i].id,contours,...(fill?{fill:C[fill]}:{}),...(stroke?{stroke:{color:C[stroke[0]],startWidth:stroke[1],endWidth:stroke[2]}}:{})};const pre=await call('draw.native_path_preview',args);await call('draw.native_path',{...args,fingerprint:pre.result.fingerprint,expectedVersion:pre.version});assert.equal((await go('render.preview',{assetId})).data,pre.result.data);recipe[key].paths.push({layer:names[i],contours,fill,stroke})}
 async function preview(file=key+'.png',layerId){const d=(await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data;writeFileSync(join(out,file),Buffer.from(d,'base64'));return d}
 return {p,l,r,flush,path,preview,assetId,layers}
}
const lamp=await blank('street-lantern','Compact hanging lantern',24,32,['Mount plate and hook','Warm glass','Metal cap and frame','Base finial'],[20/24,5/32],null,'Native compact wall hanging; pivot at mounting plate, no ground collider. Drawn at 1px scale, not resized.')
{
 const {p,l,r,flush,path}=lamp
 p('outline',[[19,3],[22,4],[22,14],[20,15],[18,14],[18,4]])
 p('stone0',[[19,4],[21,5],[21,13],[20,14],[19,13]]);l('stone2',[19,5],[19,8]);r('outline',20,11,1,1)
 await flush(0)
 await path(0,[open([20,6],[cubic([17,2],[10,2],[9,7]),quad([9,9],[11,9])])],null,['outline',2,1])
 await path(0,[open([19,5],[quad([12,3],[11,6])])],null,['stone1',1,1])
 p('outline',[[5,14],[17,14],[19,16],[17,24],[15,26],[8,26],[6,24],[4,16]])
 p('gold0',[[6,15],[17,15],[18,16],[16,24],[14,25],[8,25],[7,23],[5,17]])
 p('gold1',[[6,16],[10,16],[10,23],[8,24],[7,22]])
 p('gold2',[[7,17],[9,17],[9,21],[8,22]])
 p('wood3',[[12,16],[16,16],[16,21],[14,24],[12,24]])
 p('gold1',[[12,17],[14,17],[14,21],[13,22]])
 await flush(1)
 await path(2,[closed([4,15],[quad([7,13],[9,10]),quad([12,8],[14,11]),quad([16,13],[19,15]),quad([11,17],[4,16])])],'stone0',['outline',1,1])
 l('stone2',[7,13],[9,11],[11,10]);l('stone1',[5,15],[11,14],[16,15])
 l('outline',[5,17],[7,24],[8,25]);l('outline',[11,17],[11,24]);l('stone1',[12,18],[12,22]);l('outline',[18,17],[16,24])
 l('outline',[7,24],[11,26],[15,25],[17,24]);l('stone1',[8,25],[11,25],[15,24])
 await flush(2)
 p('outline',[[8,26],[15,26],[16,27],[14,28],[13,30],[11,30],[10,28],[8,28],[7,27]])
 l('stone1',[9,27],[14,27]);r('stone0',11,28,2,1);await flush(3)
}
await lamp.preview()
const crates=await blank('produce-crates','Stacked produce crates with linen',36,32,['Ground shadow','Lower crate','Upper crate and produce','Hanging linen'],[.5,27/32],{x:5,y:19,width:27,height:10},'Native two low produce crates with cloth tucked into top, compact world-scale prop.')
{
 const {p,l,r,flush}=crates
 p('green0',[[3,24],[9,21],[24,21],[32,24],[34,27],[29,29],[13,29],[5,28],[2,26]])
 p('shadow',[[5,25],[11,23],[26,24],[30,26],[25,28],[11,27]])
 await flush(0)
 // lower crate shallow perspective, top dark cavity obscured by upper crate
 p('outline',[[4,15],[10,11],[29,12],[33,16],[32,26],[27,29],[7,27],[4,24]])
 p('wood0',[[5,15],[10,12],[28,13],[32,16],[31,25],[27,28],[7,26],[5,24]])
 p('wood2',[[5,17],[27,18],[27,27],[7,26],[5,24]])
 p('wood1',[[28,18],[31,16],[31,25],[28,27]])
 p('wood1',[[6,16],[10,13],[28,14],[31,16],[27,18]])
 l('wood3',[7,18],[26,19]);l('wood0',[6,21],[26,22]);l('wood0',[7,24],[26,25]);l('wood3',[8,23],[21,24])
 r('wood0',6,18,2,8);r('wood1',7,18,1,7);r('wood0',25,19,2,8);l('wood3',[26,19],[26,25])
 l('wood0',[29,20],[31,19]);l('wood0',[29,24],[31,23])
 if(refine){l('wood3',[6,19],[10,19],[14,20]);l('wood2',[18,20],[25,21])}
 await flush(1)
 // Smaller offset crate above with visible top cavity and irregular produce silhouettes.
 p('outline',[[7,9],[13,5],[27,6],[31,10],[29,18],[25,20],[7,18],[5,15]])
 p('wood0',[[8,9],[13,6],[26,7],[30,10],[28,17],[25,19],[8,17],[6,15]])
 p('wood2',[[7,11],[24,12],[24,19],[8,17],[6,15]])
 p('wood1',[[25,12],[29,10],[28,17],[25,18]])
 p('wood3',[[8,9],[13,6],[26,7],[29,10],[24,13],[9,11]])
 p('outline',[[10,9],[14,7],[25,8],[27,10],[23,11],[11,10]])
 p('green1',[[11,8],[13,6],[16,7],[17,9],[16,10],[12,10]])
 p('green3',[[12,8],[13,7],[15,8],[14,9]])
 p('roof1',[[18,7],[20,6],[23,7],[24,9],[22,11],[18,10]])
 p('roof2',[[19,7],[21,7],[22,8],[20,9]])
 l('green2',[21,6],[21,7]);l('wood3',[8,12],[24,13]);l('wood0',[8,15],[23,16]);r('wood0',8,12,2,5);r('wood0',23,13,1,5)
 if(refine){
  // Underlap separation, native contact edge rather than more random grain.
  l('outline',[7,18],[13,18],[19,19],[25,20],[28,18]);l('wood3',[9,17],[13,17],[19,18],[23,18]);l('wood1',[26,18],[28,17])
 }
 await flush(2)
 // Small asym linen fold tucked under right lip, drapes over corner not full rectangle.
 p('outline',[[22,8],[25,7],[28,8],[30,10],[28,12],[29,15],[28,17],[26,16],[24,17],[23,13],[21,12]])
 p('stone2',[[22,9],[25,8],[28,9],[29,10],[27,12],[28,15],[27,16],[26,15],[24,16],[24,13],[22,12]])
 p('stone4',[[23,9],[25,8],[27,9],[26,11],[25,12],[26,14],[25,14],[24,11],[23,11]])
 l('stone3',[27,11],[27,13],[28,15]);l('wood4',[23,9],[24,9])
 await flush(3)
}
await crates.preview()
for(const [key,v] of Object.entries(proof)){
 const a=(await go('asset.inspect',{assetId:v.assetId})).asset;v.source=a.source;v.strokes=recipe[key].commands.reduce((n,a)=>n+a.strokes.length,0);v.paths=recipe[key].paths.length
 writeFileSync(join(out,key+'.sfasset.zip'),Buffer.from((await go('editable_asset.export',{assetId:v.assetId})).data,'base64'))
}
const data=(await go('project.export_file')).data;writeFileSync(join(out,'world-props.spriteforge'),Buffer.from(data,'base64'))
const reopened=(await app.call('project.import_file',{data})).result.id
for(const [key,v] of Object.entries(proof))assert.deepEqual(Buffer.from((await app.call('render.preview',{projectId:reopened,assetId:v.assetId})).result.data,'base64'),Buffer.from((await go('render.preview',{assetId:v.assetId})).data,'base64'))
writeFileSync(join(out,'proof.json'),JSON.stringify({projectId,assets:proof,exactReopen:true},null,2));writeFileSync(join(out,'recipe.json'),JSON.stringify(recipe,null,2));app.close()
