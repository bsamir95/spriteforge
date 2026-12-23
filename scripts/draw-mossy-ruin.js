import {studio} from '../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]||'sample/ruin-pro');mkdirSync(dir,{recursive:true})
const labels=['Ground shadow','Rear stone depth','Front stone silhouette','Carved masonry courses','Weathered chips and fissures','Moss and small growth']
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',
 stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',
 green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',
 roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Mosswake ruined arch'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const {asset}=await go('asset.create',{name:'Mosswake ruined arch',width:64,height:64,category:'Environment props'}),assetId=asset.id
const layers=[]
for(const [i,name] of labels.entries()){
 const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name})).layerId
 if(i===0)await go('layer.update',{assetId,layerId,patch:{name}})
 layers.push({name,layerId})
}
const pivot=[.5,55/64]
await go('asset.update',{assetId,patch:{anchor:pivot,pivot,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','ruin','stone'],description:'Original native stone ruin arch. Opening is transparent. Collision intentionally left unset: a single rectangle would block its passage; use two pillar blockers in a game scene.'}})
const ops=[]
function brush(index,phase){
 const strokes=[]
 const p=(ink,points)=>strokes.push({kind:'polygon',filled:true,color:C[ink],points})
 const l=(ink,...points)=>strokes.push({kind:'pencil',color:C[ink],points})
 const r=(ink,x,y,w,h)=>strokes.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+w-1,y+h-1]]})
 const e=(...points)=>strokes.push({kind:'eraser',color:C.outline,points})
 return {p,l,r,e,async finish(){
  ops.push({layer:labels[index],phase,strokes:structuredClone(strokes)})
  for(let i=0;i<strokes.length;i+=80)await go('workflow.batch',{steps:strokes.slice(i,i+80).map(args=>({tool:'draw.stroke',args:{assetId,layerId:layers[index].layerId,...args}}))})
 }}
}
const save=(name,data)=>writeFileSync(join(dir,name),Buffer.from(data,'base64'))
const render=async(name,layerId)=>{const {data}=await go('render.preview',{assetId,...(layerId?{layerId}:{})});save(name,data);return data}
{
 const s=brush(0,'base'),{p}=s
 // Separate two contact shadows preserve the passage; both cast down-right.
 p('green0',[[6,53],[13,51],[20,52],[24,55],[22,59],[13,60],[7,58]])
 p('shadow',[[9,54],[15,52],[20,53],[22,56],[18,58],[11,58],[8,56]])
 p('green0',[[40,53],[46,51],[54,52],[58,55],[55,59],[45,60],[40,58]])
 p('shadow',[[43,53],[49,52],[54,53],[56,56],[52,58],[45,58],[42,56]])
 await s.finish()
}
{
 const s=brush(1,'base'),{p}=s
 // Rear silhouette is offset by +5,-3, creates a visible right side/upper
 // stone surface; the open passage remains actually transparent.
 p('outline',[[12,53],[12,25],[14,18],[19,12],[24,7],[30,4],[37,4],[45,7],[51,12],[56,18],[59,25],[59,54],[47,54],[47,27],[44,21],[40,17],[35,15],[30,17],[26,21],[24,27],[24,53]])
 p('stone0',[[13,52],[13,25],[15,18],[20,12],[25,8],[30,5],[37,5],[44,8],[50,12],[55,19],[58,25],[58,53],[48,53],[48,27],[45,21],[40,16],[35,14],[29,16],[25,20],[23,27],[23,52]])
 // Exposed upper and right faces: light top edge, darker right plane.
 p('stone2',[[15,17],[19,12],[24,8],[30,5],[36,5],[40,7],[44,8],[48,11],[45,12],[39,9],[35,8],[29,8],[23,11],[19,15]])
 p('stone1',[[51,15],[55,19],[58,25],[58,52],[54,54],[52,51],[53,25],[51,21]])
 p('stone1',[[20,21],[24,19],[26,21],[24,27],[24,52],[21,54],[19,52],[20,27]])
 await s.finish()
}
{
 const s=brush(2,'base'),{p}=s
 // Uneven front ring. Left pier has chipped foot and top, the right pier
 // has a shorter ruined cornice; actual arch opening cut is a concave path.
 p('outline',[[7,55],[7,43],[8,42],[8,29],[7,27],[9,21],[11,18],[12,15],[16,12],[17,9],[22,7],[26,7],[29,5],[35,5],[38,7],[43,8],[47,11],[48,14],[52,17],[54,23],[55,29],[54,35],[54,43],[55,46],[55,55],[48,57],[41,56],[41,29],[39,24],[36,21],[32,19],[28,20],[24,23],[22,28],[21,32],[21,55],[16,57],[10,57]])
 p('stone0',[[8,54],[8,44],[9,42],[9,29],[8,27],[10,21],[12,18],[13,15],[17,12],[18,10],[22,8],[27,8],[29,6],[35,6],[38,8],[43,9],[46,12],[47,15],[51,17],[53,23],[54,29],[53,35],[53,43],[54,46],[54,54],[48,56],[42,55],[42,29],[40,23],[36,20],[32,18],[28,19],[24,22],[21,28],[20,32],[20,54],[16,56],[10,56]])
 await s.finish()
}
{
 const s=brush(3,'base'),{p}=s
 // Load-bearing voussoirs: deliberately separate irregular wedge shapes;
 // joints remain original dark stone, not a uniform black grid.
 p('stone2',[[9,27],[11,21],[14,18],[19,22],[21,27],[19,31],[10,31]])
 p('stone2',[[13,15],[17,12],[18,10],[22,9],[26,16],[23,21],[20,23],[16,19]])
 p('stone3',[[23,9],[27,9],[29,7],[34,7],[35,15],[32,18],[28,18],[26,16]])
 p('stone2',[[36,8],[39,9],[43,10],[46,13],[44,19],[40,22],[37,19],[34,17]])
 p('stone2',[[47,15],[50,18],[52,23],[53,28],[44,31],[42,26],[40,23],[44,20]])
 // Front pillar masonry courses (alternating widths and staggered seams).
 p('stone2',[[10,32],[18,32],[19,35],[18,39],[10,39],[9,37]])
 p('stone2',[[9,40],[18,40],[19,42],[19,47],[11,48],[9,45]])
 p('stone3',[[10,49],[18,48],[19,51],[19,54],[16,55],[10,55],[9,54]])
 p('stone2',[[43,32],[52,30],[53,34],[52,39],[43,39]])
 p('stone2',[[43,40],[52,40],[52,45],[53,47],[44,48],[43,45]])
 p('stone2',[[44,49],[53,48],[53,54],[48,55],[43,54]])
 await s.finish()
}
await render('ruin-base.png')
{
 const s=brush(3,'refined'),{p,l,r}=s
 // Light on upper-left faces; broad planes, selective warm highlight,
 // cool recessed under-lips where the blocks meet the opening.
 p('stone3',[[11,22],[14,19],[17,22],[18,25],[15,27],[11,27],[10,26]])
 p('stone1',[[16,27],[20,25],[20,28],[19,31],[16,31]])
 p('stone3',[[14,15],[17,13],[18,11],[22,10],[24,14],[21,17],[19,20],[16,18]])
 p('stone4',[[15,15],[18,12],[20,11],[21,12],[19,14],[17,15]])
 p('stone1',[[22,17],[25,16],[24,20],[21,22],[19,21]])
 p('stone4',[[24,10],[28,9],[30,8],[33,8],[33,10],[29,11],[26,12]])
 p('stone2',[[29,14],[34,13],[34,16],[32,18],[28,17]])
 // Kept chipped top edge; a small carved inset on the keystone is
 // architectural decoration rather than recognizable symbol.
 r('stone1',28,11,4,4);r('stone2',29,11,2,3);l('stone4',[29,12],[30,12]);l('stone1',[30,14],[29,14])
 p('stone3',[[36,9],[39,10],[42,11],[44,14],[42,15],[39,13],[36,13]])
 p('stone1',[[43,16],[45,14],[44,19],[40,21],[38,19]])
 p('stone3',[[48,16],[50,19],[52,23],[50,24],[47,21],[46,19]])
 p('stone1',[[47,24],[52,24],[53,28],[45,30],[44,28]])
 // Left column: flat chipped face and narrow darker inner edge.
 p('stone3',[[10,32],[15,32],[16,34],[15,36],[10,36],[9,35]])
 l('stone4',[11,32],[14,32])
 p('stone1',[[17,34],[19,35],[18,39],[16,39]])
 p('stone3',[[10,41],[13,41],[15,40],[17,42],[16,44],[11,45],[10,44]])
 p('stone1',[[16,44],[19,42],[19,47],[16,47]])
 p('stone4',[[10,49],[14,48],[16,49],[15,51],[10,51]])
 p('stone2',[[16,51],[19,50],[19,53],[16,54],[13,54]])
 // Right column right edge receives the least light, with irregular
 // vertical carved sockets and chipped courses.
 p('stone3',[[44,32],[50,31],[51,33],[48,35],[44,35]])
 p('stone1',[[50,35],[52,34],[52,39],[50,39]])
 p('stone3',[[44,41],[48,41],[49,43],[47,44],[44,44]])
 p('stone1',[[50,43],[52,42],[52,45],[53,47],[49,47]])
 p('stone3',[[44,49],[48,49],[49,51],[47,52],[44,52]])
 p('stone1',[[50,51],[53,50],[53,54],[49,55]])
 r('stone1',46,34,2,3);l('stone4',[46,33],[47,33]);l('stone2',[47,35],[47,36])
 await s.finish()
}
{
 const s=brush(4,'refined'),{p,l,r}=s
 // Scrapes, fractured corners and a few layered grain marks, intentionally
 // distributed by block instead of high-frequency noise.
 l('stone1',[14,20],[15,21],[15,23]);l('stone4',[11,23],[12,22])
 l('stone1',[20,12],[21,14],[21,15]);l('stone2',[17,17],[18,16])
 l('stone1',[32,8],[31,10],[31,11]);l('stone3',[35,15],[36,16])
 l('stone0',[41,13],[41,15],[42,17]);l('stone3',[39,16],[40,17])
 l('stone1',[49,18],[48,20]);l('stone0',[50,23],[49,25],[48,27])
 l('stone1',[10,34],[11,35],[11,37]);l('stone4',[13,34],[14,34])
 l('stone0',[15,39],[14,41],[14,43]);l('stone2',[12,44],[13,45])
 l('stone1',[14,49],[14,51]);l('stone4',[11,53],[12,53])
 l('stone1',[47,40],[47,42],[48,43]);l('stone0',[51,46],[50,47],[50,50])
 l('stone3',[45,50],[46,50]);l('stone1',[45,53],[46,54])
 // Chipped small block corner on one side face; no repeated trim.
 p('stone0',[[53,38],[56,37],[56,40],[54,42],[53,41]])
 l('stone2',[56,27],[56,33]);l('stone1',[55,46],[57,45])
 await s.finish()
}
{
 const s=brush(5,'refined'),{p,l}=s
 // Moss accumulates only along left upper exposed cap, damp foot of right
 // pier and a few cracks. Distinct growth clusters break the masonry rhythm.
 p('green0',[[15,11],[18,9],[22,7],[26,7],[29,6],[31,7],[29,9],[26,10],[24,10],[23,12],[20,11],[19,13],[16,13]])
 p('green1',[[16,11],[18,9],[21,8],[25,8],[28,7],[28,9],[25,9],[23,11],[20,10],[18,12]])
 p('green2',[[18,9],[21,8],[24,8],[24,9],[21,10],[19,10]])
 l('green3',[20,8],[22,8]);l('green2',[27,8],[28,7])
 p('green0',[[12,19],[14,18],[16,19],[16,21],[14,22],[14,24],[12,24],[11,22]])
 p('green1',[[13,19],[15,19],[15,21],[13,22],[12,21]])
 l('green2',[13,19],[14,19])
 // A tiny ivy tendril drops asymmetrically over left inner face.
 l('green0',[17,25],[18,27],[17,29],[18,31],[17,33])
 l('green1',[17,25],[17,26],[18,27]);l('green2',[16,29],[17,28]);l('green1',[17,31],[16,32])
 p('green0',[[44,48],[47,47],[49,48],[49,50],[52,50],[53,53],[52,55],[49,56],[45,55],[44,53]])
 p('green1',[[44,49],[47,48],[48,50],[51,51],[52,53],[50,54],[47,54],[45,52]])
 p('green2',[[46,49],[47,50],[47,51],[45,51],[45,50]])
 l('green3',[46,49],[47,49]);l('green2',[49,51],[50,52])
 p('green0',[[8,52],[10,51],[12,53],[12,55],[10,56],[8,55]])
 p('green1',[[9,52],[10,52],[11,54],[9,55],[8,54]])
 l('green2',[9,52],[10,53])
 await s.finish()
}
// Second visual pass: turn the smooth ring into load-bearing masonry.
// Mortar joins taper toward the opening, leg courses are intentionally uneven,
// and selective breaks chip edges without sacrificing the clear passage.
{
 const s=brush(4,'masonry refinement'),{p,l}=s
 // Radial dark seams (4 voussoir joints) with split highlight shoulders.
 l('stone0',[14,15],[16,17],[18,18],[20,21],[21,22])
 l('stone3',[15,15],[17,16],[18,18])
 l('stone0',[22,9],[24,11],[25,14],[27,17],[27,19])
 l('stone3',[23,10],[25,12])
 l('stone0',[35,7],[35,10],[34,13],[33,15],[33,18])
 l('stone4',[34,8],[34,10],[33,12])
 l('stone0',[46,13],[44,16],[42,18],[40,21],[40,23])
 l('stone3',[45,13],[43,16])
 // spring-line joints where the curved ring bears on the piers.
 l('stone0',[9,30],[13,30],[16,31],[20,31])
 l('stone4',[10,32],[13,32])
 l('stone0',[43,31],[47,30],[51,30],[53,29])
 l('stone3',[44,32],[47,31])
 // irregular pillar courses: broad uninterrupted faces, staggered break.
 l('stone0',[9,39],[13,39],[14,40],[18,40],[20,39])
 l('stone3',[10,40],[12,40])
 l('stone0',[9,48],[12,47],[15,48],[19,47])
 l('stone4',[10,49],[12,48],[13,48])
 l('stone0',[43,39],[46,40],[49,39],[53,39])
 l('stone3',[44,40],[46,41])
 l('stone0',[43,48],[46,47],[49,48],[53,47])
 l('stone3',[44,49],[46,48])
 // mortar wraps onto both visible depth faces but does not outline each
 // individual texture patch or turn the pillars into a repetitive brick grid.
 l('stone0',[54,30],[56,28],[58,27])
 l('stone0',[54,39],[56,37],[58,36])
 l('stone0',[54,47],[57,45],[58,44])
 l('stone0',[21,39],[23,37]);l('stone0',[21,47],[23,45])
 // Centre block has a shallow chiseled recessed panel (non-symbolic).
 p('stone1',[[28,11],[30,10],[32,11],[32,14],[30,16],[28,14]])
 p('stone3',[[29,11],[30,11],[31,12],[31,13],[30,14],[29,13]])
 l('stone4',[29,11],[30,11]);l('stone0',[31,14],[30,15])
 await s.finish()
}
// Truly chipped outline notches across every visible stone/detail layer,
// keeping substantial joints irregular. Ground shadows stay independent.
for(const i of [1,2,3,4,5]){
 const s=brush(i,'masonry refinement'),{e}=s
 e([17,9],[18,9]);e([16,10],[18,10]);e([15,11],[16,11])
 e([49,10],[49,11]);e([50,12],[51,12]);e([51,13],[52,13])
 e([58,46],[59,46]);e([58,47],[59,47]);e([59,48])
 await s.finish()
}
{
 const s=brush(4,'masonry refinement'),{l}=s
 // Selective broken edges on the freshly exposed blocks.
 l('stone0',[19,9],[19,10],[17,11],[17,12])
 l('stone3',[20,10],[20,11],[18,12])
 l('stone0',[48,11],[48,12],[49,13],[50,14],[52,14])
 l('stone0',[57,46],[57,48],[58,49])
 await s.finish()
}
// A broken remnant buttress on the left: it is structurally attached to
// the pier but lower, chipped, and not mirrored on the opposite side.
{
 const s=brush(0,'ruined buttress'),{p}=s
 p('green0',[[3,54],[7,52],[13,52],[17,55],[14,59],[7,59],[3,57]])
 p('shadow',[[5,54],[10,53],[14,55],[12,57],[6,58],[4,56]])
 await s.finish()
}
{
 const s=brush(2,'ruined buttress'),{p}=s
 p('outline',[[3,41],[4,38],[6,38],[6,35],[9,35],[9,38],[12,37],[14,40],[14,53],[11,56],[5,56],[3,53]])
 p('stone0',[[4,41],[5,39],[7,39],[7,36],[8,36],[8,39],[12,38],[13,40],[13,53],[11,55],[5,55],[4,53]])
 await s.finish()
}
{
 const s=brush(3,'ruined buttress'),{p}=s
 p('stone2',[[4,42],[6,40],[8,40],[9,42],[8,46],[5,46],[4,45]])
 p('stone3',[[5,41],[7,39],[8,39],[9,41],[7,43],[5,43]])
 p('stone2',[[5,48],[8,47],[10,49],[9,53],[6,54],[4,52]])
 p('stone3',[[5,48],[8,48],[8,50],[6,51],[5,50]])
 p('stone1',[[10,42],[12,40],[13,42],[13,52],[11,54],[10,51]])
 await s.finish()
}
{
 const s=brush(4,'ruined buttress'),{l}=s
 l('stone0',[4,46],[7,46],[9,47],[12,46])
 l('stone4',[5,47],[7,47]);l('stone3',[7,41],[8,41])
 l('stone0',[8,36],[8,38],[10,38])
 await s.finish()
}
{
 const s=brush(5,'ruined buttress'),{p,l}=s
 p('green0',[[4,51],[6,50],[7,52],[9,53],[8,55],[5,55],[4,53]])
 p('green1',[[5,51],[6,51],[7,53],[6,54],[5,53]])
 l('green2',[5,51],[6,52])
 await s.finish()
}
const data=await render('ruin.png')
for(const [i,layer] of layers.entries())await render('ruin-layer-'+i+'.png',layer.layerId)
const {data:archive}=await go('editable_asset.export',{assetId});save('ruin.sfasset.zip',archive)
const archived=await go('editable_asset.preview',{data:archive});assert.equal(archived.data,data)
const restoreId=(await app.call('project.create',{name:'Ruin archive verification'})).result.id
const restored=(await app.call('editable_asset.restore',{projectId:restoreId,data:archive,fingerprint:archived.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:restoreId})).version})).result
assert.equal((await app.call('render.preview',{projectId:restoreId,assetId:restored.assetId})).result.data,data)
assert.equal(restored.asset.layers.length,layers.length)
const project=await go('project.export_file');save('mosswake-ruin.spriteforge',project.data)
const opened=(await app.call('project.import_file',{data:project.data})).result.id
assert.equal((await app.call('render.preview',{projectId:opened,assetId})).result.data,data)
const raw=Buffer.from((await go('canvas.read_region',{assetId,x:0,y:0,width:64,height:64})).rgba,'base64')
let minX=64,minY=64,maxX=-1,maxY=-1
const allowed=new Set(Object.values(C).map(c=>c.toLowerCase()))
for(let i=0;i<4096;i++){
 const at=i*4,a=raw[at+3];assert.ok(a===0||a===255)
 if(a){const x=i%64,y=i>>6;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY)
  assert.ok(allowed.has('#'+raw.subarray(at,at+3).toString('hex')))}
}
assert.ok(minX>0&&minY>0&&maxX<63&&maxY<63)
for(let y=33;y<=55;y++)for(let x=25;x<=39;x++)assert.equal(raw[(y*64+x)*4+3],0,'Arch passage must be actually transparent')
const inspected=(await go('asset.inspect',{assetId})).asset
assert.deepEqual(inspected.anchor,pivot);assert.deepEqual(inspected.pivot,pivot)
const sha256=createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')
writeFileSync(join(dir,'ruin-recipe.json'),JSON.stringify({format:1,palette:Object.values(C),width:64,height:64,anchor:pivot,pivot,collision:null,layers:labels,operations:ops,sha256},null,2))
console.log(JSON.stringify({assetId,sha256,layers:layers.length,strokes:ops.reduce((n,o)=>n+o.strokes.length,0),binaryAlpha:true,openingTransparent:true,bounds:[minX,minY,maxX,maxY],exactArchive:true,exactProject:true,pivot}))
app.close()
