import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot10-quiet-materials')
const former=resolve('sample/asset-production-pro/pilot9-forest-materials')
await mkdir(out,{recursive:true})
const C={grass:'#68845A',shade:'#647F57',rise:'#6E895D',deep:'#506F4F',blade:'#7C9765',earth:'#A68A6B',earthShadow:'#94775C',earthPlaneD:'#9D8163',earthPlaneL:'#AF9272',earthLight:'#B69A78',stoneDeep:'#7D7C6B',stone:'#9A9180',stoneLight:'#B1A18B'}
const palette=Object.values(C),canvas=()=>Array.from({length:32},()=>Array(32).fill(null))
const put=(t,x,y,k)=>{if(x>=2&&y>=2&&x<=29&&y<=29)t[y][x]=C[k]}
function poly(t,ps,k){
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++){
  let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){
   const [ax,ay]=ps[i],[bx,by]=ps[j];if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax)yes=!yes
  }if(yes)put(t,x,y,k)
 }
}
function line(t,ps,k){
 if(ps.length===1)put(t,...ps[0],k)
 for(let i=0;i<ps.length-1;i++){
  const [ax,ay]=ps[i],[bx,by]=ps[i+1],n=Math.max(Math.abs(bx-ax),Math.abs(by-ay));for(let j=0;j<=n;j++)put(t,Math.round(ax+(bx-ax)*(j/n||0)),Math.round(ay+(by-ay)*(j/n||0)),k)
 }
}
const bg=k=>Array.from({length:32},()=>Array(32).fill(C[k]))
function runs(t){const r=[];for(let y=0;y<32;y++)for(let x=0;x<32;){const color=t[y][x];let e=x+1;while(e<32&&t[y][e]===color)e++;if(color)r.push({x,y,length:e-x,color});x=e};return r}
const shift=(p,x,y)=>p.map(([a,b])=>[a+x,b+y])
function tuft(t,x,y,shape){
 // Four or five deliberately connected pixels. Different leaf lengths, no dark rim.
 const forms=[
  {under:[[0,2],[2,1],[3,2]],blades:[[[0,0],[1,2]],[[3,0],[2,2]]],touch:[[2,2]]},
  {under:[[0,3],[2,2],[4,3]],blades:[[[0,1],[2,3]],[[3,0],[3,2]]],touch:[[3,3]]},
  {under:[[1,1],[2,2],[3,2]],blades:[[[0,0],[1,1]],[[3,0],[2,2]]],touch:[[2,2]]}
 ]
 const f=forms[shape]
 poly(t,shift([[0,2],[1,0],[3,1],[4,3],[1,4]],x,y),'shade')
 line(t,shift(f.under,x,y),'rise')
 for(const [i,p] of f.blades.entries())line(t,shift(p,x,y),i?'rise':'blade')
 line(t,shift(f.touch,x,y),'deep')
}
function meadow(v){
 const p=canvas(),tufts=canvas()
 const planes=[
  [
   [[[3,3],[8,2],[14,4],[14,7],[10,10],[5,9],[3,6]],'rise'],
   [[[19,21],[25,20],[28,23],[25,27],[21,28],[18,25]],'shade']
  ],
  [
   [[[17,4],[22,3],[27,6],[27,9],[23,11],[17,9],[15,6]],'shade'],
   [[[4,19],[8,17],[13,19],[15,23],[11,26],[5,24]],'rise']
  ],
  [
   [[[6,8],[13,6],[20,9],[21,13],[16,16],[10,15],[5,12]],'shade'],
   [[[22,25],[27,23],[29,26],[26,29],[23,29]],'rise']
  ]
 ][v]
 for(const [ps,k] of planes)poly(p,ps,k)
 const groups=[[[6,8,0],[24,23,2]],[[19,7,1]],[[7,22,2]]][v]
 for(const [x,y,f] of groups)tuft(tufts,x,y,f)
 for(const [x,y] of [[[19,16],[20,16]],[[26,20],[27,20]],[[5,4],[6,4]]][v])put(tufts,x,y,'rise')
 return [['Quiet moss bed',bg('grass')],['Broad subtle shade clusters',p],['Isolated low contrast blades',tufts]]
}
function track(v){
 const patch=canvas(),embedded=canvas(),details=canvas()
 const patches=[
  [
   [[[4,4],[11,3],[15,5],[14,8],[9,10],[5,9]],'earthPlaneL'],
   [[[18,19],[24,17],[29,19],[29,23],[24,26],[19,24]],'earthPlaneD']
  ],
  [
   [[[15,4],[21,3],[26,5],[28,8],[25,11],[19,11]],'earthPlaneD'],
   [[[3,22],[7,19],[12,19],[16,23],[15,27],[8,29],[4,27]],'earthPlaneL']
  ],
  [
   [[[6,9],[12,6],[17,7],[19,12],[15,15],[9,15],[5,12]],'earthPlaneL'],
   [[[21,24],[26,22],[29,24],[28,28],[23,29]],'earthPlaneD']
  ]
 ][v]
 for(const [ps,k] of patches)poly(patch,ps,k)
 const stones=[
  [
   {p:[[6,8],[9,7],[12,9],[11,11],[7,12],[5,10]],hi:[[6,9],[8,8],[9,8]],sh:[[8,11],[10,10]],c:'stone'},
   {p:[[22,24],[24,23],[26,25],[24,27],[22,26]],hi:[[22,25],[24,24]],sh:[[24,26]],c:'stoneDeep'}
  ],
  [
   {p:[[17,7],[21,6],[23,8],[22,11],[18,12],[15,10]],hi:[[17,8],[20,7],[21,7]],sh:[[19,11],[21,10]],c:'stone'},
   {p:[[6,22],[8,21],[10,22],[9,24],[6,24]],hi:[[7,22]],sh:[[8,23]],c:'stoneDeep'}
  ],
  [
   {p:[[11,10],[14,9],[17,10],[17,12],[14,14],[10,13],[9,12]],hi:[[10,12],[12,10],[14,10]],sh:[[13,13],[16,12]],c:'stone'}
  ]
 ][v]
 for(const s of stones){poly(embedded,s.p,s.c);line(details,s.hi,'stoneLight');line(details,s.sh,'earthShadow')}
 const grit=[
  [[[13,24],[15,24]],[[25,5]]],
  [[[27,21],[28,21]],[[8,7]]],
  [[[24,25],[25,25]],[[6,26]],[[20,5]]]
 ][v];for(const ps of grit)line(details,ps,'earthLight')
 // Contact/guide color exists in family, but deep shadow appears only under small stone faces.
 if(v===2)put(details,16,12,'stoneDeep')
 return [['Quiet compact loam',bg('earth')],['Open subtle worn planes',patch],['One or two embedded stones',embedded],['Small glints and shadows',details]]
}
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Quiet meadow and soft loam track'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(name,b)=>writeFile(join(out,name),b)
const results=[]
async function author(slug,name,parts,dominant,material){
 const {asset}=await go('asset.create',{name,width:32,height:32,category:'Quiet natural terrain'})
 const assetId=asset.id,operations=[]
 for(const [i,[lname,c]] of parts.entries()){
  const layerId=i?(await go('layer.create',{assetId,name:lname})).layerId:asset.layers[0].id
  if(!i)await go('layer.update',{assetId,layerId,patch:{name:lname}})
  const ops=runs(c);assert.ok(ops.length)
  await go('draw.pixel_runs',{assetId,layerId,runs:ops});operations.push({layerName:lname,runs:ops})
 }
 await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Original sparse native texture. Quiet ground plane and selective upper-left cluster accents. Exact two-pixel common edge.'}})
 const data=(await go('render.preview',{assetId})).data,b=Buffer.from(data,'base64'),image=decode(b),allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 let accents=0,band=0
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4;assert.equal(image.data[i+3],255);const hex=image.data.subarray(i,i+3).toString('hex');assert.ok(allowed.has(hex))
  if(hex!==C[dominant].slice(1).toLowerCase()){accents++;if(x<2||y<2||x>=30||y>=30)band++}
 }
 assert.equal(band,0)
 const archive=await go('editable_asset.export',{assetId}),review=await go('editable_asset.preview',{data:archive.data});assert.equal(review.data,data)
 const dest=(await app.call('project.create',{name:'Verify '+slug})).result.id,r=await app.call('editable_asset.restore',{projectId:dest,data:archive.data,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:dest})).version})
 assert.equal((await app.call('render.preview',{projectId:dest,assetId:r.result.assetId})).result.data,data)
 await write(slug+'.png',b);await write(slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 const row={slug,name,material,assetId,sha256:sha(b),nonBasePixels:accents,edgeBandDifferences:band,operations,image,data,exactArchive:true}
 results.push(row);return row
}
async function restoreOld(slug){
 const data=(await readFile(join(former,slug+'.sfasset.zip'))).toString('base64'),r=await go('editable_asset.preview',{data})
 assert.equal(r.data,(await readFile(join(former,slug+'.png'))).toString('base64'))
 return (await go('editable_asset.restore',{data,fingerprint:r.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId})).version})).assetId
}
function compare(a,b){
 let n=0;for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))n++
 assert.ok(n>=20);return n
}
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 const mg=[],tr=[]
 for(const [i,s] of ['a','b','c'].entries())mg.push(await author('quiet-meadow-'+s,'Quiet meadow · '+['sparse tufts','open clearing','soft shade pockets'][i],meadow(i),'grass','meadow'))
 for(const [i,s] of ['a','b','c'].entries())tr.push(await author('quiet-track-'+s,'Quiet track · '+['scattered small shale','embedded grit','open loam'][i],track(i),'earth','track'))
 const distances={meadow:[compare(mg[0].image,mg[1].image),compare(mg[0].image,mg[2].image),compare(mg[1].image,mg[2].image)],track:[compare(tr[0].image,tr[1].image),compare(tr[0].image,tr[2].image),compare(tr[1].image,tr[2].image)]}
 const project=await go('project.export_file');await write('quiet-materials.spriteforge',Buffer.from(project.data,'base64'))
 const imported=(await app.call('project.import_file',{data:project.data})).result.id
 for(const r of results)assert.equal((await app.call('render.preview',{projectId:imported,assetId:r.assetId})).result.data,r.data)
 const sheet=bitmap(108,70);for(const [j,r] of results.entries())blit(sheet,r.image,j%3*38,Math.floor(j/3)*38)
 await write('quiet-material-sheet-native.png',png(sheet))
 // Actual same-map renderer comparison, common native-scale 20×14 field.
 // Optional JSON input can override route/grid when lead sets final common route.
 const grid=process.argv[3]?JSON.parse(await readFile(process.argv[3],'utf8')).grid:Array.from({length:14},(_,y)=>Array.from({length:20},(_,x)=>{const center=9+Math.round(4*Math.sin(y*.27));return Math.abs(x-center)<2||(Math.abs(y-8)<2&&x>center&&x<18)?'1':'0'}).join(''))
 assert.equal(grid.length,14);assert.ok(grid.every(r=>r.length===20))
 const ids=await Promise.all(['forest-grass-a','forest-grass-b','forest-grass-c','forest-rocky-path-a','forest-rocky-path-b','forest-rocky-path-c'].map(restoreOld))
 const settings=JSON.parse(await readFile(join(former,'boundary-settings.json'),'utf8')).forest
 const before=await go('tileset.preview',{baseTiles:{foregroundAssetId:ids[3],backgroundAssetId:ids[0],foregroundVariantAssetIds:ids.slice(4),backgroundVariantAssetIds:ids.slice(1,3),variants:true,boundary:settings},grid})
 const after=await go('tileset.preview',{baseTiles:{foregroundAssetId:tr[0].assetId,backgroundAssetId:mg[0].assetId,foregroundVariantAssetIds:tr.slice(1).map(r=>r.assetId),backgroundVariantAssetIds:mg.slice(1).map(r=>r.assetId),variants:true,boundary:settings},grid})
 assert.equal(before.validation.seams,0);assert.equal(after.validation.seams,0)
 const a=decode(Buffer.from(before.data,'base64')),b=decode(Buffer.from(after.data,'base64')),side=bitmap(a.w*2+8,a.h)
 blit(side,a,0,0);blit(side,b,a.w+8,0)
 await write('quiet-route-before-native.png',Buffer.from(before.data,'base64'))
 await write('quiet-route-after-native.png',Buffer.from(after.data,'base64'))
 await write('quiet-route-comparison.png',png(side))
 const quant=(im)=>{let f=0,g=0,fd=0,gd=0;const gr=new Set(['68845a','647f57','6e895d','506f4f','7c9765']);for(let i=0;i<im.data.length;i+=4){const k=im.data.subarray(i,i+3).toString('hex');if(gr.has(k)){g++;if(k!=='68845a')gd++}else{f++;if(k!=='a68a6b')fd++}}return{grassPixels:g,grassAccentPixels:gd,grassAccentPercent:100*gd/g,trackPixels:f,trackAccentPixels:fd,trackAccentPercent:100*fd/f}}
 const report={palette,distances,assets:results.map(({data,image,...r})=>r),exactPortable:true,actualMap:{grid,width:a.w,height:a.h,settings,beforeValidation:before.validation,afterValidation:after.validation,before:quant(a),after:quant(b),beforeSha:sha(Buffer.from(before.data,'base64')),afterSha:sha(Buffer.from(after.data,'base64'))}}
 await write('quiet-material-proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({assets:results.map(({slug,nonBasePixels,sha256})=>({slug,nonBasePixels,sha256})),distances,map:{before:report.actualMap.before,after:report.actualMap.after,joins:after.validation.pairsChecked,seams:after.validation.seams}}))
}finally{app.close()}
