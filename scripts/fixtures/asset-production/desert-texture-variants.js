import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {createHash} from 'node:crypto'

const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot8-terrain-variants')
const base=resolve('sample/asset-production-pro/pilot7-terrain')
await mkdir(out,{recursive:true})
const palette='#382A32 #5C3E3D #845748 #A87558 #D09B6B #ECD0A0 #F9E5BD #864940 #AE6250 #D38966 #E6AA78 #6B5B52 #9B826A #C3A17B #E0C293 #28494B #3D6664 #658A79 #9DB49A #4E6146 #747C49 #A3A05E #C4BA7D #695B68 #9D8A8A #CDB99C'.split(' ')
const cols={m:'#E0C293',h:'#ECD0A0',d:'#C3A17B'}
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Saffron Courtyard · native terrain variations'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const write=(name,b)=>writeFile(join(out,name),b)
const sha=b=>createHash('sha256').update(b).digest('hex')
const canvas=()=>Array.from({length:32},()=>Array(32).fill(null))
const within=(x,y)=>x>=2&&y>=2&&x<=29&&y<=29
const put=(c,x,y,v)=>{if(within(x,y))c[y][x]=cols[v]}
function line(c,pts,v){
 for(let i=0;i<pts.length-1;i++){
  const [x0,y0]=pts[i],[x1,y1]=pts[i+1],n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))
  for(let j=0;j<=n;j++)put(c,Math.round(x0+(x1-x0)*(j/n||0)),Math.round(y0+(y1-y0)*(j/n||0)),v)
 }
}
function inside(x,y,poly){
 let hit=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j]
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit
 }
 return hit
}
function runs(c){
 const r=[]
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  const v=c[y][x];let e=x+1;while(e<32&&c[y][e]===v)e++
  if(v)r.push({x,y,length:e-x,color:v});x=e
 }
 return r
}
const variants=[]
async function author(material,slug,name,layers){
 const src=await readFile(join(base,'desert-'+material+'.png')),srcImg=decode(src)
 const sourceArchive=(await readFile(join(base,'desert-'+material+'.sfasset.zip'))).toString('base64')
 const preview=await go('editable_asset.preview',{data:sourceArchive});assert.equal(preview.data,src.toString('base64'))
 const expectedVersion=(await app.call('workspace.inspect',{projectId})).version
 const restored=await go('editable_asset.restore',{data:sourceArchive,fingerprint:preview.fingerprint,expectedVersion})
 const assetId=restored.assetId
 const ops=[]
 for(const [layerName,layer] of layers){
  const layerId=(await go('layer.create',{assetId,name:layerName})).layerId
  const data=runs(layer);assert.ok(data.length)
  await go('draw.pixel_runs',{assetId,layerId,runs:data});ops.push({layer:layerName,runs:data})
 }
 await go('asset.update',{assetId,patch:{name,description:'Original authored material alternative. Two-pixel edge band untouched; independent interior material forms; native editable pixel runs.'}})
 const data=(await go('render.preview',{assetId})).data,bytes=Buffer.from(data,'base64'),image=decode(bytes)
 const colors=new Set(palette.map(x=>x.slice(1).toLowerCase()))
 let changed=0,borderDifferences=0
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const at=(y*32+x)*4;assert.equal(image.data[at+3],255);assert.ok(colors.has(image.data.subarray(at,at+3).toString('hex')))
  if(image.data.readUInt32BE(at)!==srcImg.data.readUInt32BE(at)){changed++;if(!within(x,y))borderDifferences++}
 }
 assert.ok(changed>0&&borderDifferences===0)
 const archive=await go('editable_asset.export',{assetId})
 const review=await go('editable_asset.preview',{data:archive.data});assert.equal(review.data,data)
 const verifyId=(await app.call('project.create',{name:'Verify '+slug})).result.id
 const v=(await app.call('workspace.inspect',{projectId:verifyId})).version
 const reopened=await app.call('editable_asset.restore',{projectId:verifyId,data:archive.data,fingerprint:review.fingerprint,expectedVersion:v})
 assert.equal((await app.call('render.preview',{projectId:verifyId,assetId:reopened.result.assetId})).result.data,data)
 await write(slug+'.png',bytes)
 await write(slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 variants.push({material,slug,name,assetId,sha256:sha(bytes),changed,edgeBandDifferences:borderDifferences,exactArchiveRestoration:true,operations:ops})
 return image
}

function sandLayers(designs,grains){
 const c=canvas(),planes=canvas(),grit=canvas()
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++)put(c,x,y,'m')
 for(const [pts,v] of designs)line(planes,pts,v)
 for(const [pts,v] of grains)line(grit,pts,v)
 return [['Alternate sand bed',c],['Irregular wind-carved ripples',planes],['Scattered wear clusters',grit]]
}
function stoneLayers(slabs,wearMarks){
 const mortar=canvas(),faces=canvas(),bevel=canvas(),wear=canvas(),ids=Array.from({length:32},()=>Array(32).fill(-1))
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++)put(mortar,x,y,'d')
 // Author stone geometry over a complete 32px virtual tile, but never edit the edge band.
 for(const [i,{p,v}] of slabs.entries()){
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(inside(x+.5,y+.5,p)){ids[y][x]=i;put(faces,x,y,v)}
 }
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++){
  const id=ids[y][x]
  if(id<0){
    const neighbors=[ids[y-1][x],ids[y+1][x],ids[y][x-1],ids[y][x+1],ids[Math.max(0,y-2)][x],ids[Math.min(31,y+2)][x]]
    if(neighbors.every(n=>n<0))put(mortar,x,y,'m')
    continue
  }
  const upper=ids[y-1][x]!==id,left=ids[y][x-1]!==id,down=ids[y+1][x]!==id,right=ids[y][x+1]!==id
  if(down||right)put(bevel,x,y,'d')
  else if((upper||left)&&slabs[id].v==='m')put(bevel,x,y,'h')
 }
 for(const pts of wearMarks)for(const [x,y] of pts)if(ids[y]?.[x]>=0&&!bevel[y][x])put(wear,x,y,'d')
 return [['Alternate warm mortar',mortar],['Hand-shaped irregular slabs',faces],['Upper-left bevel highlights',bevel],['Surface chips',wear]]
}

try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
 // Sand B: a long split S crest with a short sheltered shadow below.
 await author('sand','desert-sand-ripple-b','Sun-baked sand · long wind crease',sandLayers([
  [[[1,8],[4,8],[7,10],[9,12],[14,13],[16,12],[18,11]],'h'],
  [[[21,10],[24,8],[27,8],[30,8]],'h'],
  [[[10,15],[13,15],[15,14]],'d'],
  [[[4,24],[7,23],[10,23],[13,24],[15,24]],'h']
 ],[[[[23,20],[24,20],[25,21]],'h'],[[[19,27],[20,27]],'h']]))
 // Sand C: short broken ripple fragments and localized grit instead of another long crest.
 await author('sand','desert-sand-ripple-c','Sun-baked sand · broken dune arcs',sandLayers([
  [[[1,8],[3,8],[5,7],[6,6]],'h'],
  [[[29,8],[27,8],[25,9]],'h'],
  [[[11,17],[14,17],[16,18]],'h'],
  [[[23,23],[25,24],[27,23]],'h'],
  [[[13,19],[15,19]],'d']
 ],[[[[17,5],[19,5],[20,6]],'h'],[[[7,13],[9,12]],'h'],[[[22,15],[23,15],[23,16]],'h'],[[[5,26],[7,25]],'h'],[[[17,27],[18,27]],'h'],[[[7,14],[8,14]],'d']]))
 // Flagstone B: formerly four primary slabs, now six distinct pieces;
 // maintain boundary color cues by respecting the perimeter stone forms.
 await author('flagstone','desert-flagstone-b','Worn flagstone · staggered six pieces',stoneLayers([
  {p:[[-1,-2],[15,-2],[16,5],[12,11],[8,13],[2,11],[-1,7]],v:'m'},
  {p:[[17,-2],[25,-2],[25,4],[20,8],[16,7]],v:'h'},
  {p:[[26,-1],[34,-2],[35,5],[30,10],[24,11],[21,9],[26,5]],v:'h'},
  {p:[[12,13],[17,8],[22,11],[21,15],[18,19],[13,19],[9,16]],v:'m'},
  {p:[[-3,12],[2,14],[7,16],[10,20],[12,24],[9,27],[2,27],[-3,24]],v:'h'},
  {p:[[23,12],[31,11],[34,16],[31,21],[26,26],[20,29],[15,26],[12,23],[18,20]],v:'m'}
 ],[[[6,4],[7,4],[8,5]],[[20,3],[20,4]],[[29,7],[28,7]],[[4,19],[5,20]],[[22,21],[23,22],[25,22]]]))
 // Flagstone C: broad slab with worn internal crack and irregular compact
 // stepping pieces; deliberately different topology from B.
 await author('flagstone','desert-flagstone-c','Worn flagstone · broken large slabs',stoneLayers([
  {p:[[-2,-2],[15,-2],[17,5],[17,10],[12,14],[7,13],[3,10],[-2,8]],v:'m'},
  {p:[[18,-2],[34,-2],[35,5],[31,9],[25,12],[19,11],[18,7]],v:'h'},
  {p:[[-3,11],[2,13],[8,15],[9,19],[6,21],[-2,20]],v:'h'},
  {p:[[-2,22],[7,22],[10,19],[14,20],[14,27],[8,29],[1,27],[-3,26]],v:'h'},
  {p:[[12,15],[19,12],[24,13],[25,19],[21,23],[15,20]],v:'m'},
  {p:[[26,13],[33,11],[35,18],[31,23],[25,25],[24,21]],v:'m'},
  {p:[[15,23],[22,24],[27,26],[24,30],[18,33],[13,29]],v:'m'}
 ],[[[4,6],[5,7],[5,8]],[[12,5],[11,6]],[[23,5],[25,6]],[[6,25],[7,26]],[[19,17],[19,18]],[[28,20]],[[20,28]]]))
 const project=await go('project.export_file')
 await write('desert-texture-variants.spriteforge',Buffer.from(project.data,'base64'))
 const restored=(await app.call('project.import_file',{data:project.data})).result.id
 for(const r of variants){
  const bytes=await readFile(join(out,r.slug+'.png'))
  assert.equal((await app.call('render.preview',{projectId:restored,assetId:r.assetId})).result.data,bytes.toString('base64'))
 }
 const tiles={}
 for(const material of ['sand','flagstone'])tiles[material]=[decode(await readFile(join(base,'desert-'+material+'.png')))]
 for(const r of variants)tiles[r.material].push(decode(await readFile(join(out,r.slug+'.png'))))
 const distance=(a,b)=>{let n=0;for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))n++;return n}
 const comparisons={}
 for(const [material,set] of Object.entries(tiles)){
  comparisons[material]=[distance(set[0],set[1]),distance(set[0],set[2]),distance(set[1],set[2])];assert.ok(comparisons[material].every(n=>n>0))
 }
 const contact=bitmap(3*32+2*6,2*32+6)
 for(const [y,material] of ['sand','flagstone'].entries())for(const [x,img] of tiles[material].entries())blit(contact,img,x*38,y*38)
 await write('desert-variant-sheet-native.png',png(contact))
 // Comparison ONLY of exact authored tiles in native mosaic; does not claim atlas renderer.
 for(const [material,set] of Object.entries(tiles)){
  const collage=bitmap(32*12+8,32*6)
  for(let y=0;y<6;y++)for(let x=0;x<6;x++){
   blit(collage,set[0],x*32,y*32)
   blit(collage,set[(x*7+y*13+(x*y)%3)%3],200+x*32,y*32)
  }
  await write(material+'-repetition-native.png',png(collage))
 }
 const report={format:1,palette,edgeBand:'two outermost pixels untouched',variants,comparisonChangedPixels:comparisons,exactPortableRestoration:true}
 await write('texture-variant-proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({variants:variants.map(({slug,sha256,changed,edgeBandDifferences})=>({slug,sha256,changed,edgeBandDifferences})),comparisons,exact:true}))
}finally{app.close()}
