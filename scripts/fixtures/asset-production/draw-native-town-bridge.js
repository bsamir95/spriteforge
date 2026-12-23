import {studio} from '../../../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot21-bridge');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Native horizontal timber town bridge'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={deep:'#473B35',edge:'#514035',shadow:'#725740',wood0:'#806146',wood1:'#947252',wood2:'#B18A63',wood3:'#D2A578',wood4:'#E7C59A',metal0:'#565653',metal1:'#7E8076',waterShadow:'#31535A'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const width=100,height=42,name='Town timber bridge, horizontal 96px'
const {asset}=await go('asset.create',{name,width,height,category:'Town structures'}),assetId=asset.id
const names=['Water contact shadow','Support beams and piers','Far railing','Walkable timber deck','Plank seams and wear','Near railing']
const layers=[]
for(let i=0;i<names.length;i++){const id=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name:names[i]})).layerId;if(i===0)await go('layer.update',{assetId,layerId:id,patch:{name:names[i],opacity:.32}});layers.push({name:names[i],id})}
// Anchor at bottom center; deck center local y21. No collider on walk lane; actual terrain handles crossing.
await go('asset.update',{assetId,patch:{pivot:[.5,38/42],anchor:[.5,38/42],tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','bridge','walkable-art'],description:'96px native east-west bridge art; deck center local(50,21). Collision/walkability supplied by scene, no prop collider.'}})
const ops=[],recipe=[]
const p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points})
const l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points})
const r=(ink,x,y,w,h)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+w-1,y+h-1]]})
async function flush(i){recipe.push({layer:names[i],strokes:structuredClone(ops)});for(let s=0;s<ops.length;s+=70)await go('workflow.batch',{steps:ops.slice(s,s+70).map(o=>({tool:'draw.stroke',args:{assetId,layerId:layers[i].id,...o}}))});ops.length=0}
// Contact shadow over only the native water span rather than along land approaches.
p('waterShadow',[[18,29],[80,29],[85,33],[84,37],[77,39],[22,39],[15,35]])
await flush(0)
// Bearing beam and pier supports visible below near deck, darker underside.
p('edge',[[3,27],[96,27],[97,32],[94,35],[5,35],[2,32]])
r('shadow',4,29,92,4);l('wood1',[5,30],[94,30]);l('deep',[5,34],[94,34])
for(const x of [19,48,77]){
 p('edge',[[x-2,31],[x+3,31],[x+4,37],[x+2,39],[x-1,39],[x-3,37]])
 p('wood0',[[x-1,32],[x+2,32],[x+3,37],[x+1,38],[x-1,37]])
 l('wood2',[x-1,33],[x-1,36]);l('shadow',[x+2,33],[x+2,37])
}
await flush(1)
// Far railing. Low narrow side posts keep native deck clearance.
for(const x of [5,26,50,74,94]){
 r('edge',x-1,2,4,11);r('wood0',x,3,2,9);l('wood2',[x,3],[x,9])
}
p('edge',[[3,4],[5,3],[94,3],[97,4],[97,9],[94,10],[5,10],[3,9]])
r('wood1',5,5,90,3);l('wood3',[5,4],[94,4]);l('shadow',[5,8],[94,8])
// Join caps, bolt dots only at posts, not all along rail.
for(const x of [7,27,51,75,94]){r('wood2',x-1,5,2,1);r('metal0',x,7,1,1)}
await flush(2)
// Deck surface: exact 96px span, very slight staggered end corners, full open lane local y10..31.
p('edge',[[3,9],[96,9],[97,11],[97,30],[95,33],[4,33],[2,31],[2,11]])
p('wood2',[[4,10],[95,10],[96,12],[96,29],[94,31],[5,31],[3,29],[3,12]])
p('wood3',[[4,10],[95,10],[95,12],[4,12]])
l('wood1',[4,29],[95,29]);l('shadow',[4,31],[95,31])
// Two broad top plane shade banks, intentionally quiet foot lane.
r('wood2',4,13,92,14)
l('wood3',[5,13],[25,13],[44,13],[70,13],[94,13])
l('wood1',[5,28],[22,28],[51,28],[75,28],[94,28])
await flush(3)
// Planks perpendicular to travel, subtle irregular seam lengths (native brush only).
const seams=[10,18,27,35,43,52,60,69,77,85,92]
for(let i=0;i<seams.length;i++){
 const x=seams[i],b=i%3
 l('wood1',[x,12],[x,25+b])
 if(b!==1)l('shadow',[x,27],[x,30])
 l('wood3',[x+1,13],[x+1,16+(i%2)])
}
l('wood3',[13,19],[13,23]);l('wood1',[30,23],[30,25]);l('wood3',[56,18],[56,22]);l('wood1',[79,20],[79,23]);l('wood3',[88,15],[88,18])
// Darkened ends of approach and minor foot contact grain.
l('shadow',[3,14],[3,26]);l('wood1',[4,16],[4,23]);l('wood3',[95,16],[95,25])
await flush(4)
// Near handrail below clear walking plane, with short supports and softened silhouette.
for(const x of [5,26,50,74,94]){
 r('edge',x-1,31,4,9);r('wood0',x,32,2,7);l('wood2',[x,32],[x,37]);r('wood3',x,31,2,1)
}
p('edge',[[3,31],[5,30],[94,30],[97,31],[97,35],[94,36],[5,36],[3,35]])
p('wood1',[[4,32],[6,31],[94,31],[96,32],[96,34],[94,35],[6,35],[4,34]])
l('wood3',[5,31],[94,31]);l('wood0',[5,34],[94,34])
for(const x of [7,27,51,75,94])r('metal0',x,33,1,1)
await flush(5)
const before=(await go('render.preview',{assetId})).data
writeFileSync(join(out,'bridge.png'),Buffer.from(before,'base64'))
const data=(await go('project.export_file')).data;writeFileSync(join(out,'bridge.spriteforge'),Buffer.from(data,'base64'))
const reopened=(await app.call('project.import_file',{data})).result.id
assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,before)
writeFileSync(join(out,'bridge.sfasset.zip'),Buffer.from((await go('editable_asset.export',{assetId})).data,'base64'))
writeFileSync(join(out,'recipe.json'),JSON.stringify({width,height,colors:C,layers:names,recipe},null,2))
writeFileSync(join(out,'proof.json'),JSON.stringify({assetId,name,width,height,anchor:[.5,38/42],pivotPx:[50,38],deckSpan:{left:2,rightExclusive:98,centerY:21},placement:{x:480,y:289},collision:null,layers,source:'Drawing',strokes:recipe.reduce((n,r)=>n+r.strokes.length,0),exactReopen:true},null,2));app.close()
