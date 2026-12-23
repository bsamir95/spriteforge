import {studio} from '../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const target=resolve(process.argv[2]||'sample/nature-pro');mkdirSync(target,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Meadow broadleaf and granite'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',
 stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',
 green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1}})
const recipes={}
const save=(n,bytes)=>writeFileSync(join(target,n),bytes)
function strokes(assetId,layerId){
 const ops=[]
 const p=(ink,points)=>ops.push({kind:'polygon',filled:true,color:C[ink],points})
 const l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points})
 const r=(ink,x,y,w,h)=>ops.push({kind:'rectangle',filled:true,color:C[ink],points:[[x,y],[x+w-1,y+h-1]]})
 const dot=(ink,x,y)=>l(ink,[x,y])
 return {p,l,r,dot,ops,async flush(name,phase){recipes[name].operations.push({layer:recipes[name].layers.find(x=>x.id===layerId).name,phase,strokes:structuredClone(ops)})
   for(let i=0;i<ops.length;i+=80)await go('workflow.batch',{steps:ops.slice(i,i+80).map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
   ops.length=0
 }}
}
async function blank(name,width,height,names,anchor,collision){
 const {asset}=await go('asset.create',{name,width,height,category:'Nature props'})
 const assetId=asset.id,layers=[]
 for(const [i,name] of names.entries()){
  const id=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name})).layerId
  if(i===0)await go('layer.update',{assetId,layerId:id,patch:{name}})
  layers.push({name,id})
 }
 await go('asset.update',{assetId,patch:{anchor,pivot:anchor,collision,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','meadow','nature'],description:'Original SpriteForge native pixel drawing; upper-left light, separate ground shadow.'}})
 recipes[name]={width,height,anchor,collision,layers,operations:[]}
 return {assetId,layers,brush:i=>strokes(assetId,layers[i].id)}
}
const image=async(assetId,file,layerId)=>{const {data}=await go('render.preview',{assetId,...(layerId?{layerId}:{})});save(file,Buffer.from(data,'base64'));return data}

const tree=await blank('Meadow broadleaf',64,80,['Ground contact shadow','Trunk · branches and roots','Canopy · silhouette and shade','Canopy · crown planes','Canopy · leaf clusters'],[.5,70/80],{x:27,y:61,width:11,height:10})
const tn='Meadow broadleaf'
{
 const s=tree.brush(0),{p}=s
 p('green0',[[24,69],[28,67],[37,66],[44,68],[47,71],[43,73],[35,74],[28,73]])
 p('shadow',[[30,68],[36,67],[42,68],[45,70],[42,72],[34,72],[30,71]])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(1),{p,l}=s
 // Spreading root foot, taper, bent cleft and imperfect fork.
 p('outline',[[30,34],[36,35],[36,43],[41,43],[45,38],[48,40],[47,44],[40,51],[38,59],[38,64],[42,68],[43,69],[42,71],[38,72],[33,70],[28,72],[18,71],[21,69],[26,67],[29,65],[29,55],[26,48],[19,44],[19,40],[23,39],[31,46],[31,41]])
 p('wood0',[[31,36],[34,36],[35,44],[38,46],[45,41],[46,41],[44,45],[38,51],[36,58],[37,65],[40,69],[37,70],[34,68],[29,70],[21,71],[26,69],[30,66],[31,60],[30,53],[28,48],[22,43],[22,41],[30,46],[33,47]])
 p('wood1',[[31,42],[33,44],[33,54],[34,58],[33,65],[30,68],[28,69],[29,66],[31,59],[30,53],[28,48],[23,43],[24,43],[31,48]])
 p('wood2',[[31,49],[32,49],[33,54],[32,58],[32,63],[30,66],[31,61]])
 l('wood3',[31,54],[31,57]);l('wood2',[28,66],[25,68]);l('wood1',[37,66],[39,69])
 l('shadow',[35,50],[35,54],[36,57]);l('outline',[36,61],[35,63],[35,66])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(2),{p}=s
 // Stepped silhouette, no repeated circles: crown leans left, with three
 // uneven shoulder boughs and hanging right branch.
 p('outline',[[24,4],[31,4],[35,6],[40,7],[44,11],[48,11],[53,16],[53,18],[51,19],[54,20],[57,22],[60,28],[59,33],[61,36],[58,41],[54,43],[53,47],[49,49],[44,48],[40,51],[34,51],[30,49],[26,52],[21,50],[17,48],[12,48],[8,45],[7,41],[5,38],[7,37],[4,35],[3,32],[5,28],[3,24],[6,19],[10,17],[10,13],[15,10],[20,10],[20,7]])
 p('green0',[[24,5],[30,5],[35,7],[39,8],[43,12],[47,12],[52,17],[51,18],[50,19],[53,21],[56,23],[59,28],[58,33],[60,36],[57,40],[53,42],[52,46],[48,48],[44,47],[40,50],[34,50],[30,48],[26,51],[21,49],[17,47],[12,47],[9,44],[8,40],[6,38],[7,37],[5,35],[4,32],[6,28],[4,24],[7,20],[11,18],[11,14],[15,11],[20,11],[21,8]])
 p('green1',[[24,7],[31,6],[37,9],[42,13],[47,14],[51,19],[52,24],[55,27],[56,32],[53,35],[54,40],[49,43],[45,43],[41,46],[36,45],[31,47],[27,45],[23,47],[18,44],[12,45],[9,41],[8,36],[6,33],[8,28],[6,24],[9,21],[13,18],[13,15],[18,12],[22,11]])
 await s.flush(tn,'base')
}
await image(tree.assetId,'tree-baseline.png')
{
 const s=tree.brush(3),{p}=s
 // Eight irregular, overlapping bough masses. Deliberate broad
 // shadows under the upper crown and a lower-right shadow lobe.
 p('green0',[[39,31],[45,28],[51,30],[55,34],[54,39],[51,42],[45,41],[41,45],[36,43],[33,39],[35,35]])
 p('green1',[[40,29],[45,27],[49,29],[54,32],[55,35],[51,38],[48,39],[44,37],[40,39],[37,36],[37,33]])
 p('green0',[[10,34],[16,31],[23,35],[25,39],[22,44],[17,46],[12,44],[9,40]])
 p('green1',[[11,32],[16,31],[20,33],[23,36],[22,40],[19,42],[15,41],[12,43],[9,39],[9,35]])
 p('green0',[[23,39],[27,35],[33,36],[38,40],[39,44],[35,48],[30,47],[26,49],[23,46],[21,43]])
 p('green1',[[24,36],[29,34],[33,36],[36,39],[36,42],[33,45],[28,44],[25,46],[22,42]])
 // right shoulder broad cool shaded leafy patch
 p('green1',[[40,15],[44,14],[48,17],[51,21],[50,24],[54,27],[52,31],[47,33],[43,31],[40,33],[36,29],[36,23]])
 p('green2',[[40,16],[43,16],[47,19],[49,23],[47,25],[48,28],[45,30],[41,28],[38,29],[37,25],[38,20]])
 // central mass warm top-left, deep underside; irregular shape
 p('green0',[[23,22],[28,18],[34,18],[39,22],[43,28],[40,34],[35,35],[31,39],[26,36],[21,36],[19,31]])
 p('green2',[[23,21],[27,18],[33,18],[36,20],[40,25],[40,29],[37,32],[32,31],[30,35],[25,33],[21,34],[19,30],[20,25]])
 p('green3',[[24,21],[28,19],[32,20],[34,23],[32,25],[29,25],[27,28],[23,27],[21,25]])
 // left bough, broad and asymmetrical, overlaps central
 p('green0',[[8,18],[15,16],[21,18],[25,23],[24,29],[19,32],[14,31],[10,34],[6,30],[6,25]])
 p('green2',[[9,18],[14,16],[19,18],[22,21],[22,25],[19,28],[15,27],[12,30],[8,29],[6,25],[8,22]])
 p('green3',[[11,18],[15,17],[18,19],[20,21],[18,24],[15,23],[12,26],[9,25],[8,22]])
 // upper crown cap: distinct exposed planes, left-gold lit edge
 p('green0',[[17,12],[24,8],[32,9],[36,13],[37,17],[33,22],[27,22],[23,24],[18,21],[15,17]])
 p('green2',[[17,12],[22,8],[24,6],[29,7],[33,9],[35,12],[34,16],[31,20],[27,18],[23,21],[19,20],[16,16]])
 p('green3',[[19,12],[23,9],[27,8],[30,10],[31,13],[28,15],[25,14],[23,16],[19,15]])
 p('green2',[[30,9],[36,8],[40,11],[43,15],[41,19],[38,18],[35,21],[32,17]])
 p('green3',[[33,10],[36,10],[39,12],[40,14],[37,16],[34,14]])
 // front/low bough face softened with irregular muted light
 p('green2',[[11,34],[15,33],[19,35],[18,38],[15,39],[13,38],[11,39],[9,36]])
 p('green2',[[26,37],[30,36],[33,38],[33,41],[29,43],[26,42],[24,41]])
 p('green2',[[42,32],[44,30],[48,31],[49,34],[46,36],[43,34],[40,35]])
 await s.flush(tn,'refined')
}
{
 const s=tree.brush(4),{l,r,dot,p}=s
 // Grouped leaf dabs: selective highlights ride top-left surfaces.
 for(const [ink,pts] of [
  ['green4',[[22,11],[24,10],[26,10]]],['green4',[[20,13],[21,12]]],['green4',[[26,12],[28,12]]],
  ['green4',[[13,19],[14,18]]],['green4',[[10,22],[12,21]]],['green4',[[15,20],[16,20]]],
  ['green4',[[26,22],[28,21],[30,21]]],['green4',[[24,24],[25,23]]],
  ['green3',[[34,12],[36,11]]],['green3',[[38,16],[39,15]]],['green3',[[44,21],[46,20]]],
  ['green3',[[11,35],[13,34]]],['green3',[[16,36],[18,35]]],
  ['green3',[[27,39],[29,38]]],['green3',[[42,32],[43,31]]],
  ['green1',[[20,25],[21,24]]],['green1',[[29,28],[31,27]]],['green1',[[36,26],[38,25]]],
  ['green1',[[44,25],[46,24]]],['green1',[[47,34],[48,34]]],
  ['green0',[[17,43],[19,42]]],['green0',[[30,45],[32,44]]],['green0',[[50,40],[52,39]]],
 ])l(ink,...pts)
 // Small leaf clusters at cap and fringe, with deliberate grouped silhouette.
 p('green3',[[15,12],[17,11],[18,12],[18,13],[16,14],[15,13]])
 p('green2',[[7,20],[8,18],[10,18],[10,20],[9,21],[7,21]])
 p('green3',[[9,27],[11,26],[12,28],[10,29],[9,29]])
 p('green2',[[20,39],[22,38],[23,40],[21,41],[20,41]])
 p('green2',[[35,34],[37,33],[39,34],[38,36],[36,36]])
 p('green1',[[53,35],[55,34],[57,35],[56,37],[54,37]])
 p('green1',[[32,46],[34,45],[36,46],[35,48],[33,47]])
 await s.flush(tn,'refined')
}
// Final hand-polish after viewing first-pass at native size: vary leaf rhythms,
// replace long flat internal creases with staggered local dabs, soften only
// selected lit rim pixels, and keep the deep right/bottom shade.
{
 const s=tree.brush(4),{p,l,dot}=s
 p('green2',[[15,27],[17,26],[19,27],[19,29],[17,30],[15,29]])
 p('green2',[[18,31],[20,30],[22,31],[22,33],[20,34],[18,33]])
 p('green3',[[21,29],[23,28],[25,29],[24,31],[22,31],[21,30]])
 p('green3',[[29,25],[31,24],[32,25],[32,26],[30,27],[29,26]])
 p('green2',[[34,29],[36,28],[39,29],[39,31],[37,33],[35,32],[34,31]])
 p('green2',[[36,19],[38,18],[40,19],[39,21],[37,22],[36,21]])
 p('green3',[[30,14],[32,13],[34,14],[34,16],[32,17],[30,16]])
 p('green2',[[13,14],[15,13],[17,14],[16,16],[14,16],[13,15]])
 p('green3',[[6,24],[7,22],[9,22],[10,24],[8,25],[7,25]])
 p('green2',[[10,32],[11,31],[13,32],[12,34],[10,34]])
 p('green2',[[22,35],[24,34],[26,35],[26,37],[24,38],[22,37]])
 p('green1',[[43,38],[45,37],[47,38],[46,40],[43,41],[42,40]])
 p('green1',[[50,27],[51,26],[53,27],[54,29],[52,30],[50,29]])
 p('green1',[[39,44],[41,43],[43,44],[42,46],[40,47],[39,46]])
 p('green1',[[18,44],[20,43],[22,44],[21,46],[19,47],[18,46]])
 l('green2',[22,7],[24,5],[26,5]);l('green1',[5,23],[6,21]);l('green1',[11,14],[13,12])
 l('green3',[15,14],[16,14]);l('green4',[23,29],[24,29])
 l('green3',[35,29],[36,29]);l('green3',[38,20],[39,20])
 l('green1',[14,35],[15,36]);l('green2',[19,44],[20,44])
 // Leaf silhouettes, placed by hand, no procedural speckling.
 dot('green0',7,42);dot('green1',8,42);dot('green0',31,50);dot('green1',34,49);dot('green0',56,42)
 p('green2',[[17,20],[20,19],[22,20],[24,19],[25,20],[23,22],[21,22],[20,24],[18,23],[17,22]])
 p('green2',[[27,17],[30,17],[33,18],[35,20],[33,22],[30,21],[28,22],[26,20],[25,19]])
 p('green1',[[22,40],[24,39],[27,40],[30,39],[33,41],[37,41],[40,40],[43,41],[46,41],[44,44],[40,46],[37,46],[34,48],[31,46],[27,48],[24,46],[21,45]])
 p('green0',[[24,44],[27,43],[30,44],[33,43],[36,44],[39,43],[42,44],[40,46],[36,48],[34,49],[30,47],[27,50],[24,47]])
 p('green1',[[32,43],[34,42],[36,43],[35,45],[33,45]])
 l('green3',[20,21],[22,20]);l('green3',[29,19],[31,19])
 await s.flush(tn,'polish')
}
{
 const s=tree.brush(1),{l,p}=s
 // One short lit root and one crooked dark root, avoiding mirrored feet.
 l('wood2',[28,66],[26,68],[24,69]);l('wood3',[27,67],[26,68])
 l('wood1',[34,66],[36,68],[38,69]);l('wood0',[39,69],[42,70])
 l('shadow',[33,60],[33,63],[32,65]);l('wood2',[32,60],[31,63])
 await s.flush(tn,'polish')
}
const treeData=await image(tree.assetId,'tree.png')

const rock=await blank('Meadow granite',40,32,['Ground shadow','Rock · silhouette','Rock · faceted planes','Rock · cracks and moss'],[.5,25/32],{x:6,y:14,width:29,height:12})
const rn='Meadow granite'
{
 const s=rock.brush(0),{p}=s
 p('green0',[[8,24],[13,22],[25,22],[33,23],[37,26],[33,28],[23,29],[12,28],[7,27]])
 p('shadow',[[9,24],[16,23],[28,23],[33,25],[31,27],[18,28],[10,27]])
 await s.flush(rn,'base')
}
{
 const s=rock.brush(1),{p}=s
 p('outline',[[4,17],[6,11],[10,7],[10,5],[16,3],[22,4],[26,6],[28,6],[31,10],[34,11],[37,17],[36,22],[32,26],[21,27],[15,25],[9,25],[5,22]])
 p('stone0',[[5,17],[7,11],[11,8],[11,6],[16,4],[21,5],[26,7],[28,7],[31,11],[33,12],[36,17],[35,21],[31,25],[21,26],[15,24],[10,24],[6,21]])
 p('stone1',[[6,17],[8,12],[12,7],[16,5],[21,6],[24,7],[28,10],[33,13],[33,18],[30,21],[24,22],[20,24],[14,22],[9,22],[7,20]])
 await s.flush(rn,'base')
}
{
 const s=rock.brush(2),{p}=s
 // Broad upper-left face, sloping cool lower face, fractured height steps.
 p('stone2',[[7,13],[11,8],[17,6],[22,7],[25,10],[24,13],[20,17],[15,18],[11,16],[8,17]])
 p('stone3',[[9,12],[12,8],[17,7],[21,8],[23,10],[21,12],[17,15],[13,15],[10,14]])
 p('stone4',[[12,9],[16,7],[19,8],[17,10],[14,11],[11,11]])
 p('stone2',[[24,10],[28,10],[33,13],[34,16],[31,18],[27,18],[24,15]])
 p('stone1',[[24,15],[27,18],[32,18],[33,21],[30,24],[24,25],[21,23],[19,21]])
 p('stone0',[[21,21],[24,23],[29,22],[33,20],[33,23],[29,25],[21,26],[18,24]])
 p('stone1',[[7,18],[11,17],[15,19],[19,18],[20,21],[18,23],[14,23],[10,22],[8,22]])
 await s.flush(rn,'base')
}
await image(rock.assetId,'rock-baseline.png')
{
 const s=rock.brush(3),{p,l,r,dot}=s
 // Layered chipped slab texture, no random stipple or geometrical rings.
 l('stone1',[19,8],[21,9],[23,10],[24,12]);l('stone0',[24,12],[24,14],[23,15])
 l('stone3',[22,14],[20,16],[17,17]);l('stone2',[13,18],[15,19],[17,19])
 l('stone0',[11,17],[13,18],[13,20]);l('stone3',[9,14],[10,14],[12,15])
 l('stone1',[27,11],[28,13],[30,14]);l('stone3',[27,12],[29,13])
 l('stone0',[19,20],[20,21],[20,23]);l('stone2',[25,21],[28,21],[29,20])
 l('stone3',[14,11],[16,10],[18,10])
 // A small moss skirt linked to a north-facing ledge, plus lower cool edge.
 p('green0',[[6,18],[8,18],[10,20],[11,21],[13,21],[14,23],[11,24],[8,23],[6,21]])
 p('green1',[[7,18],[8,18],[9,20],[11,20],[12,22],[10,23],[8,22],[7,21]])
 l('green2',[7,19],[8,19]);l('green2',[9,21],[10,21])
 p('green0',[[24,24],[27,23],[29,23],[30,24],[28,25],[24,25]])
 l('green1',[25,24],[27,24])
 await s.flush(rn,'refined')
}
{
 const s=rock.brush(2),{p,l}=s
 // A cut face on the down-right shoulder and uneven ledge make the
 // boulder more crystalline than round; preserve the broad cap.
 p('stone1',[[28,9],[31,11],[34,12],[36,17],[33,18],[30,16],[27,15]])
 p('stone0',[[33,17],[36,17],[36,21],[32,25],[29,24],[31,21]])
 p('stone2',[[24,9],[28,8],[30,10],[32,12],[30,14],[27,13],[25,14]])
 p('stone3',[[11,7],[16,4],[20,5],[23,7],[22,9],[18,9],[15,11],[12,10]])
 p('stone4',[[12,7],[16,5],[19,6],[17,8],[14,9]])
 l('stone3',[12,8],[14,7],[17,6]);l('stone2',[8,12],[10,9])
 await s.flush(rn,'polish')
}
{
 const s=rock.brush(3),{l,p,dot}=s
 l('stone0',[31,15],[31,17],[30,19]);l('stone2',[32,15],[33,16])
 l('stone1',[15,16],[17,15],[18,15]);l('stone3',[13,12],[15,12])
 p('green1',[[9,20],[11,20],[12,21],[12,22],[10,22],[9,21]])
 await s.flush(rn,'polish')
}
const rockData=await image(rock.assetId,'rock.png')
for(const [slug,asset] of [['tree',tree],['rock',rock]])for(const [i,layer] of asset.layers.entries())await image(asset.assetId,slug+'-layer-'+i+'.png',layer.id)
for(const [slug,a,expected] of [['tree',tree,treeData],['rock',rock,rockData]]){
 const archived=await go('editable_asset.export',{assetId:a.assetId})
 save(slug+'.sfasset.zip',Buffer.from(archived.data,'base64'))
 const check=await go('editable_asset.preview',{data:archived.data})
 assert.equal(check.data,expected)
 const newProject=(await app.call('project.create',{name:slug+' archive verification'})).result.id
 const version=(await app.call('workspace.inspect',{projectId:newProject})).version
 const {assetId}= (await app.call('editable_asset.restore',{projectId:newProject,data:archived.data,fingerprint:check.fingerprint,expectedVersion:version})).result
 assert.equal((await app.call('render.preview',{projectId:newProject,assetId})).result.data,expected)
}
const file=await go('project.export_file');save('nature-tree-rock.spriteforge',Buffer.from(file.data,'base64'))
const imported=(await app.call('project.import_file',{data:file.data})).result.id
for(const [a,data] of [[tree,treeData],[rock,rockData]]){
 const reopen=(await app.call('render.preview',{projectId:imported,assetId:a.assetId})).result
 assert.equal(reopen.data,data)
 const digest=createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')
 recipes[a===tree?tn:rn].pngSha256=digest
}
save('nature-tree-rock-recipe.json',JSON.stringify({format:1,palette:Object.values(C),tileSize:32,lighting:'upper-left',assets:recipes},null,2))
console.log(JSON.stringify({nativeOnly:true,tree:tree.assetId,rock:rock.assetId,layerCounts:[tree.layers.length,rock.layers.length],exactRoundTrip:true,assets:Object.fromEntries(Object.entries(recipes).map(([k,v])=>[k,{sha256:v.pngSha256,strokes:v.operations.reduce((s,x)=>s+x.strokes.length,0)}]))}))
app.close()
