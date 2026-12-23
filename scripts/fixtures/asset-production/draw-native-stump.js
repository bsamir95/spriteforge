import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]||'sample/asset-production-pro/pilot16-stump');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native organic study'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',
stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',
green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const w=56,h=48,name='Weathered hollow stump'
const {asset}=await go('asset.create',{name,width:w,height:h,category:'Village props'})
const assetId=asset.id, names=['Ground shadow','Root and trunk mass','Cut wood and hollow','Bark planes','Moss and mushrooms']
const layers=[]
for(let i=0;i<names.length;i++){
 const id=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:names[i]})).layerId
 if(i===0)await go('layer.update',{assetId,layerId:id,patch:{name:names[i]}})
 layers.push({name:names[i],id})
}
await go('asset.update',{assetId,patch:{pivot:[.5,40/h],anchor:[.5,40/h],collision:{x:8,y:31,width:43,height:12},tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','wood','nature'],description:'Original from blank, weathered hollow stump with asymmetric roots and fungi. Native structural layers.'}})
const recipe={width:w,height:h,name,layers:names,strokes:[]}
const ops=[]
const p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points})
const l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points})
const r=(ink,x,y,ww,hh)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+ww-1,y+hh-1]]})
async function flush(i){recipe.strokes.push({layer:names[i],commands:structuredClone(ops)});for(let s=0;s<ops.length;s+=70)await go('workflow.batch',{steps:ops.slice(s,s+70).map(o=>({tool:'draw.stroke',args:{assetId,layerId:layers[i].id,...o}}))});ops.length=0}
const preview=async(file,layerId)=>{const d=(await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data;writeFileSync(join(out,file),Buffer.from(d,'base64'));return d}

// Irregular ground contact with tapering roots cast down-right.
p('green0',[[5,34],[11,31],[18,33],[28,32],[38,34],[48,34],[53,38],[50,42],[42,44],[34,43],[24,44],[16,42],[9,43],[4,39]])
p('shadow',[[12,35],[23,34],[31,35],[42,36],[47,39],[42,41],[31,41],[21,40],[15,41],[10,39]])
await flush(0)
// Trunk profile: sloping broken top, flared asymmetrical roots, actual notches and cavities.
p('outline',[[12,12],[15,8],[20,7],[22,4],[28,5],[31,7],[36,5],[41,8],[44,12],[43,20],[41,26],[43,30],[47,31],[53,35],[52,38],[47,39],[41,37],[36,40],[30,41],[25,39],[20,41],[16,39],[10,41],[5,40],[2,38],[7,35],[12,32],[15,27],[14,22],[12,18]])
p('wood0',[[13,12],[16,9],[20,8],[22,5],[28,6],[31,8],[36,6],[40,9],[43,12],[42,20],[40,26],[42,31],[46,32],[52,35],[51,37],[47,38],[41,36],[36,39],[30,40],[25,38],[20,40],[16,38],[10,40],[6,39],[4,38],[8,36],[13,33],[16,27],[15,22],[13,18]])
p('wood1',[[14,13],[17,14],[18,22],[18,27],[16,32],[13,34],[8,37],[7,38],[10,38],[16,36],[20,37],[23,39],[23,35],[21,30],[22,23],[20,17],[17,13]])
p('wood2',[[15,14],[17,16],[18,23],[18,28],[16,33],[12,36],[9,37],[14,35],[18,34],[20,30],[20,24],[19,18]])
p('wood1',[[26,13],[29,15],[29,22],[27,27],[30,33],[29,39],[25,37],[25,33],[24,29],[25,23]])
p('wood1',[[36,12],[40,13],[41,19],[39,27],[40,30],[44,33],[49,35],[49,36],[45,35],[41,34],[38,34],[34,38],[32,37],[35,32],[34,27],[36,21]])
p('wood2',[[37,15],[39,15],[38,23],[37,28],[38,31],[35,34],[35,31],[36,26]])
await flush(1)
// Pale broken sapwood around a recessed dark hollow; surface elliptic by stepped cluster.
p('shadow',[[13,12],[16,9],[20,8],[23,6],[28,7],[31,9],[36,7],[40,10],[42,13],[39,16],[34,19],[26,19],[19,17],[15,15]])
p('wood2',[[14,12],[17,10],[21,9],[23,7],[28,8],[31,10],[36,8],[39,10],[41,13],[38,16],[34,18],[26,18],[20,16],[16,15]])
p('wood3',[[15,12],[17,10],[23,8],[28,9],[30,11],[35,10],[37,12],[35,15],[30,17],[24,16],[19,15]])
p('wood4',[[17,11],[21,10],[24,9],[27,10],[23,11],[20,12],[17,13]])
p('wood0',[[20,12],[23,11],[28,11],[31,12],[34,11],[37,13],[34,15],[29,16],[25,15],[21,15]])
p('outline',[[23,12],[28,12],[31,13],[34,12],[35,13],[33,14],[29,15],[25,14],[23,14]])
l('wood2',[18,14],[22,16],[26,17],[31,17],[35,16])
l('wood4',[17,11],[20,10]);l('wood3',[34,10],[36,10])
await flush(2)
const previewPlain=await preview('stump-plain.png')
// Narrow creases follow root direction, not uniform noise. Visible crack on front and hollow knot.
l('shadow',[20,19],[21,23],[21,27],[19,31])
l('wood3',[17,18],[17,24],[16,28]);l('wood2',[14,32],[10,35])
p('shadow',[[28,19],[30,20],[31,25],[29,29],[30,33],[29,35],[28,31],[27,27],[28,24]])
l('wood2',[26,21],[26,24],[25,28]);l('wood3',[26,29],[27,31])
p('outline',[[32,23],[34,22],[36,25],[34,28],[32,27]])
p('wood1',[[33,24],[34,23],[35,25],[34,26],[33,26]])
l('wood2',[33,23],[34,23]);l('shadow',[39,25],[38,30],[40,33],[44,34])
l('wood2',[38,34],[42,35],[46,36]);l('wood3',[9,37],[12,36])
await flush(3)
// Moss embraced by root crevices, mushrooms attached at right base. Warm caps material contrasts bark.
p('green0',[[5,37],[8,34],[12,34],[15,36],[18,35],[20,37],[17,39],[11,39],[8,40]])
p('green1',[[7,36],[9,35],[12,35],[14,37],[17,36],[16,38],[11,38],[8,39]])
l('green2',[8,36],[10,35],[12,36]);l('green3',[10,35],[11,35])
p('green0',[[31,36],[35,34],[39,35],[40,37],[37,39],[34,39]])
p('green1',[[34,36],[36,35],[39,36],[38,38],[35,38]])
l('green2',[35,36],[37,35]);l('green3',[36,35])
p('outline',[[41,30],[43,27],[47,27],[50,29],[50,31],[47,32],[46,35],[44,35],[44,32],[41,32]])
p('roof0',[[42,30],[44,28],[47,28],[49,30],[47,31],[43,31]])
p('roof2',[[43,29],[45,28],[47,29],[48,30],[44,30]])
l('roof3',[44,29],[46,29]);r('wood4',45,32,1,3);l('wood2',[46,32],[46,34])
p('outline',[[45,35],[47,33],[50,33],[52,35],[51,37],[49,37],[49,40],[47,40],[47,37],[45,37]])
p('roof1',[[46,35],[48,34],[50,34],[51,35],[50,36],[46,36]])
l('roof3',[47,35],[49,34]);r('wood3',48,37,1,3)
await flush(4)
const result=await preview('stump.png'),inspect=(await go('asset.inspect',{assetId})).asset
for(let i=0;i<layers.length;i++)await preview('stump-layer-'+i+'.png',layers[i].id)
const exported=(await go('project.export_file')).data
writeFileSync(join(out,'stump.spriteforge'),Buffer.from(exported,'base64'))
const reopened=(await app.call('project.import_file',{data:exported})).result.id
assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,result)
const archive=(await go('editable_asset.export',{assetId})).data
writeFileSync(join(out,'stump.sfasset.zip'),Buffer.from(archive,'base64'))
writeFileSync(join(out,'stump-recipe.json'),JSON.stringify(recipe,null,2))
writeFileSync(join(out,'proof.json'),JSON.stringify({assetId,name,width:w,height:h,layers:inspect.layers.map(l=>l.name),pivot:inspect.pivot,anchor:inspect.anchor,collision:inspect.collision,strokes:recipe.strokes.reduce((n,x)=>n+x.commands.length,0),source:inspect.source,exactReopen:true},null,2))
app.close()
