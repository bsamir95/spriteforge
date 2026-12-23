import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot9-forest-materials')
const source=resolve('sample/asset-production-pro/pilot9-forest-materials')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Quiet forest material pockets'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const sha=b=>createHash('sha256').update(b).digest('hex')
const c={grass:'#68845A',greenShade:'#647F57',greenRise:'#6E895D',greenDark:'#506F4F',greenLight:'#7C9765',earth:'#A68A6B',earthShade:'#94775C',planeShade:'#9D8163',planeRise:'#AF9272',earthLight:'#B69A78',earthDeep:'#826B54',stone:'#9A9180',stoneDeep:'#7D7C6B',stoneLight:'#B1A18B'}
const canvas=()=>Array.from({length:32},()=>Array(32).fill(null)),put=(t,x,y,k)=>{if(x>=2&&y>=2&&x<=29&&y<=29)t[y][x]=c[k]}
function poly(t,ps,k){
 for(let y=2;y<=29;y++)for(let x=2;x<=29;x++){
  let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){
   const [ax,ay]=ps[i],[bx,by]=ps[j];if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax)yes=!yes
  }if(yes)put(t,x,y,k)
 }
}
function line(t,pts,k){if(pts.length===1)put(t,...pts[0],k);for(let i=0;i<pts.length-1;i++){
 const [ax,ay]=pts[i],[bx,by]=pts[i+1],n=Math.max(Math.abs(bx-ax),Math.abs(by-ay))
 for(let j=0;j<=n;j++)put(t,Math.round(ax+(bx-ax)*(j/n||0)),Math.round(ay+(by-ay)*(j/n||0)),k)
}}
function rawRuns(t){const r=[];for(let y=0;y<32;y++)for(let x=0;x<32;){const color=t[y][x];let e=x+1;while(e<32&&t[y][e]===color)e++;if(color)r.push({x,y,length:e-x,color});x=e};return r}
const bed=k=>{const t=canvas();for(let y=2;y<=29;y++)for(let x=2;x<=29;x++)put(t,x,y,k);return t}
const results=[]
async function restore(slug){
 const raw=await readFile(join(source,slug+'.sfasset.zip')),review=await go('editable_asset.preview',{data:raw.toString('base64')})
 assert.equal(review.data,(await readFile(join(source,slug+'.png'))).toString('base64'))
 return (await go('editable_asset.restore',{data:raw.toString('base64'),fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId})).version})).assetId
}
async function author(primary,slug,name,layers){
 const id=await restore(primary),a=decode(await readFile(join(source,primary+'.png'))),record={slug,name,primary,id,operations:[]}
 for(const [lname,t] of layers){
  const layerId=(await go('layer.create',{assetId:id,name:lname})).layerId,ops=rawRuns(t)
  await go('draw.pixel_runs',{assetId:id,layerId,runs:ops});record.operations.push({layer:lname,runs:ops})
 }
 await go('asset.update',{assetId:id,patch:{name,description:'Original quiet forest material alternate. Native interior authored independently; exact canonical two-pixel border.'}})
 const data=(await go('render.preview',{assetId:id})).data,b=Buffer.from(data,'base64'),im=decode(b),pal=new Set(Object.values(c).map(x=>x.slice(1).toLowerCase()))
 let changed=0,edgeBandDifferences=0
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4;assert.equal(im.data[i+3],255);assert.ok(pal.has(im.data.subarray(i,i+3).toString('hex')))
  if(a.data.readUInt32BE(i)!==im.data.readUInt32BE(i)){changed++;if(x<2||x>=30||y<2||y>=30)edgeBandDifferences++}
 }
 assert.equal(edgeBandDifferences,0);assert.ok(changed>=30)
 const arch=await go('editable_asset.export',{assetId:id}),rev=await go('editable_asset.preview',{data:arch.data});assert.equal(rev.data,data)
 const pid=(await app.call('project.create',{name:'Verify '+slug})).result.id,r=await app.call('editable_asset.restore',{projectId:pid,data:arch.data,fingerprint:rev.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})
 assert.equal((await app.call('render.preview',{projectId:pid,assetId:r.result.assetId})).result.data,data)
 await writeFile(join(out,slug+'.png'),b);await writeFile(join(out,slug+'.sfasset.zip'),Buffer.from(arch.data,'base64'))
 results.push({...record,sha256:sha(b),changed,edgeBandDifferences,exactArchive:true});return id
}
try{
 const bg=bed('grass'),plane=canvas(),t=canvas()
 // quiet offset planes; two tufts at irregular heights, broad open center
 poly(plane,[[5,2],[10,2],[14,4],[13,8],[9,10],[4,7]],'greenRise')
 poly(plane,[[20,12],[26,13],[29,16],[27,20],[23,21],[19,17]],'greenShade')
 poly(plane,[[5,25],[9,23],[14,26],[13,29],[6,30]],'greenShade')
 poly(t,[[15,5],[17,7],[18,4],[21,7],[19,10],[15,10]],'greenShade')
 line(t,[[15,7],[17,9]],'greenLight');line(t,[[18,5],[19,8]],'greenLight');line(t,[[17,9],[19,9]],'greenDark')
 poly(t,[[8,19],[10,20],[12,17],[14,19],[13,22],[9,22]],'greenShade')
 line(t,[[9,19],[10,21]],'greenLight');line(t,[[12,18],[11,21]],'greenLight');line(t,[[11,21],[12,21]],'greenDark')
 line(t,[[20,27],[22,27]],'greenRise')
 const gc=await author('forest-grass-a','forest-grass-c','Moss grass · quiet open ground',[['Quiet grass interior',bg],['Offset near-base planes',plane],['Two hand-shaped tuft pockets',t]])
 const fg=bed('earth'),p=canvas(),s=canvas(),v=canvas()
 poly(p,[[4,4],[12,3],[16,6],[14,10],[9,11],[5,8]],'planeRise')
 poly(p,[[21,5],[26,4],[29,7],[27,11],[22,11]],'planeShade')
 poly(p,[[8,18],[14,16],[20,20],[18,24],[13,26],[8,22]],'planeRise')
 poly(p,[[24,24],[29,23],[31,27],[26,30],[22,29]],'planeShade')
 // Angular small embedded shale cluster left mid, broader irregular face right lower, each exits
 // from one side instead of a repeated isolated pebble at the same diagonal slot.
 poly(s,[[5,12],[9,11],[12,13],[10,16],[6,17],[4,15]],'stone')
 line(v,[[5,13],[7,12],[9,12]],'stoneLight');line(v,[[7,16],[9,15],[10,15]],'earthShade')
 poly(s,[[21,21],[24,19],[28,20],[29,23],[25,26],[21,25],[19,23]],'stone')
 line(v,[[21,21],[24,20],[26,20]],'stoneLight');line(v,[[23,25],[26,24],[28,23]],'earthDeep')
 line(v,[[14,6],[15,7]],'earthShade');line(v,[[16,29],[18,28]],'earthLight')
 poly(s,[[24,13],[26,12],[27,14],[25,15]],'stoneDeep');line(v,[[25,13]],'earthLight')
 const pc=await author('forest-rocky-path-a','forest-rocky-path-c','Rocky woodland path · quiet loam',[['Open loam interior',fg],['Near-base worn planes',p],['Three irregular embedded fragments',s],['Quiet stone bevels and wear',v]])
 const [ga,gb,pa,pb]=await Promise.all(['forest-grass-a','forest-grass-b','forest-rocky-path-a','forest-rocky-path-b'].map(restore))
 const grid=JSON.parse(await readFile(join(source,'forest-material-proof.json'),'utf8')).map.grid
 const baseTiles={foregroundAssetId:pa,backgroundAssetId:ga,foregroundVariantAssetIds:[pb],backgroundVariantAssetIds:[gb],variants:true}
 const before=await go('tileset.preview',{baseTiles,grid})
 const after=await go('tileset.preview',{baseTiles:{...baseTiles,foregroundVariantAssetIds:[pb,pc],backgroundVariantAssetIds:[gb,gc]},grid})
 assert.equal(before.validation.seams,0);assert.equal(after.validation.seams,0)
 const a=decode(Buffer.from(before.data,'base64')),b=decode(Buffer.from(after.data,'base64')),side=bitmap(a.w*2+8,a.h)
 blit(side,a,0,0);blit(side,b,a.w+8,0)
 await writeFile(join(out,'quiet-forest-map-comparison.png'),png(side))
 await writeFile(join(out,'quiet-forest-map-native.png'),Buffer.from(after.data,'base64'))
 await writeFile(join(out,'quiet-forest-proof.json'),JSON.stringify({results,comparison:{before:'2 forms/material',after:'3 forms/material',nativeMap:true,beforeValidation:before.validation,afterValidation:after.validation,beforeSha:sha(Buffer.from(before.data,'base64')),afterSha:sha(Buffer.from(after.data,'base64'))}},null,2)+'\n')
 console.log(JSON.stringify({results:results.map(({slug,changed,sha256,edgeBandDifferences})=>({slug,changed,sha256,edgeBandDifferences})),before:before.validation.seams,after:after.validation.seams}))
}finally{app.close()}
