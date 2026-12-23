import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]||'sample/asset-production-pro/pilot19-wall-lantern');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native wall lantern at tile32'})).result.id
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

const lamp=await blank('wall-lantern','Small native wall lantern',16,22,['Mount plate and curved hook','Amber pane and metal frame','Bottom rim'],[13/16,4/22],null,'Small world-scale wall fixture, redrawn from a blank 16×22 canvas; pivot is wall mounting point, not ground collider.')
{
 const {p,l,r,flush,path}=lamp
 p('outline',[[12,2],[14,3],[14,10],[13,11],[12,10]])
 l('stone1',[13,3],[13,8]);r('outline',13,9,1,1)
 await flush(0)
 await path(0,[open([13,4],[quad([7,1],[6,5]),quad([5,7],[7,7])])],null,['outline',1,1])
 l('stone2',[9,3],[11,3]);await flush(0)
 // Small warm pane, single offset mullion; top-left light, no unnecessary texture.
 p('outline',[[3,10],[11,10],[13,12],[11,17],[10,18],[5,18],[3,16],[2,12]])
 p('gold0',[[4,11],[11,11],[12,12],[10,17],[5,17],[4,15],[3,12]])
 p('gold1',[[4,12],[7,12],[7,16],[5,16],[4,14]])
 r('gold2',5,12,1,3)
 p('wood3',[[9,12],[11,12],[10,16],[9,16]])
 l('outline',[8,11],[8,17])
 await flush(1)
 await path(1,[closed([2,11],[quad([5,9],[6,7]),quad([8,6],[10,8]),quad([11,9],[13,11]),quad([8,13],[2,12])])],'stone0',['outline',1,1])
 l('stone2',[4,10],[6,8],[7,8]);l('stone1',[4,11],[8,10],[11,11]);await flush(1)
 p('outline',[[4,17],[11,17],[12,18],[10,19],[8,19],[8,20],[7,20],[6,19],[4,19],[3,18]])
 l('stone1',[5,18],[10,18]);l('stone2',[5,18],[7,18]);await flush(2)
}
await lamp.preview()
for(const [key,v] of Object.entries(proof)){
 const a=(await go('asset.inspect',{assetId:v.assetId})).asset;v.source=a.source;v.strokes=recipe[key].commands.reduce((n,a)=>n+a.strokes.length,0);v.paths=recipe[key].paths.length
 writeFileSync(join(out,key+'.sfasset.zip'),Buffer.from((await go('editable_asset.export',{assetId:v.assetId})).data,'base64'))
}
const data=(await go('project.export_file')).data;writeFileSync(join(out,'world-props.spriteforge'),Buffer.from(data,'base64'))
const reopened=(await app.call('project.import_file',{data})).result.id
for(const [key,v] of Object.entries(proof))assert.deepEqual(Buffer.from((await app.call('render.preview',{projectId:reopened,assetId:v.assetId})).result.data,'base64'),Buffer.from((await go('render.preview',{assetId:v.assetId})).data,'base64'))
writeFileSync(join(out,'proof.json'),JSON.stringify({projectId,assets:proof,exactReopen:true},null,2));writeFileSync(join(out,'recipe.json'),JSON.stringify(recipe,null,2));app.close()
