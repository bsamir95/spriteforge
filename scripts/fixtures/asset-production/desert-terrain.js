import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const output=resolve(process.argv[2]??'sample/asset-production-pro/pilot7-terrain')
await mkdir(output,{recursive:true})
const write=(name,data)=>writeFile(join(output,name),data)
const app=studio({database:':memory:'})
const palette='#382A32 #5C3E3D #845748 #A87558 #D09B6B #ECD0A0 #F9E5BD #864940 #AE6250 #D38966 #E6AA78 #6B5B52 #9B826A #C3A17B #E0C293 #28494B #3D6664 #658A79 #9DB49A #4E6146 #747C49 #A3A05E #C4BA7D #695B68 #9D8A8A #CDB99C'.split(' ')
const projectId=(await app.call('project.create',{name:'Silk Road native terrain textures'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const sha=b=>createHash('sha256').update(b).digest('hex')
const period=31
const mod=n=>(n%period+period)%period
const canvas=()=>Array.from({length:period},()=>Array(period).fill(null))
function put(c,x,y,v){c[mod(y)][mod(x)]=v}
function line(c,pts,v){for(let i=0;i<pts.length-1;i++){
 const [x0,y0]=pts[i], [x1,y1]=pts[i+1],n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))
 for(let j=0;j<=n;j++)put(c,Math.round(x0+(x1-x0)*(j/n||0)),Math.round(y0+(y1-y0)*(j/n||0)),v)
}}
function inside(x,y,poly){
 let ok=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j]
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)ok=!ok
 }
 return ok
}
// Author actual sparse horizontal pixel runs. No PNG or arbitrary RGBA writes.
function runs(c){
 const r=[]
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  const color=c[mod(y)][mod(x)]
  let end=x+1
  while(end<32&&c[mod(y)][mod(end)]===color)end++
  if(color)r.push({x,y,length:end-x,color})
  x=end
 }
 return r
}
async function author(name,slug,layerList){
 const {asset}=await go('asset.create',{name,width:32,height:32,category:'Terrain base tiles'})
 const assetId=asset.id
 const layers=[]
 for(const [i,[name,c]] of layerList.entries()){
  const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId,name})).layerId
  if(i===0)await go('layer.update',{assetId,layerId,patch:{name}})
  const ops=runs(c)
  assert.ok(ops.length)
  const result=await go('draw.pixel_runs',{assetId,layerId,runs:ops})
  layers.push({name,id:layerId,runs:result.runs,pixels:result.changedPixels})
 }
 await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Original hand-authored periodic 31-index lattice sampled into native 32px tile. Editable material layers. Upper-left lighting. No imported pixels.'}})
 const data=(await go('render.preview',{assetId})).data
 const bytes=Buffer.from(data,'base64')
 const img=decode(bytes)
 const allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 for(let i=0;i<img.data.length;i+=4){assert.equal(img.data[i+3],255);assert.ok(allowed.has(img.data.subarray(i,i+3).toString('hex')))}
 const at=(x,y)=>img.data.readUInt32BE((y*32+x)*4)
 for(let i=0;i<32;i++){assert.equal(at(i,0),at(i,31));assert.equal(at(0,i),at(31,i))}
 await write(slug+'.png',bytes)
 const archive=await go('editable_asset.export',{assetId})
 await write(slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 const review=await go('editable_asset.preview',{data:archive.data})
 assert.equal(review.data,data)
 const verifyId=(await app.call('project.create',{name:slug+' independent editable verification'})).result.id
 const version=(await app.call('workspace.inspect',{projectId:verifyId})).version
 const restored=(await app.call('editable_asset.restore',{projectId:verifyId,data:archive.data,fingerprint:review.fingerprint,expectedVersion:version})).result.assetId
 assert.equal((await app.call('render.preview',{projectId:verifyId,assetId:restored})).result.data,data)
 return {assetId,slug,sha256:sha(bytes),layers,data}
}
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
 const sand=canvas(),dunes=canvas(),grains=canvas()
 for(let y=0;y<period;y++)for(let x=0;x<period;x++)sand[y][x]='#E0C293'
 // Quiet, long, asymmetric angular marks following a common wind direction.
 // Avoid repeating isolated high-contrast dots or long square grid seams.
 // More subdued than high-contrast dune outlines: only short low-contrast
 // highlights, a few associated shadow chips and scarce grit.
 for(const pts of [
  [[-4,7],[-1,8],[3,8],[5,7],[7,6],[10,6]],
  [[23,23],[25,22]],
 ])line(dunes,pts,'#ECD0A0')
 for(const pts of [
  [[1,10],[3,10]],
 ])line(dunes,pts,'#C3A17B')
 for(const [x,y,ink] of [[16,18,'#ECD0A0'],[17,18,'#ECD0A0'],[17,19,'#ECD0A0']])put(grains,x,y,ink)
 const bg=await author('Sun-baked sand','desert-sand',[['Warm sand ground',sand],['Wind-carved ripple planes',dunes],['Sparse grit clusters',grains]])
 const joints=canvas(),stone=canvas(),faces=canvas(),wear=canvas()
 for(let y=0;y<period;y++)for(let x=0;x<period;x++)joints[y][x]='#C3A17B'
 // Intentionally irregular masonry: varying widths, diagonally chipped corners,
 // modest local offsets. Some slabs cross the seam toroidally.
 const slabs=[
  {p:[[-3,-4],[7,-3],[16,-1],[18,5],[15,12],[8,15],[2,13],[-3,9]],v:'#E0C293'},
  {p:[[18,-2],[27,-4],[33,-2],[35,5],[32,9],[26,12],[18,11],[17,7]],v:'#ECD0A0'},
  {p:[[-4,13],[2,15],[8,17],[13,21],[12,27],[7,28],[-2,26],[-5,21]],v:'#ECD0A0'},
  {p:[[16,14],[24,13],[32,12],[35,16],[33,22],[27,26],[18,29],[13,26],[14,20]],v:'#E0C293'},
 ]
 const ids=Array.from({length:period},()=>Array(period).fill(-1))
 for(let i=0;i<slabs.length;i++){
  const {p,v}=slabs[i]
  const minX=Math.min(...p.map(z=>z[0])),maxX=Math.max(...p.map(z=>z[0])),minY=Math.min(...p.map(z=>z[1])),maxY=Math.max(...p.map(z=>z[1]))
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(inside(x+.5,y+.5,p)){
   put(stone,x,y,v);ids[mod(y)][mod(x)]=i
  }
 }
 const id=(x,y)=>ids[mod(y)][mod(x)]
 // Where mortar gaps grow broader, sand fills their centers; confined
 // contact shadows remain. This avoids a network of dark geometric gutters.
 for(let y=0;y<period;y++)for(let x=0;x<period;x++){
  if(id(x,y)>=0)continue
  const nearby=[id(x-1,y),id(x+1,y),id(x,y-1),id(x,y+1),id(x-2,y),id(x+2,y),id(x,y-2),id(x,y+2)]
  if(nearby.every(i=>i<0))put(joints,x,y,'#E0C293')
 }

 for(let y=0;y<period;y++)for(let x=0;x<period;x++){
  const i=id(x,y)
  if(i<0)continue
  // No black grid. Narrow lower-facing shadow and sparse upper-left bevels.
  const upper=id(x,y-1)!==i,left=id(x-1,y)!==i,down=id(x,y+1)!==i,right=id(x+1,y)!==i
  if(down||right)put(faces,x,y,'#C3A17B')
  else if((upper||left)&&slabs[i].v==='#E0C293')put(faces,x,y,'#ECD0A0')
 }
 // Sparse restrained wear chips, only on stone pixels and not on a seam.
 for(const pts of [[[5,4],[6,4],[7,5]],[[21,6],[22,7]],[[4,16],[5,17],[5,18]],[[23,18],[24,19]],[[6,28],[7,27]]]){
  for(const [x,y] of pts)if(id(x,y)>=0&&!faces[mod(y)][mod(x)])put(wear,x,y,'#C3A17B')
 }
 const fg=await author('Worn sandstone flagstones','desert-flagstone',[['Warm recessed mortar',joints],['Irregular slab faces',stone],['Directional bevels',faces],['Wear and chips',wear]])
 // Real Blob47 pipeline. Use a 20x15 test plaza rather than a single mask.
 const grid=[
 '00000000000000000000',
 '00000001000000000000',
 '00000011110000000000',
 '00000111111000000000',
 '00001111111100000000',
 '00011111111110000000',
 '00111111111111000000',
 '11111111111111111111',
 '11111111111111111111',
 '00111111111111000000',
 '00011111111110000000',
 '00001111111100000000',
 '00000111111000000000',
 '00000011110000000000',
 '00000001100000000000',
 ]
 const baseTiles={foregroundAssetId:fg.assetId,backgroundAssetId:bg.assetId,variants:true}
 const before=await app.call('workspace.inspect',{projectId})
 const preview=await app.call('tileset.preview',{projectId,baseTiles,grid})
 assert.equal(preview.version,before.version)
 assert.equal(preview.result.validation.seams,0)
 assert.equal(preview.result.tileset.authored.assignments.length,47)
 assert.equal(preview.result.validation.status,'Passed')
 assert.deepEqual(await app.call('tileset.preview',{projectId,baseTiles,grid}).then(x=>x.result),preview.result)
 const saved=await go('tileset.save',{baseTiles,grid,name:'Sandstone plaza · native base tiles'})
 const reopened=await go('tileset.preview',{assetId:saved.assetId})
 assert.deepEqual(reopened,preview.result)
 const pack=await go('tileset.export',{assetId:saved.assetId})
 const imported=await go('tileset.import',{data:pack.data})
 assert.deepEqual(await go('tileset.preview',{assetId:imported.assetId}),reopened)
 await write('desert-plaza-native.png',Buffer.from(preview.result.data,'base64'))
 await write('desert-blob47-atlas.png',Buffer.from(preview.result.sourceAtlasData,'base64'))
 await write('desert-tileset.zip',Buffer.from(pack.data,'base64'))
 const file=await go('project.export_file')
 await write('desert-terrain.spriteforge',Buffer.from(file.data,'base64'))
 const reId=(await app.call('project.import_file',{data:file.data})).result.id
 assert.equal((await app.call('render.preview',{projectId:reId,assetId:bg.assetId})).result.data,bg.data)
 assert.equal((await app.call('render.preview',{projectId:reId,assetId:fg.assetId})).result.data,fg.data)
 assert.deepEqual((await app.call('tileset.preview',{projectId:reId,assetId:saved.assetId})).result,reopened)
 const report={palette,savedMapId:saved.assetId,assets:[bg,fg].map(({data,...t})=>t),grid,validation:preview.result.validation,canonicalRoles:preview.result.tileset.authored.assignments.length,variants:preview.result.tileset.authored.variants.length,distinctMapIds:new Set(preview.result.map.cells).size,mapSha256:sha(Buffer.from(preview.result.data,'base64')),exactPreview:true,exactArchive:true,exactZip:true,exactProject:true}
 await write('terrain-proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({validation:report.validation,roles:report.canonicalRoles,variants:report.variants,mapIds:report.distinctMapIds,exact:true}))
}finally{app.close()}
