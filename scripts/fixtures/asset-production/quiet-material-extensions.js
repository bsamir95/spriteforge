import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot11-quiet-materials')
await mkdir(out,{recursive:true})
const C={
 stone:'#8D9485',stoneShade:'#858D7F',stoneRise:'#9AA18E',stoneJoint:'#777E70',stoneLip:'#A3A997',
 gravel:'#A49882',gravelShade:'#9B907B',gravelRise:'#AEA189',gravelChip:'#8D816F',gravelLip:'#B7AA92',
 sand:'#C7AD88',sandShade:'#BFA581',sandRise:'#CDB593',sandContact:'#B69A78',
 soil:'#94775C',soilShade:'#8D7057',soilRise:'#9D8163',soilContact:'#826B54',soilCrumb:'#A68A6B'
}
const palette=Object.values(C),sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,b)=>writeFile(join(out,n),b)
const base=k=>Array.from({length:32},()=>Array(32).fill(C[k])),canvas=()=>Array.from({length:32},()=>Array(32).fill(null))
const put=(t,x,y,k)=>{if(x>=2&&y>=2&&x<=29&&y<=29)t[y][x]=C[k]}
function line(t,ps,k){
 if(ps.length===1)put(t,...ps[0],k)
 for(let i=0;i<ps.length-1;i++){
  const [ax,ay]=ps[i],[bx,by]=ps[i+1],n=Math.max(Math.abs(bx-ax),Math.abs(by-ay))
  for(let j=0;j<=n;j++)put(t,Math.round(ax+(bx-ax)*(j/n||0)),Math.round(ay+(by-ay)*(j/n||0)),k)
 }
}
function poly(t,ps,k){
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++){
  let yes=false
  for(let i=0,j=ps.length-1;i<ps.length;j=i++){
   const [ax,ay]=ps[i],[bx,by]=ps[j]
   if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax)yes=!yes
  }
  if(yes)put(t,x,y,k)
 }
}
function runs(t){
 const r=[]
 for(let y=0;y<32;y++)for(let x=0;x<32;){const color=t[y][x];let e=x+1;while(e<32&&t[y][e]===color)e++;if(color)r.push({x,y,length:e-x,color});x=e}
 return r
}
// Each base has a quiet center plus independent shapes, not offset/recolored copies.
function stone(v){
 const p=canvas(),j=canvas()
 if(!v){
  poly(p,[[3,15],[8,13],[12,14],[15,17],[18,22],[16,23],[12,20],[8,19],[4,18]],'stoneRise')
  poly(p,[[19,18],[23,16],[28,19],[29,23],[27,25],[23,23],[20,21]],'stoneShade')
  line(j,[[4,18],[8,17],[11,19],[14,19],[17,23],[18,25]],'stoneJoint')
  line(j,[[5,17],[8,16],[11,18],[14,18]],'stoneRise')
  line(j,[[21,8],[24,7],[27,9]],'stoneShade')
  line(j,[[6,14],[8,14],[10,15]],'stoneLip')
 }else{
  poly(p,[[15,5],[18,6],[17,12],[20,18],[23,22],[26,25],[25,27],[21,25],[18,22],[15,18],[13,12]],'stoneShade')
  poly(p,[[3,20],[7,17],[13,18],[14,20],[11,21],[8,21],[4,24]],'stoneRise')
  line(j,[[18,17],[21,18],[21,22],[25,24],[28,27]],'stoneJoint')
  line(j,[[19,16],[22,17],[22,21]],'stoneRise')
  line(j,[[4,20],[7,18],[10,18]],'stoneLip')
  line(j,[[7,8],[10,8],[12,10]],'stoneShade')
 }
 return [['Quiet weathered stone field',base('stone')],['Broad low-contrast rock planes',p],['Sparse broken fractures and upper-left lips',j]]
}
function gravel(v){
 const p=canvas(),g=canvas()
 if(!v){
  poly(p,[[4,8],[10,6],[15,7],[14,9],[10,10],[4,11]],'gravelRise')
  poly(p,[[17,23],[21,22],[28,23],[27,25],[22,26],[19,25]],'gravelShade')
  // two compact aggregates, deliberately not a lattice
  line(g,[[6,9],[7,10],[8,10]],'gravelChip');line(g,[[5,9],[6,8]],'gravelLip')
  line(g,[[10,12],[12,12]],'gravelShade')
  line(g,[[20,21],[22,21],[23,22]],'gravelChip');line(g,[[20,20],[21,20]],'gravelLip')
  line(g,[[24,24],[26,24]],'gravelRise')
 }else{
  poly(p,[[6,20],[10,18],[15,19],[17,21],[14,22],[7,23]],'gravelRise')
  line(g,[[8,22],[10,23],[11,23]],'gravelChip');line(g,[[8,21],[9,21]],'gravelLip')
  line(g,[[23,9],[24,10]],'gravelShade')
 }
 return [['Muted compact gravel bed',base('gravel')],['Uneven fine aggregate planes',p],['Tiny embedded aggregate clusters',g]]
}
function sand(v){
 const p=canvas(),r=canvas()
 if(!v){
  poly(p,[[4,7],[10,7],[14,5],[20,5],[18,7],[15,8],[10,10],[5,10]],'sandRise')
  line(r,[[6,8],[10,8],[13,7],[16,7]],'sandRise')
  line(r,[[10,11],[12,11]],'sandContact')
  line(r,[[21,23],[24,22],[26,22]],'sandShade')
 }else{
  poly(p,[[7,18],[12,17],[17,18],[20,20],[16,21],[13,20],[8,21]],'sandRise')
  line(r,[[9,20],[12,19],[15,20]],'sandRise')
  line(r,[[13,22],[14,22]],'sandContact')
  line(r,[[24,6],[26,6]],'sandShade')
  line(r,[[19,27],[21,27]],'sandShade')
 }
 return [['Quiet pale sand bed',base('sand')],['Near-base open dune planes',p],['Short interrupted wind creases',r]]
}
function soil(v){
 const p=canvas(),g=canvas()
 if(!v){
  poly(p,[[4,8],[10,6],[16,7],[16,9],[12,10],[7,11],[4,10]],'soilShade')
  poly(p,[[17,22],[23,18],[29,20],[27,22],[22,23],[18,24]],'soilRise')
  line(g,[[5,9],[7,10],[9,10]],'soilContact')
  line(g,[[6,8],[8,8]],'soilCrumb')
  line(g,[[21,22],[23,21]],'soilShade')
 }else{
  poly(p,[[17,5],[22,3],[27,6],[27,8],[23,9],[19,8]],'soilRise')
  poly(p,[[5,21],[9,17],[14,19],[15,22],[12,23],[8,24],[4,23]],'soilShade')
  line(g,[[8,21],[10,23],[11,23]],'soilContact')
  line(g,[[7,20],[9,20]],'soilCrumb')
  line(g,[[22,8],[24,8]],'soilShade')
 }
 return [['Warm compact soil',base('soil')],['Broad subdued loam pools',p],['Rare clod cracks and lip',g]]
}
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Quiet material extensions · stone gravel sand soil'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const rows=[]
async function author(material,v,layers){
 const slug='quiet-'+material+'-'+(v?'b':'a'),name='Quiet '+material+' · '+(v?'irregular secondary form':'primary form')
 const {asset}=await go('asset.create',{name,width:32,height:32,category:'Quiet natural terrain extensions'}),assetId=asset.id,operations=[]
 for(const [i,[lname,t]] of layers.entries()){
  const layerId=i?(await go('layer.create',{assetId,name:lname})).layerId:asset.layers[0].id
  if(!i)await go('layer.update',{assetId,layerId,patch:{name:lname}})
  const ops=runs(t);assert.ok(ops.length);await go('draw.pixel_runs',{assetId,layerId,runs:ops});operations.push({layerName:lname,runs:ops})
 }
 await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Original quiet material from native pixel-run tools. Uniform two-pixel boundary and sparse editable interior forms.'}})
 const data=(await go('render.preview',{assetId})).data,b=Buffer.from(data,'base64'),im=decode(b),hex=C[material].slice(1).toLowerCase()
 let changed=0,border=0,high=0,quiet=0,highEdges=0,totalEdges=0
 const rgb=[0,2,4].map(n=>parseInt(hex.slice(n,n+2),16)),distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
 const allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4,ink=im.data.subarray(i,i+3).toString('hex');assert.equal(im.data[i+3],255);assert.ok(allowed.has(ink))
  const d=distance(im.data.subarray(i,i+3),rgb);if(d<=15)quiet++;if(d>25)high++
  if(ink!==hex){changed++;if(x<2||x>29||y<2||y>29)border++}
  for(const j of [x+1<32?i+4:null,y+1<32?i+128:null])if(j!==null){totalEdges++;if(distance(im.data.subarray(i,i+3),im.data.subarray(j,j+3))>25)highEdges++}
 }
 assert.equal(border,0)
 const archive=await go('editable_asset.export',{assetId}),preview=await go('editable_asset.preview',{data:archive.data});assert.equal(preview.data,data)
 const pid=(await app.call('project.create',{name:'Verify '+slug})).result.id,r=await app.call('editable_asset.restore',{projectId:pid,data:archive.data,fingerprint:preview.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})
 assert.equal((await app.call('render.preview',{projectId:pid,assetId:r.result.assetId})).result.data,data)
 await write(slug+'.png',b);await write(slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 const record={slug,name,material,assetId,sha256:sha(b),nonBasePixels:changed,edgeBandDifferences:border,quietPercent:100*quiet/1024,highDetailPercent:100*high/1024,highContrastNeighborPercent:100*highEdges/totalEdges,operations,exactArchiveRestore:true,data,im}
 rows.push(record);return record
}
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 const families={}
 for(const [name,make] of Object.entries({stone,gravel,sand,soil})){families[name]=[];for(let i=0;i<2;i++)families[name].push(await author(name,i,make(i)))}
 const variantDifferences={}
 for(const [k,[a,b]] of Object.entries(families)){
  let n=0,edge=0
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;if(a.im.data.readUInt32BE(i)!==b.im.data.readUInt32BE(i)){n++;if(x<2||x>29||y<2||y>29)edge++}}
  assert.ok(n>40);assert.equal(edge,0);variantDifferences[k]={differentPixels:n,edgeBandDifferences:edge}
 }
 const sheet=bitmap(4*32+3*6,2*32+6)
 for(const [i,[k,tiles]] of Object.entries(families).entries())for(const [j,q] of tiles.entries())blit(sheet,q.im,i*38,j*38)
 await write('quiet-extension-sheet-native.png',png(sheet))
 const recipe=JSON.parse(await readFile('sample/asset-production-pro/pilot10-quiet-materials/route.json','utf8'))
 const grid=Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=>{
  const middle=15+Math.round(5*Math.sin(y*.22)),path=Math.abs(x-middle)<3||Math.abs(y-17)<2&&x>middle||((x-6)**2+(y-6)**2<11)
  return path?'1':'0'
 }).join(''))
 const pairs=[['stone','gravel'],['soil','sand']],proofs=[]
 for(const [fg,bg] of pairs){
  const key=fg+'-'+bg,primary={foregroundAssetId:families[fg][0].assetId,backgroundAssetId:families[bg][0].assetId}
  const variant={...primary,foregroundVariantAssetIds:[families[fg][1].assetId],backgroundVariantAssetIds:[families[bg][1].assetId]}
  const settings={mode:'organic',strength:2,seed:97}
  const standard=await go('tileset.preview',{baseTiles:{...primary,boundary:settings},grid})
  const varied=await go('tileset.preview',{baseTiles:{...variant,boundary:settings},grid})
  assert.equal(standard.validation.status,'Passed');assert.equal(varied.validation.status,'Passed');assert.equal(standard.validation.seams,0);assert.equal(varied.validation.seams,0)
  const ai=decode(Buffer.from(standard.data,'base64')),bi=decode(Buffer.from(varied.data,'base64'))
  await write(key+'-large-primary.png',Buffer.from(standard.data,'base64'));await write(key+'-large-varied.png',Buffer.from(varied.data,'base64'))
  const pathSingle=await go('terrain.path.preview',{recipe,baseTiles:primary})
  const pathVaried=await go('terrain.path.preview',{recipe,baseTiles:variant})
  const zip1=unzipSync(Buffer.from((await go('terrain.path.export',{recipe,baseTiles:primary})).data,'base64')),zip2=unzipSync(Buffer.from((await go('terrain.path.export',{recipe,baseTiles:variant})).data,'base64'))
  const mask1=decode(Buffer.from(zip1['path.png'])),mask2=decode(Buffer.from(zip2['path.png']))
  for(let i=3;i<mask1.data.length;i+=4)assert.equal(mask1.data[i],mask2.data[i])
  const a=decode(Buffer.from(pathSingle.data,'base64')),b=decode(Buffer.from(pathVaried.data,'base64')),board=bitmap(a.w*2+8,a.h)
  blit(board,a,0,0);blit(board,b,a.w+8,0)
  await write(key+'-continuous-primary.png',Buffer.from(pathSingle.data,'base64'));await write(key+'-continuous-varied.png',Buffer.from(pathVaried.data,'base64'));await write(key+'-continuous-comparison.png',png(board))
  // Only pure same-material neighbor pairs are used for an honest near-repeat measurement.
  function repeat(im){
   const pure=(x,y,m)=>{for(let yy=Math.max(0,y-1);yy<=Math.min(31,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(31,x+1);xx++)if(grid[yy][xx]!==m)return false;return true}
   const q={}
   for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const m=grid[y][x];if(!pure(x,y,m))continue
    for(const [dx,dy] of [[1,0],[0,1]]){const nx=x+dx,ny=y+dy;if(nx>=32||ny>=32||!pure(nx,ny,m))continue
     let n=0;for(let j=0;j<32;j++)for(let i=0;i<32;i++){const p=((y*32+j)*im.w+x*32+i)*4,k=((ny*32+j)*im.w+nx*32+i)*4;if(im.data.readUInt32BE(p)!==im.data.readUInt32BE(k))n++}
     const r=q[m]??={pairs:0,near:0,exact:0};r.pairs++;if(n<=30)r.near++;if(n===0)r.exact++
    }
   }return q
  }
  proofs.push({pair:key,gridSize:[32,32],routeSize:[a.w,a.h],before:repeat(ai),after:repeat(bi),largeValidation:varied.validation,exactSamePathAlpha:true,routeSHA:sha(Buffer.from(pathVaried.data,'base64')),largeSHA:sha(Buffer.from(varied.data,'base64'))})
 }
 const portable=await go('project.export_file');await write('quiet-extension-materials.spriteforge',Buffer.from(portable.data,'base64'))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 for(const r of rows)assert.equal((await app.call('render.preview',{projectId:reopened,assetId:r.assetId})).result.data,r.data)
 await write('quiet-extension-proof.json',JSON.stringify({palette,variantDifferences,assets:rows.map(({data,im,...r})=>r),maps:proofs,exactPortable:true},null,2)+'\n')
 console.log(JSON.stringify({variantDifferences,assets:rows.map(({slug,quietPercent,highDetailPercent,highContrastNeighborPercent,nonBasePixels})=>({slug,quietPercent,highDetailPercent,highContrastNeighborPercent,nonBasePixels})),maps:proofs.map(({pair,before,after,largeValidation,exactSamePathAlpha})=>({pair,before,after,seams:largeValidation.seams,joins:largeValidation.pairsChecked,exactSamePathAlpha}))}))
}finally{app.close()}
