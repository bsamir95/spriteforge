import {studio} from '../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const target=resolve(process.argv[2]||'sample/foliage-pro');mkdirSync(target,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Wind-bent alder and juniper'})).result.id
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

const tn='Wind-bent alder', rn='Dwarf juniper'
// Optional comparison requires the separately integrated foliage-cluster module.
// Use the same native authored base, sample tool output, undo both edits, then
// continue the manual art. The canonical asset has no dependency on this tool.
async function compare(a,slug,w,h,size,plain){
 if(!process.argv.includes('--compare-tool'))return
 await go('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:0,y:0,width:w,height:h})
 const stats=await go('draw.foliage_clusters',{assetId:a.assetId,layerId:a.layers[2].id,baseColors:[C.green2],shadow:C.green1,mid:C.green2,highlight:C.green3,size,density:70,seed:42})
 assert.ok(stats.changedPixels>0)
 await image(a.assetId,slug+'-tool.png')
 await go('history.undo')
 await go('history.undo')
 assert.equal((await go('render.preview',{assetId:a.assetId})).data,plain)
 console.log(JSON.stringify({slug,changedPixels:stats.changedPixels,tones:stats.tones,exactUndo:true}))
}
const tree=await blank(tn,64,80,['Ground shadow','Forked bark','Canopy base','Canopy light planes','Leaf detail'],[.5,70/80],{x:26,y:61,width:12,height:11})
const rock=await blank(rn,40,40,['Ground shadow','Woody stem','Foliage base','Needles and planes'],[.5,33/40],{x:12,y:28,width:17,height:7})
{
 const s=tree.brush(0),{p}=s
 p('green0',[[23,69],[30,65],[36,66],[45,68],[48,71],[44,74],[34,74],[28,72],[22,72]])
 p('shadow',[[29,68],[35,67],[44,69],[45,71],[38,72],[30,71]])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(1),{p,l}=s
 // Forked trunk with three unevenly spaced, exposed boughs.
 p('outline',[[24,17],[29,16],[33,35],[38,34],[46,27],[49,28],[48,32],[41,38],[37,44],[36,55],[37,63],[41,68],[45,70],[40,71],[35,69],[32,71],[23,72],[20,70],[27,66],[29,61],[28,52],[25,46],[17,42],[11,36],[12,32],[16,32],[24,39],[29,40],[27,31]])
 p('wood0',[[25,19],[28,18],[32,37],[37,36],[46,29],[47,30],[40,37],[35,44],[34,54],[35,63],[39,68],[42,70],[37,69],[34,68],[32,70],[24,71],[23,70],[28,67],[30,61],[29,52],[26,45],[18,41],[13,35],[14,34],[17,35],[24,40],[30,42],[30,37]])
 p('wood1',[[26,20],[28,23],[30,36],[32,42],[31,49],[32,56],[33,62],[32,66],[28,68],[25,70],[28,66],[30,61],[29,52],[28,45],[19,40],[16,37],[17,37],[24,41],[30,43],[31,39]])
 l('wood2',[29,43],[31,46],[31,51],[30,54]);l('wood3',[30,55],[31,58],[31,61]);l('wood2',[31,64],[29,66],[27,67]);l('wood1',[35,43],[38,38],[42,35]);l('shadow',[34,54],[34,59],[35,62]);l('wood2',[20,40],[23,42])
 await s.flush(tn,'base')
}
{
 const s=tree.brush(2),{p}=s
 // Three discrete exposed branch crowns, top swept left with ragged sides.
 p('outline',[[18,3],[25,3],[31,6],[33,9],[38,10],[41,15],[39,17],[42,20],[41,25],[36,29],[31,29],[28,31],[22,29],[18,31],[13,30],[12,27],[8,26],[5,22],[6,19],[3,17],[4,12],[9,9],[11,6],[16,6]])
 p('green0',[[18,4],[25,4],[30,7],[32,10],[37,11],[40,15],[38,17],[41,20],[40,24],[36,28],[31,28],[28,30],[22,28],[18,30],[14,29],[13,26],[9,25],[6,22],[7,19],[4,17],[5,13],[10,10],[12,7],[17,7]])
 p('green2',[[13,8],[18,5],[25,5],[29,8],[31,11],[37,12],[39,15],[36,17],[39,20],[38,23],[34,25],[30,24],[26,27],[22,25],[18,28],[14,27],[12,23],[8,24],[7,21],[9,18],[5,17],[6,13],[11,11]])
 // lower-left branch has smaller horizontal crown, leaves drooping below branch.
 p('outline',[[12,28],[17,28],[21,30],[24,34],[25,39],[22,42],[23,45],[20,49],[14,50],[11,47],[7,48],[4,45],[3,41],[5,38],[3,35],[5,31],[9,30]])
 p('green0',[[12,29],[17,29],[20,31],[23,35],[24,39],[21,42],[22,45],[19,48],[14,49],[11,46],[7,47],[5,44],[4,41],[6,38],[4,35],[6,32],[10,31]])
 p('green2',[[12,30],[17,30],[20,32],[22,35],[22,39],[19,41],[20,44],[16,46],[13,43],[9,46],[6,43],[7,40],[5,36],[7,33]])
 // right branch is long and thin, not mirrored.
 p('outline',[[44,20],[49,19],[52,21],[56,21],[58,24],[61,26],[61,31],[58,34],[59,37],[55,40],[49,41],[46,39],[42,41],[38,39],[37,35],[33,33],[34,29],[38,26],[40,23]])
 p('green0',[[44,21],[49,20],[52,22],[56,22],[57,25],[60,26],[60,31],[57,34],[58,37],[55,39],[49,40],[46,38],[42,40],[39,38],[38,34],[34,33],[35,29],[39,27],[41,24]])
 p('green2',[[44,22],[49,21],[52,23],[55,23],[57,26],[59,27],[58,31],[55,33],[56,36],[52,37],[49,36],[45,38],[41,37],[40,33],[36,32],[37,29],[41,27]])
 await s.flush(tn,'base')
}
const alderPlain=await image(tree.assetId,'alder-plain.png')
await compare(tree,'alder',64,80,12,alderPlain)
{
 const s=tree.brush(3),{p,l}=s
 // Top crown shaded underside is continuous, no outlined individual circles.
 p('green1',[[8,20],[11,21],[15,20],[18,22],[21,21],[23,24],[27,22],[31,23],[34,21],[38,20],[38,23],[34,25],[30,24],[26,27],[22,25],[18,28],[14,27],[12,23],[9,24],[7,22]])
 p('green3',[[9,13],[13,11],[17,7],[22,6],[25,7],[27,9],[25,11],[21,12],[21,15],[17,15],[15,18],[11,17],[10,15]])
 p('green4',[[11,12],[15,10],[17,8],[21,7],[23,8],[21,10],[17,11],[15,13],[12,13]])
 p('green3',[[26,13],[28,10],[31,11],[33,13],[36,13],[38,15],[35,17],[31,17],[29,19],[25,18],[24,16]])
 p('green4',[[29,12],[31,12],[33,14],[30,15],[27,14]])
 p('green3',[[18,18],[21,16],[24,17],[26,20],[23,22],[19,21],[16,22],[14,20]])
 // lower-left bough, front plane catches light.
 p('green1',[[6,39],[9,40],[12,39],[15,41],[20,40],[20,44],[16,46],[13,43],[9,46],[6,43]])
 p('green3',[[7,34],[11,32],[15,31],[18,32],[20,35],[18,37],[15,36],[12,39],[8,38],[6,36]])
 p('green4',[[8,34],[12,32],[15,32],[16,33],[13,35],[9,35]])
 // right crown almost entirely under top canopy, narrower highlights.
 p('green1',[[39,31],[43,31],[46,33],[49,32],[52,34],[57,32],[56,36],[52,37],[49,36],[45,38],[41,37],[40,33]])
 p('green3',[[40,29],[43,26],[47,23],[50,23],[52,25],[54,25],[56,27],[53,29],[49,28],[47,30],[43,30]])
 p('green4',[[44,26],[47,24],[50,24],[51,25],[48,27],[45,27]])
 await s.flush(tn,'manual planes')
}
{
 const s=tree.brush(4),{p,l}=s
 // Irregular broad leaf clusters, selectively warm/bright upper rims.
 l('green4',[8,14],[9,13],[10,13]);l('green4',[17,14],[18,13],[19,13]);l('green3',[10,19],[12,18],[13,18])
 p('green3',[[25,9],[27,10],[27,12],[25,13],[23,12]])
 l('green4',[26,18],[27,17],[29,17]);l('green2',[32,21],[34,19],[35,19]);l('green3',[18,23],[20,22],[21,22])
 l('green4',[11,37],[12,36]);l('green3',[16,39],[17,38],[18,38]);l('green2',[9,43],[10,42])
 l('green4',[41,28],[42,27],[43,27]);l('green3',[54,30],[56,29],[57,29]);l('green2',[47,34],[49,33])
 await s.flush(tn,'manual details')
}
// Final bounded art polish: asymmetry in bough scale and leaf silhouettes.
{
 const s=tree.brush(2),{p}=s
 p('outline',[[29,31],[31,30],[34,30],[37,32],[38,35],[35,37],[32,36],[29,37],[27,35]])
 p('green0',[[29,32],[31,31],[34,31],[37,33],[37,35],[34,36],[32,35],[29,36],[28,35]])
 p('green2',[[30,32],[33,31],[35,32],[36,34],[34,35],[31,34],[29,35]])
 await s.flush(tn,'silhouette polish')
}
{
 const s=tree.brush(4),{p,l}=s
 l('green3',[30,32],[32,32],[33,33])
 // A few natural crown tips interrupt the smooth lobe outlines.
 p('green0',[[4,20],[6,18],[8,19],[8,21],[6,23],[4,23]])
 l('green2',[5,20],[6,19],[7,20]);l('green0',[20,4],[21,3],[23,3])
 p('green0',[[55,22],[57,21],[58,23],[57,25],[55,24]])
 l('green2',[56,23],[57,23]);l('green0',[4,43],[3,42],[3,40]);l('green2',[4,41],[5,40])
 // Broad, staggered clusters at warm left rims; avoid tiny uniform ticks.
 p('green3',[[14,17],[17,16],[19,16],[20,18],[17,19],[15,20],[13,19]])
 l('green4',[15,17],[17,17]);l('green2',[31,25],[33,24],[34,24])
 p('green3',[[45,28],[47,27],[49,28],[48,30],[46,31],[44,30]])
 await s.flush(tn,'silhouette polish')
}
await image(tree.assetId,'alder.png')
{
 const s=rock.brush(0),{p}=s
 p('green0',[[9,32],[17,30],[26,30],[32,32],[35,34],[30,36],[18,36],[11,34]])
 p('shadow',[[15,32],[23,31],[29,32],[31,34],[26,35],[17,35]])
 await s.flush(rn,'base')
}
{
 const s=rock.brush(1),{p,l}=s
 p('outline',[[17,21],[21,21],[22,29],[25,33],[21,34],[18,32],[14,34],[15,31],[17,28]])
 p('wood1',[[18,22],[20,22],[21,29],[23,32],[21,33],[18,31],[16,32],[18,28]])
 l('wood2',[18,27],[18,30],[16,32]);await s.flush(rn,'base')
}
{
 const s=rock.brush(2),{p}=s
 // Low wind-bent conifer, staggered needle tiers and jagged taper.
 p('outline',[[16,3],[19,3],[20,6],[24,9],[25,13],[28,14],[27,17],[33,20],[34,23],[32,24],[36,28],[35,31],[31,31],[28,29],[25,32],[21,31],[18,32],[15,30],[11,31],[9,29],[4,30],[3,28],[6,24],[4,23],[8,18],[7,16],[10,13],[10,10],[13,8],[14,5]])
 p('green0',[[16,4],[18,4],[19,7],[23,10],[24,14],[27,15],[26,17],[32,21],[33,23],[31,24],[35,28],[34,30],[31,30],[28,28],[25,31],[21,30],[18,31],[15,29],[11,30],[9,28],[5,29],[4,28],[7,24],[5,23],[9,18],[8,16],[11,13],[11,10],[14,8],[15,5]])
 p('green2',[[16,5],[18,5],[19,8],[22,10],[23,14],[25,16],[24,18],[29,20],[31,22],[29,24],[33,27],[32,28],[28,26],[25,29],[22,28],[18,29],[15,27],[11,28],[10,26],[6,27],[8,23],[7,22],[10,18],[10,15],[13,12],[13,9]])
 await s.flush(rn,'base')
}
const juniperPlain=await image(rock.assetId,'juniper-plain.png')
await compare(rock,'juniper',40,40,8,juniperPlain)
{
 const s=rock.brush(3),{p,l}=s
 // Cascading needle fans at descending heights; unbroken dark masses below each.
 p('green1',[[10,17],[14,17],[17,16],[20,17],[23,15],[24,18],[29,20],[31,22],[28,23],[24,21],[21,23],[17,21],[14,23],[10,21],[8,22]])
 p('green1',[[9,24],[13,24],[15,25],[19,23],[22,25],[27,24],[31,25],[33,27],[32,28],[28,26],[25,29],[22,28],[18,29],[15,27],[11,28],[10,26],[6,27]])
 p('green3',[[16,6],[18,7],[20,10],[18,12],[15,12],[13,14],[12,12],[14,9]])
 p('green4',[[16,6],[17,7],[17,9],[15,10],[14,10]])
 p('green3',[[13,15],[16,13],[20,13],[22,15],[24,17],[21,16],[18,18],[15,17],[12,19],[10,18]])
 p('green4',[[13,15],[16,14],[18,14],[17,15],[14,16]])
 p('green3',[[10,21],[14,19],[17,20],[20,19],[24,20],[27,22],[24,22],[22,24],[19,22],[16,24],[12,22],[9,24],[8,23]])
 l('green4',[10,21],[13,20],[15,20]);l('green3',[16,26],[18,25],[20,26]);l('green2',[25,26],[28,25]);l('green3',[23,11],[24,13])
 await s.flush(rn,'manual needles')
}
{
 const s=rock.brush(2),{p}=s
 p('outline',[[24,23],[27,22],[30,23],[33,24],[35,26],[37,27],[37,29],[35,30],[33,29],[32,31],[28,30],[27,28],[24,27]])
 p('green0',[[25,23],[27,23],[30,24],[33,25],[35,27],[36,28],[35,29],[33,28],[32,30],[29,29],[27,27],[25,26]])
 p('green2',[[26,24],[29,24],[31,25],[33,26],[31,28],[29,27],[27,26]])
 await s.flush(rn,'asymmetry polish')
}
{
 const s=rock.brush(3),{l}=s
 l('green3',[27,24],[29,25],[30,25]);l('green2',[33,27],[35,28])
 l('green3',[9,17],[11,16]);l('green4',[17,10],[18,10])
 await s.flush(rn,'asymmetry polish')
}
const treeData=await image(tree.assetId,'alder.png'),rockData=await image(rock.assetId,'juniper.png')
for(const [slug,asset] of [['alder',tree],['juniper',rock]])for(const [i,layer] of asset.layers.entries())await image(asset.assetId,slug+'-layer-'+i+'.png',layer.id)
for(const [slug,a,expected] of [['alder',tree,treeData],['juniper',rock,rockData]]){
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
const file=await go('project.export_file');save('foliage-alder-juniper.spriteforge',Buffer.from(file.data,'base64'))
const imported=(await app.call('project.import_file',{data:file.data})).result.id
for(const [a,data] of [[tree,treeData],[rock,rockData]]){
 const reopen=(await app.call('render.preview',{projectId:imported,assetId:a.assetId})).result
 assert.equal(reopen.data,data)
 const digest=createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')
 recipes[a===tree?tn:rn].pngSha256=digest
}
save('foliage-alder-juniper-recipe.json',JSON.stringify({format:1,palette:Object.values(C),tileSize:32,lighting:'upper-left',assets:recipes},null,2))
console.log(JSON.stringify({nativeOnly:true,tree:tree.assetId,rock:rock.assetId,layerCounts:[tree.layers.length,rock.layers.length],exactRoundTrip:true,assets:Object.fromEntries(Object.entries(recipes).map(([k,v])=>[k,{sha256:v.pngSha256,strokes:v.operations.reduce((s,x)=>s+x.strokes.length,0)}]))}))
app.close()
