import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {createHash} from 'node:crypto'

const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot9-forest-materials')
await mkdir(out,{recursive:true})
const C={deep:'#3F5F48',greenDark:'#506F4F',greenShade:'#647F57',grass:'#68845A',greenRise:'#6E895D',greenLight:'#7C9765',greenTip:'#91A672',earthDeep:'#826B54',earthShade:'#94775C',planeShade:'#9D8163',earth:'#A68A6B',planeRise:'#AF9272',earthLight:'#B69A78',earthTip:'#C7AD88',stoneDeep:'#7D7C6B',stone:'#9A9180',stoneLight:'#B1A18B'}
const palette=Object.values(C),mod=n=>(n%31+31)%31
const canvas=()=>Array.from({length:31},()=>Array(31).fill(null))
const put=(c,x,y,key)=>{c[mod(y)][mod(x)]=C[key]}
function poly(c,points,key){
 const inside=(x,y)=>{let hit=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,ay]=points[i],[bx,by]=points[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit
 }return hit}
 for(let y=Math.min(...points.map(p=>p[1]));y<=Math.max(...points.map(p=>p[1]));y++)for(let x=Math.min(...points.map(p=>p[0]));x<=Math.max(...points.map(p=>p[0]));x++)if(inside(x+.5,y+.5))put(c,x,y,key)
}
function line(c,points,key){if(points.length===1)put(c,...points[0],key);for(let i=0;i<points.length-1;i++){
 const [ax,ay]=points[i],[bx,by]=points[i+1],n=Math.max(Math.abs(bx-ax),Math.abs(by-ay))
 for(let j=0;j<=n;j++)put(c,Math.round(ax+(bx-ax)*(j/n||0)),Math.round(ay+(by-ay)*(j/n||0)),key)
}}
const shift=(ps,x,y)=>ps.map(([px,py])=>[px+x,py+y])
const block=key=>Array.from({length:31},()=>Array(31).fill(C[key]))
function runs(c){
 const r=[]
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  const color=c[mod(y)][mod(x)];let e=x+1
  while(e<32&&c[mod(y)][mod(e)]===color)e++
  if(color)r.push({x,y,length:e-x,color});x=e
 }
 return r
}
function preserveBand(a,b){ // authored primary edge band copied to alternate, both native
 for(let i=0;i<a.length;i++)for(let y=0;y<31;y++)for(let x=0;x<31;x++)if(x<2||y<2||x>=30||y>=30)b[i][1][y][x]=a[i][1][y][x]
}
const tuftForms=[
 {shade:[[0,3],[1,0],[3,1],[3,3],[5,1],[6,2],[5,5],[1,5]],leaves:[[[1,1],[2,3],[2,4]],[[4,2],[3,4]],[[0,3],[1,4]]],tip:[[1,0],[1,1]]},
 {shade:[[0,1],[2,3],[3,0],[4,2],[6,1],[7,3],[4,5],[1,4]],leaves:[[[2,3],[1,2]],[[3,1],[4,3]],[[5,2],[5,3]]],tip:[[3,0],[3,1]]},
 {shade:[[0,3],[1,1],[3,2],[4,0],[5,2],[5,4],[2,5]],leaves:[[[1,2],[2,4]],[[4,1],[3,3],[3,4]]],tip:[[4,0],[4,1]]},
 {shade:[[0,2],[2,2],[3,0],[5,2],[5,4],[2,5],[0,4]],leaves:[[[0,2],[2,3]],[[3,1],[3,3]],[[4,2],[4,3]]],tip:[[3,0]]}
]
function grass(variant){
 const ground=block('grass'),patches=canvas(),clumps=canvas(),blades=canvas()
 const shapes=variant===0?[
  [[[1,2],[6,2],[9,5],[7,8],[3,9],[1,6]],'greenRise'],
  [[[12,11],[17,9],[21,11],[23,16],[20,19],[16,18],[13,15]],'greenShade'],
  [[[24,24],[28,21],[33,23],[34,27],[29,30],[25,28]],'greenRise'],
  [[[3,23],[7,20],[10,22],[9,26],[7,29],[3,28]],'greenShade'],
  [[[23,4],[27,3],[29,5],[28,8],[24,8]],'greenShade']
 ]:[
  [[[1,10],[7,9],[10,13],[9,16],[4,17],[2,14]],'greenShade'],
  [[[15,2],[19,3],[23,6],[21,10],[17,9],[13,6]],'greenRise'],
  [[[18,19],[22,17],[27,19],[29,23],[25,25],[20,24],[18,22]],'greenShade'],
  [[[3,22],[8,18],[12,20],[13,25],[10,29],[5,30],[3,26]],'greenRise'],
  [[[24,27],[28,25],[33,27],[33,31],[28,32],[25,30]],'greenRise']
 ]
 for(const [ps,k] of shapes)poly(patches,ps,k)
 const tufts=variant===0?[[3,6,0],[20,7,2],[10,20,1],[-2,17,3]]:[[11,3,2],[4,17,3],[22,23,0]]
 for(const [x,y,f] of tufts){
  const form=tuftForms[f]
  poly(clumps,shift(form.shade,x,y),'greenShade')
  for(const p of form.leaves)line(blades,shift(p,x,y),'greenLight')
  line(blades,shift(form.tip,x,y),'greenRise')
  line(clumps,shift([[2,4],[3,4]],x,y),'greenDark')
 }
 const details=variant===0?[[[15,3],[16,3]],[[16,25],[17,24]],[[27,10],[28,11]]]:[[[13,12],[14,12]],[[20,28],[21,28]],[[27,6],[28,7]]]
 for(const pts of details)line(blades,pts,'greenRise')
 return [['Moss grass bed',ground],['Subtle connected grass planes',patches],['Sparse irregular tuft clusters',clumps],['Upper-left blade glints',blades]]
}

function stone(c,bevel,shape){
 const {p,mid}=shape;poly(c,p,mid)
 // Individual stone faces follow the same sun: one short angled top glint,
 // lower-right contact shadow. No high contrast outline around every stone.
 const peak=p.reduce((a,b)=>b[1]<a[1]?b:a)
 const left=p.reduce((a,b)=>b[0]<a[0]?b:a)
 const bottom=p.reduce((a,b)=>b[1]>a[1]?b:a)
 const right=p.reduce((a,b)=>b[0]>a[0]?b:a)
 line(bevel,[[left[0]+1,left[1]],peak,[peak[0]+1,peak[1]]],shape.dust?'earthLight':'stoneLight')
 line(bevel,[[bottom[0]-1,bottom[1]-1],[bottom[0],bottom[1]-1],[right[0]-1,right[1]]],shape.dust?'earthShade':'earthDeep')
}
function path(variant){
 const ground=block('earth'),planes=canvas(),rock=canvas(),bevel=canvas(),grit=canvas()
 const rough=variant===0?[
  [[[2,5],[7,4],[12,5],[13,8],[11,11],[5,11],[2,8]],'earthLight'],
  [[[18,3],[23,2],[27,4],[28,8],[25,11],[19,10],[17,6]],'earthShade'],
  [[[11,17],[16,14],[20,15],[22,19],[18,23],[14,21]],'earthLight'],
  [[[-1,23],[5,22],[8,24],[7,28],[2,30],[-3,28]],'earthShade'],
  [[[25,24],[29,21],[33,23],[34,27],[28,28]],'earthLight']
 ]:[
  [[[6,3],[12,2],[16,5],[16,8],[10,10],[5,7]],'earthShade'],
  [[[16,12],[20,10],[24,11],[27,16],[22,19],[18,17]],'earthLight'],
  [[[2,15],[6,12],[10,14],[9,18],[5,20],[2,18]],'earthLight'],
  [[[10,24],[15,21],[20,24],[22,27],[17,30],[12,29]],'earthShade'],
  [[[24,24],[29,23],[33,26],[31,30],[26,30]],'earthLight']
 ]
 for(const [p,k] of rough)poly(planes,p,k==='earthShade'?'planeShade':'planeRise')
 const stones=variant===0?[
 {p:[[3,5],[6,4],[10,5],[11,8],[8,10],[4,9],[2,7]],mid:'stone'},
 {p:[[16,12],[18,11],[20,12],[19,14],[16,14]],mid:'stoneDeep',dust:true},
 {p:[[18,23],[23,21],[27,23],[26,26],[22,28],[17,26]],mid:'stone'},
 {p:[[29,15],[31,14],[34,15],[33,17],[29,18],[28,17]],mid:'stone',dust:true}
 ]:[
 {p:[[9,3],[12,3],[15,6],[13,9],[8,9],[6,6]],mid:'stone'},
 {p:[[4,19],[6,18],[8,20],[6,22],[3,21]],mid:'stoneDeep',dust:true},
 {p:[[19,13],[22,12],[26,14],[25,17],[20,18],[17,16]],mid:'stone',dust:true},
 {p:[[12,26],[15,24],[17,26],[16,28],[13,29],[11,28]],mid:'stoneDeep',dust:true}
 ]
 for(const s of stones)stone(rock,bevel,s)
  const marks=variant===0?[
  [[[13,8],[14,9]],'earthLight'],[[[15,6],[16,6]],'earthShade'],[[[5,12],[6,12]],'earthShade'],[[[15,26],[17,26]],'earthLight'],[[[27,18],[27,19]],'earthShade']
 ]:[
  [[[3,8],[4,8]],'earthLight'],[[[19,6],[20,6]],'earthShade'],[[[15,18],[16,19]],'earthShade'],[[[23,28],[24,28]],'earthShade'],[[[28,5],[28,6]],'earthLight']
 ]
 for(const [pts,k] of marks)line(grit,pts,k)
 return [['Weathered earthy road',ground],['Soft worn surface patches',planes],['Embedded irregular stones',rock],['Selective directional bevels',bevel],['Small wear and grit',grit]]
}

const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Forest rocky trail · original native materials'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(name,b)=>writeFile(join(out,name),b)
const results=[]
async function author(slug,name,parts){
 const {asset}=await go('asset.create',{name,width:32,height:32,category:'Forest terrain material'})
 const assetId=asset.id,operations=[]
 for(const [i,[layerName,c]] of parts.entries()){
  const layerId=i?(await go('layer.create',{assetId,name:layerName})).layerId:asset.layers[0].id
  if(!i)await go('layer.update',{assetId,layerId,patch:{name:layerName}})
  const ops=runs(c);assert.ok(ops.length)
  await go('draw.pixel_runs',{assetId,layerId,runs:ops});operations.push({layerName,runs:ops})
 }
 await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Original authored forest terrain, native 32px period31 exact edges, low contrast grouped forms and upper-left light.'}})
 const data=(await go('render.preview',{assetId})).data,b=Buffer.from(data,'base64'),image=decode(b)
 assert.equal(image.w,32);assert.equal(image.h,32)
 const allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 for(let i=0;i<image.data.length;i+=4){assert.equal(image.data[i+3],255);assert.ok(allowed.has(image.data.subarray(i,i+3).toString('hex')))}
 const at=(x,y)=>image.data.readUInt32BE((y*32+x)*4)
 for(let i=0;i<32;i++){assert.equal(at(i,0),at(i,31));assert.equal(at(0,i),at(31,i))}
 const archive=await go('editable_asset.export',{assetId}),review=await go('editable_asset.preview',{data:archive.data})
 assert.equal(review.data,data)
 const dest=(await app.call('project.create',{name:'Validate '+slug})).result.id
 const r=await app.call('editable_asset.restore',{projectId:dest,data:archive.data,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:dest})).version})
 assert.equal((await app.call('render.preview',{projectId:dest,assetId:r.result.assetId})).result.data,data)
 await write(slug+'.png',b);await write(slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 const result={slug,name,assetId,sha256:sha(b),operations,image,data,exactArchive:true};results.push(result)
 return result
}
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 const g0=grass(0),g1=grass(1);preserveBand(g0,g1)
 const p0=path(0),p1=path(1);preserveBand(p0,p1)
 const a=await author('forest-grass-a','Moss grass · glade',g0)
 const b=await author('forest-grass-b','Moss grass · scattered tufts',g1)
 const c=await author('forest-rocky-path-a','Rocky woodland path · broad gravel',p0)
 const d=await author('forest-rocky-path-b','Rocky woodland path · scattered stones',p1)
 const compare=(x,y)=>{
  let changed=0,band=0
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){const k=(j*32+i)*4;if(x.image.data.readUInt32BE(k)!==y.image.data.readUInt32BE(k)){changed++;if(i<2||i>=30||j<2||j>=30)band++}}
  assert.equal(band,0);assert.ok(changed>=30);return{changed,edgeBandDifferences:band}
 }
 const differences={grass:compare(a,b),path:compare(c,d)}
 const file=await go('project.export_file');await write('forest-materials.spriteforge',Buffer.from(file.data,'base64'))
 const imported=(await app.call('project.import_file',{data:file.data})).result.id
 for(const q of results)assert.equal((await app.call('render.preview',{projectId:imported,assetId:q.assetId})).result.data,q.data)
 const sheet=bitmap(70,70);for(const [j,q] of results.entries())blit(sheet,q.image,j%2*38,Math.floor(j/2)*38)
 await write('forest-material-sheet-native.png',png(sheet))
 const grid=Array.from({length:24},(_,y)=>Array.from({length:24},(_,x)=>{
  const center=10+Math.round(5*Math.sin(y*.27));return Math.abs(x-center)<2||(Math.abs(y-12)<2&&x>center&&x<21)||(x-7)**2+(y-5)**2<14?'1':'0'
 }).join(''))
 const input={foregroundAssetId:c.assetId,backgroundAssetId:a.assetId,foregroundVariantAssetIds:[d.assetId],backgroundVariantAssetIds:[b.assetId],variants:true}
 const preview=await go('tileset.preview',{baseTiles:input,grid})
 assert.equal(preview.validation.seams,0);assert.equal(preview.validation.status,'Passed')
 await write('forest-trail-map-native.png',Buffer.from(preview.data,'base64'))
 await write('forest-material-proof.json',JSON.stringify({palette,differences,assets:results.map(({image,data,...r})=>r),map:{grid,validation:preview.validation,sha256:sha(Buffer.from(preview.data,'base64'))},exactProject:true},null,2)+'\n')
 console.log(JSON.stringify({assets:results.map(({slug,sha256})=>({slug,sha256})),differences,validation:preview.validation,exactProject:true}))
}finally{app.close()}
