import {studio} from '../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const target=resolve(process.argv[2]||'sample/alder-family-pro');mkdirSync(target,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Alder family shape variations'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={outline:'#342A32',shadow:'#503C42',wood0:'#694936',wood1:'#896047',wood2:'#B47B52',wood3:'#D9A36A',wood4:'#EAC58A',
 stone0:'#51505B',stone1:'#6B6870',stone2:'#8A8580',stone3:'#ADA49A',stone4:'#D1C5B0',
 green0:'#28483D',green1:'#3E6548',green2:'#58804D',green3:'#79A15A',green4:'#A9BC72',roof0:'#633E49',roof1:'#94534D',roof2:'#BD7459',roof3:'#DE9B70',teal0:'#31535A',teal1:'#47777C',teal2:'#70A2A0',teal3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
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

const tn='Wind-swept alder',rn='Twin-stem alder'
const tree=await blank(tn,64,80,['Ground shadow','Bent trunk','Windward canopy base','Canopy planes','Leaf clusters'],[.5,70/80],{x:26,y:62,width:12,height:10})
const rock=await blank(rn,64,80,['Ground shadow','Two stems','Twin canopy base','Canopy planes','Leaf clusters'],[.5,70/80],{x:24,y:62,width:16,height:10})
{
 const s=tree.brush(0),{p}=s
 p('green0',[[23,69],[30,65],[35,66],[42,66],[49,69],[48,73],[42,75],[34,74],[29,72],[23,72]])
 p('shadow',[[29,68],[34,67],[42,68],[46,70],[44,72],[35,72],[30,71]])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(1),{p,l}=s
 // The trunk is physically curved to the downwind left, not mirrored.
 p('outline',[[36,68],[41,68],[44,71],[39,72],[34,71],[30,72],[22,72],[20,70],[26,67],[29,63],[28,55],[24,48],[19,43],[17,36],[11,31],[7,28],[8,25],[13,25],[20,31],[23,39],[26,42],[26,34],[29,30],[33,26],[36,27],[36,30],[31,36],[30,44],[34,51],[36,58]])
 p('wood0',[[35,67],[40,69],[42,70],[39,71],[34,70],[30,71],[23,71],[22,70],[27,67],[30,63],[29,55],[25,48],[20,42],[18,36],[12,30],[9,27],[12,27],[19,32],[22,39],[27,44],[27,35],[30,31],[34,28],[35,29],[30,36],[29,44],[33,51],[35,58]])
 p('wood1',[[11,28],[17,31],[21,38],[23,42],[26,45],[27,49],[29,53],[32,58],[32,63],[31,67],[27,70],[25,70],[28,66],[30,63],[29,56],[25,49],[22,44],[20,40],[18,34],[13,30]])
 p('wood2',[[23,43],[26,46],[28,52],[31,57],[32,62],[31,65],[29,67],[30,63],[29,57],[26,51],[24,48]])
 l('wood3',[26,48],[27,51],[28,53]);l('wood2',[32,35],[30,39],[29,42]);l('shadow',[31,50],[33,56],[34,61]);l('wood1',[35,67],[38,70])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(2),{p}=s
 // Swept broad crown parallel to wind, offset far left. Exposed fork between crown tiers.
 p('outline',[[3,14],[6,10],[11,9],[15,5],[22,4],[27,6],[32,5],[38,8],[40,11],[45,13],[49,16],[50,21],[47,24],[42,25],[38,28],[32,27],[27,30],[22,27],[17,29],[13,27],[9,27],[5,23],[3,21],[4,17]])
 p('green0',[[4,14],[7,11],[12,10],[16,6],[22,5],[27,7],[32,6],[37,9],[39,12],[44,14],[48,17],[49,21],[46,23],[42,24],[38,27],[32,26],[27,29],[22,26],[17,28],[13,26],[9,26],[6,23],[4,21],[5,17]])
 p('green2',[[5,15],[8,12],[13,11],[17,7],[22,6],[27,8],[32,7],[37,10],[39,13],[43,15],[48,18],[47,21],[43,22],[38,25],[32,24],[27,27],[22,24],[17,26],[14,24],[10,24],[7,22],[5,20],[6,17]])
 // A narrow ragged flank bough swept left lower than crown.
 p('outline',[[3,31],[6,28],[11,28],[15,30],[19,29],[24,32],[28,36],[27,40],[23,42],[20,41],[16,44],[12,42],[7,42],[4,39],[3,35]])
 p('green0',[[4,31],[7,29],[11,29],[15,31],[19,30],[24,33],[27,36],[26,39],[23,41],[20,40],[16,43],[12,41],[8,41],[5,39],[4,35]])
 p('green2',[[5,32],[8,30],[11,30],[15,32],[19,31],[23,34],[26,36],[24,38],[20,38],[16,41],[13,39],[8,40],[6,38],[5,35]])
 // Right shoulder branch is considerably smaller to clarify wind direction.
 p('outline',[[36,20],[41,18],[46,20],[50,20],[53,23],[55,27],[53,30],[54,34],[50,37],[45,36],[42,38],[37,36],[34,33],[34,28],[32,25]])
 p('green0',[[36,21],[41,19],[46,21],[50,21],[52,24],[54,27],[52,30],[53,34],[50,36],[45,35],[42,37],[38,35],[35,33],[35,28],[33,25]])
 p('green2',[[36,22],[41,20],[46,22],[49,22],[51,25],[53,27],[50,30],[51,33],[47,34],[44,33],[41,35],[38,33],[36,30],[36,27],[34,25]])
 await s.flush(tn,'base')
}
await image(tree.assetId,'wind-plain.png')
{
 const s=tree.brush(3),{p}=s
 // Whole crown directional shadow beneath and cool downwind leaf masses.
 p('green1',[[5,19],[10,20],[15,18],[20,21],[24,20],[28,22],[33,21],[38,23],[43,20],[47,20],[43,22],[38,25],[32,24],[27,27],[22,24],[17,26],[14,24],[10,24],[7,22]])
 p('green3',[[7,15],[11,12],[15,11],[18,8],[22,7],[25,9],[26,12],[23,13],[19,13],[16,15],[12,15],[10,18],[7,17]])
 p('green4',[[9,13],[13,11],[18,9],[21,8],[23,9],[21,11],[17,12],[15,13],[11,14]])
 p('green3',[[26,10],[30,8],[33,9],[37,11],[39,14],[35,15],[31,14],[28,16],[25,14]])
 p('green4',[[29,10],[32,9],[35,11],[35,12],[31,12],[29,13]])
 p('green3',[[14,17],[18,15],[21,16],[25,15],[28,18],[25,20],[21,19],[18,21],[15,19],[12,20]])
 p('green3',[[37,15],[41,14],[44,16],[47,18],[43,20],[39,18],[36,19],[34,17]])
 p('green1',[[5,36],[9,37],[13,36],[17,38],[21,36],[25,36],[24,38],[20,38],[16,41],[13,39],[8,40],[6,38]])
 p('green3',[[6,32],[10,31],[13,32],[16,33],[20,32],[24,35],[20,36],[16,35],[12,37],[8,36],[6,35]])
 p('green4',[[8,32],[11,31],[14,32],[13,34],[9,34]])
 p('green1',[[35,29],[39,30],[43,29],[46,31],[51,30],[51,33],[47,34],[44,33],[41,35],[38,33]])
 p('green3',[[37,24],[41,21],[45,23],[49,23],[51,26],[48,28],[45,27],[41,29],[38,27],[35,25]])
 p('green4',[[38,24],[41,22],[44,23],[43,25],[39,25]])
 await s.flush(tn,'manual planes')
}
{
 const s=tree.brush(4),{p,l}=s
 l('green4',[12,16],[13,15],[15,15]);l('green3',[7,20],[9,19]);l('green3',[20,23],[23,22]);l('green4',[19,17],[21,16])
 l('green2',[30,24],[32,22],[34,22]);l('green3',[40,20],[42,19]);l('green4',[34,13],[35,13])
 l('green4',[9,35],[10,34]);l('green3',[15,39],[17,38]);l('green2',[22,37],[23,37])
 l('green4',[45,25],[46,24]);l('green3',[48,30],[49,29]);l('green2',[40,32],[41,32])
 await s.flush(tn,'leaf clusters')
}
{
 const s=tree.brush(2),{p}=s
 // Thin swept tips of left crown, broken horizontal silhouette.
 p('outline',[[4,11],[5,8],[9,7],[13,8],[16,9],[13,13],[8,15],[4,14]])
 p('green0',[[5,11],[6,9],[9,8],[12,9],[14,10],[12,12],[8,14],[5,13]])
 p('green2',[[6,10],[9,9],[12,10],[11,11],[8,12],[6,12]])
 p('outline',[[3,30],[3,27],[7,25],[10,26],[11,29],[7,33],[3,33]])
 p('green0',[[4,30],[4,28],[7,26],[9,27],[10,29],[7,32],[4,32]])
 p('green2',[[5,28],[7,27],[9,28],[7,30],[5,30]])
 await s.flush(tn,'windward tips')
}
{
 const s=tree.brush(4),{l,p}=s
 l('green3',[6,10],[8,9],[10,10]);l('green3',[5,28],[7,27])
 // Broad overlapping tapering leaf lobes, not tiny random specks.
 p('green3',[[10,18],[13,16],[16,16],[17,18],[15,20],[12,20],[9,21]])
 l('green4',[12,17],[14,17]);l('green2',[24,25],[26,23],[28,23])
 await s.flush(tn,'windward tips')
}
const treeData=await image(tree.assetId,'wind.png')
{
 const s=rock.brush(0),{p}=s
 p('green0',[[21,69],[26,66],[37,66],[45,67],[50,71],[46,74],[35,75],[27,73],[21,72]])
 p('shadow',[[27,69],[34,67],[42,68],[47,71],[44,73],[34,73],[29,72]])
 await s.flush(rn,'base')
}
{
 const s=rock.brush(1),{p,l}=s
 // Two genuine divergent trunks from same root flare; tall thin left stem.
 p('outline',[[20,12],[25,13],[26,29],[29,40],[30,49],[34,51],[35,45],[37,33],[42,23],[46,25],[42,34],[40,47],[39,57],[39,64],[43,68],[48,71],[43,72],[36,70],[32,72],[24,73],[19,71],[23,68],[26,65],[26,56],[25,48],[23,40],[21,32],[19,23]])
 p('wood0',[[21,14],[24,14],[25,29],[28,40],[29,50],[34,53],[36,46],[38,34],[43,25],[45,26],[41,34],[39,47],[38,57],[38,64],[42,69],[46,71],[43,71],[36,69],[32,71],[24,72],[21,71],[25,68],[27,65],[27,56],[26,48],[24,40],[22,32],[20,23]])
 p('wood1',[[21,16],[23,22],[24,31],[26,40],[27,46],[28,52],[30,56],[31,62],[31,66],[28,70],[24,71],[26,68],[28,65],[28,56],[26,48],[24,41],[22,32],[21,23]])
 p('wood1',[[42,27],[40,34],[38,43],[36,53],[34,58],[35,63],[37,65],[37,61],[36,58],[38,52],[39,44],[40,37],[44,28]])
 l('wood2',[23,25],[24,32],[26,39]);l('wood2',[27,46],[28,52],[29,55]);l('wood3',[29,58],[30,61],[30,64]);l('wood2',[30,66],[28,69]);l('wood2',[37,45],[36,50],[35,54]);l('shadow',[34,57],[34,61],[35,65])
 await s.flush(rn,'base')
}
{
 const s=rock.brush(2),{p}=s
 // Taller narrow top crown; unlike swept style this grows vertically.
 p('outline',[[16,3],[23,3],[28,5],[29,8],[34,10],[35,15],[33,18],[34,22],[31,25],[27,25],[24,28],[19,27],[15,28],[10,25],[9,21],[7,18],[8,13],[11,10],[11,6]])
 p('green0',[[16,4],[23,4],[27,6],[28,9],[33,11],[34,15],[32,18],[33,22],[30,24],[27,24],[24,27],[19,26],[15,27],[11,25],[10,21],[8,18],[9,13],[12,11],[12,7]])
 p('green2',[[16,5],[23,5],[26,7],[27,10],[32,12],[33,15],[31,18],[32,21],[29,23],[26,22],[24,25],[19,24],[15,25],[12,23],[11,20],[9,17],[10,14],[13,11],[13,8]])
 // Wide split sister crown lower right, clear open negative gap at upper stems.
 p('outline',[[40,11],[45,11],[48,13],[53,14],[55,18],[58,20],[59,25],[57,28],[59,32],[55,36],[50,36],[47,39],[41,37],[38,38],[33,35],[32,31],[30,27],[31,23],[35,20],[35,16]])
 p('green0',[[40,12],[45,12],[48,14],[53,15],[54,19],[57,21],[58,25],[56,28],[58,32],[55,35],[50,35],[47,38],[41,36],[38,37],[34,35],[33,30],[31,27],[32,23],[36,20],[36,17]])
 p('green2',[[40,13],[45,13],[48,15],[52,16],[53,19],[56,22],[57,25],[54,28],[56,31],[53,33],[49,33],[47,36],[41,34],[38,35],[35,33],[34,30],[32,27],[33,24],[37,21],[37,17]])
 // Near-facing left lower foliage reaches laterally off taller stem.
 p('outline',[[10,28],[15,26],[20,27],[24,29],[26,33],[30,35],[29,40],[26,43],[26,47],[22,51],[17,50],[14,52],[9,49],[6,49],[3,45],[4,40],[3,37],[6,32]])
 p('green0',[[10,29],[15,27],[20,28],[24,30],[25,34],[29,36],[28,40],[25,43],[25,47],[22,50],[17,49],[14,51],[9,48],[7,48],[4,45],[5,40],[4,37],[7,32]])
 p('green2',[[10,30],[15,28],[19,29],[23,31],[24,35],[27,36],[26,39],[23,42],[24,46],[21,48],[17,47],[14,49],[10,46],[7,46],[5,44],[6,40],[5,37],[8,33]])
 await s.flush(rn,'base')
}
await image(rock.assetId,'twin-plain.png')
{
 const s=rock.brush(3),{p}=s
 p('green1',[[10,18],[14,19],[18,18],[21,20],[25,19],[28,20],[32,19],[32,21],[29,23],[26,22],[24,25],[19,24],[15,25],[12,23],[11,20]])
 p('green3',[[11,14],[14,11],[16,7],[21,6],[24,8],[26,10],[24,13],[20,12],[17,15],[13,15],[11,17]])
 p('green4',[[14,10],[16,7],[20,6],[22,7],[20,10],[17,11],[14,12]])
 p('green3',[[22,15],[26,12],[29,12],[32,14],[32,17],[29,18],[26,17],[24,19],[21,17]])
 p('green4',[[26,13],[29,13],[30,14],[28,16],[25,15]])
 p('green1',[[33,27],[37,29],[41,28],[44,30],[48,29],[51,30],[55,27],[56,31],[53,33],[49,33],[47,36],[41,34],[38,35],[35,33],[34,30]])
 p('green3',[[35,23],[39,20],[40,16],[44,14],[48,16],[50,19],[48,21],[44,20],[42,23],[38,23],[36,26]])
 p('green4',[[38,20],[41,16],[44,15],[47,16],[46,18],[42,18],[40,21]])
 p('green3',[[47,23],[50,21],[53,21],[55,24],[54,27],[51,26],[49,28],[46,26]])
 p('green3',[[38,26],[41,24],[44,25],[46,27],[43,29],[40,28],[37,29]])
 p('green1',[[6,39],[10,41],[13,39],[16,42],[20,40],[24,42],[24,46],[21,48],[17,47],[14,49],[10,46],[7,46],[5,44]])
 p('green3',[[7,35],[10,32],[15,29],[19,30],[22,32],[22,35],[19,37],[15,35],[12,38],[9,37],[6,38]])
 p('green4',[[9,34],[13,31],[16,30],[18,31],[16,33],[12,34],[10,36]])
 p('green3',[[18,37],[21,35],[24,36],[26,39],[23,41],[20,40],[17,42],[15,40]])
 await s.flush(rn,'manual planes')
}
{
 const s=rock.brush(4),{l,p}=s
 l('green3',[13,17],[15,16]);l('green4',[18,14],[19,13]);l('green2',[23,23],[25,21]);l('green4',[29,17],[30,16])
 l('green4',[40,22],[41,21]);l('green3',[36,30],[38,29]);l('green4',[51,23],[52,23]);l('green2',[47,30],[48,29])
 l('green3',[8,40],[10,39]);l('green4',[17,34],[18,33]);l('green3',[17,44],[19,42]);l('green2',[11,46],[12,45])
 await s.flush(rn,'leaf clusters')
}
{
 const s=rock.brush(2),{p}=s
 // An irregular small middle bough partly overlaps split crowns,
 // maintaining the two-stem trunk silhouette.
 p('outline',[[23,24],[27,22],[31,23],[34,26],[35,29],[33,32],[29,32],[26,34],[22,32],[21,29]])
 p('green0',[[23,25],[27,23],[31,24],[33,27],[34,29],[32,31],[29,31],[26,33],[23,31],[22,29]])
 p('green2',[[24,25],[27,24],[30,25],[32,27],[32,29],[29,30],[26,31],[23,30],[23,28]])
 // Notch/shoulder at tall crown and longer irregular right-facing tip.
 p('outline',[[13,5],[14,3],[17,2],[21,3],[23,5],[20,8],[15,8]])
 p('green0',[[14,5],[15,4],[17,3],[21,4],[22,5],[20,7],[15,7]])
 p('green2',[[15,5],[17,4],[20,4],[20,6],[16,6]])
 await s.flush(rn,'split crown polish')
}
{
 const s=rock.brush(4),{l,p}=s
 p('green3',[[24,26],[27,24],[30,25],[31,27],[28,28],[25,28],[23,29]])
 l('green4',[25,26],[27,25]);l('green3',[15,5],[17,4],[19,5])
 p('green3',[[48,22],[50,19],[52,20],[54,22],[53,24],[50,24],[47,25]])
 await s.flush(rn,'split crown polish')
}
const rockData=await image(rock.assetId,'twin.png')
for(const [slug,asset] of [['wind',tree],['twin',rock]])for(const [i,layer] of asset.layers.entries())await image(asset.assetId,slug+'-layer-'+i+'.png',layer.id)
for(const [slug,a,expected] of [['wind',tree,treeData],['twin',rock,rockData]]){
 const archived=await go('editable_asset.export',{assetId:a.assetId})
 save(slug+'.sfasset.zip',Buffer.from(archived.data,'base64'))
 const check=await go('editable_asset.preview',{data:archived.data})
 assert.equal(check.data,expected)
 const newProject=(await app.call('project.create',{name:slug+' archive verification'})).result.id
 const version=(await app.call('workspace.inspect',{projectId:newProject})).version
 const {assetId}= (await app.call('editable_asset.restore',{projectId:newProject,data:archived.data,fingerprint:check.fingerprint,expectedVersion:version})).result
 assert.equal((await app.call('render.preview',{projectId:newProject,assetId})).result.data,expected)
}
for (const [a,name] of [[tree,tn],[rock,rn]]) {
 const spec=recipes[name],{width,height}=spec
 const raw=Buffer.from((await go('canvas.read_region',{assetId:a.assetId,x:0,y:0,width,height})).rgba,'base64')
 const allowed=new Set(Object.values(C).map(c=>c.toLowerCase()))
 let count=0,minX=width,minY=height,maxX=-1,maxY=-1
 for(let i=0;i<width*height;i++){
  const at=i*4,alpha=raw[at+3];assert.ok(alpha===0||alpha===255)
  if(alpha){
   count++;assert.ok(allowed.has('#'+raw.subarray(at,at+3).toString('hex')))
   const x=i%width,y=Math.floor(i/width)
   minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
  }
 }
 assert.ok(count>0&&minX>0&&minY>0&&maxX<width-1&&maxY<height-1)
 const inspected=(await go('asset.inspect',{assetId:a.assetId})).asset
 assert.deepEqual(inspected.anchor,spec.anchor);assert.deepEqual(inspected.pivot,spec.anchor)
 assert.deepEqual(inspected.collision,spec.collision)
 spec.bounds=[minX,minY,maxX,maxY];spec.opaquePixels=count
}
const file=await go('project.export_file');save('alder-family-variants.spriteforge',Buffer.from(file.data,'base64'))
const imported=(await app.call('project.import_file',{data:file.data})).result.id
for(const [a,data] of [[tree,treeData],[rock,rockData]]){
 const reopen=(await app.call('render.preview',{projectId:imported,assetId:a.assetId})).result
 assert.equal(reopen.data,data)
 const digest=createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')
 recipes[a===tree?tn:rn].pngSha256=digest
}
save('alder-family-variants-recipe.json',JSON.stringify({format:1,palette:Object.values(C),tileSize:32,lighting:'upper-left',assets:recipes},null,2))
console.log(JSON.stringify({nativeOnly:true,tree:tree.assetId,rock:rock.assetId,layerCounts:[tree.layers.length,rock.layers.length],exactRoundTrip:true,assets:Object.fromEntries(Object.entries(recipes).map(([k,v])=>[k,{sha256:v.pngSha256,strokes:v.operations.reduce((s,x)=>s+x.strokes.length,0)}]))}))
app.close()
