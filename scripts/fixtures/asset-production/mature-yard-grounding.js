import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'

const quiet=resolve('sample/asset-production-pro/pilot10-quiet-materials')
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot14-grounding')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const original=await readFile(join(quiet,'quiet-materials.spriteforge'))
const projectId=(await app.call('project.import_file',{data:original.toString('base64')})).result.id
const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,b)=>writeFile(join(out,n),b)
// Same base colors as the accepted quiet family; finer, hand-placed groups.
// Mature house stone/timber palette shared with the building artist.
const C={grass:'#68845A',shade:'#647F57',rise:'#6E895D',shortShade:'#5C7652',blade:'#7C9765',earth:'#A68A6B',earthD:'#9D8163',earthL:'#AF9272',earthShadow:'#94775C',earthLight:'#B69A78',contact:'#506F4F',earthContact:'#7D7C6B',ink:'#4E453B',deep:'#5D5143',timber:'#775A44',wood:'#947153',woodL:'#B18A64',woodH:'#C8A478',plaster:'#B6A083',plasterL:'#CFB897',plasterH:'#E1CCA8',stoneD:'#6F7166',stone:'#8B8879',stoneL:'#A6A18D',stoneHi:'#B1A18B'}
const oldProof=JSON.parse(await readFile(join(quiet,'quiet-material-proof.json'),'utf8'))
const palette=[...new Set([...oldProof.palette,...Object.values(C)])]
const stripe=(x,y,length,c)=>({x,y,length,color:C[c]})
function canonicalRuns(parts){const cells=new Map();for(const [x,y,n,c] of parts)for(let i=0;i<n;i++)cells.set(y*32+x+i,C[c]);const runs=[];for(let y=0;y<32;y++)for(let x=0;x<32;){const color=cells.get(y*32+x);let e=x+1;while(e<32&&cells.get(y*32+e)===color)e++;if(color)runs.push({x,y,length:e-x,color});x=e}return runs}
const background=c=>Array.from({length:32},(_,y)=>stripe(0,y,32,c))
// Not a random per-pixel grain generator: each letter below is a small,
// individually positioned texture group; no whole-tile periodic dot.
const grass=[[
 [[6,4,3,'rise'],[5,5,6,'rise'],[7,6,2,'rise'],[18,18,4,'shade'],[17,19,7,'shade'],[20,20,4,'shade'],[25,26,3,'rise'],[24,27,4,'rise']],
 [[6,6,1,'blade'],[7,7,1,'rise'],[9,5,1,'rise'],[8,6,1,'blade'],[8,7,1,'shortShade'],[17,15,2,'rise'],[19,16,1,'shade'],[26,25,1,'rise'],[27,24,1,'blade'],[27,25,1,'shade']]
],[
 [[19,6,5,'shade'],[18,7,8,'shade'],[21,8,3,'shade'],[4,21,4,'rise'],[6,22,7,'rise'],[9,23,3,'rise'],[22,24,3,'rise'],[23,25,2,'rise']],
 [[5,21,1,'blade'],[6,22,1,'shade'],[8,20,1,'blade'],[8,21,1,'rise'],[7,22,2,'shortShade'],[25,11,2,'rise'],[26,10,1,'rise'],[26,12,1,'shade'],[14,26,2,'rise']]
],[
 [[11,9,6,'rise'],[10,10,8,'rise'],[13,11,4,'rise'],[21,20,4,'shade'],[23,21,3,'shade'],[4,25,4,'shade'],[6,26,6,'shade']],
 [[11,8,1,'blade'],[12,9,1,'rise'],[15,9,1,'blade'],[14,10,1,'shortShade'],[3,17,2,'rise'],[4,18,2,'shade'],[24,19,1,'blade'],[24,20,1,'rise'],[25,21,1,'shortShade'],[7,24,1,'rise']]
]]
const earth=[[
 [[4,7,5,'earthL'],[5,8,9,'earthL'],[9,9,4,'earthL'],[20,19,5,'earthD'],[18,20,8,'earthD'],[21,21,4,'earthD'],[9,24,4,'earthD']],
 [[9,7,2,'earthLight'],[10,8,1,'earthL'],[22,18,3,'earthD'],[22,17,2,'plaster'],[23,18,1,'stone'],[16,25,3,'earthL'],[17,26,1,'earthD']]
],[
 [[18,4,5,'earthD'],[19,5,7,'earthD'],[23,6,3,'earthD'],[5,20,6,'earthL'],[4,21,9,'earthL'],[7,22,5,'earthL'],[22,26,5,'earthL']],
 [[6,20,2,'earthLight'],[11,22,2,'earthD'],[13,12,2,'earthL'],[13,11,1,'plaster'],[14,12,1,'stone'],[24,27,2,'earthD']]
],[
 [[9,9,6,'earthL'],[8,10,8,'earthL'],[12,11,4,'earthL'],[21,23,4,'earthD'],[20,24,7,'earthD'],[22,25,4,'earthD'],[4,18,4,'earthL']],
 [[11,8,2,'earthLight'],[14,10,2,'earthD'],[26,19,1,'plaster'],[25,20,2,'stone'],[25,21,1,'earthD'],[6,19,2,'earthD'],[18,4,2,'earthL']]
]]
const rows=[]
async function exportAsset({slug,assetId,w,h,anchor,collision,operations,base}){
 const {data}=await go('render.preview',{assetId}),b=bytes(data),im=decode(b),allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 let opaque=0,accent=0
 for(let i=0;i<im.data.length;i+=4){
  const a=im.data[i+3];assert.ok(a===0||a===255)
  if(a){opaque++;const rgb=im.data.subarray(i,i+3).toString('hex');assert.ok(allowed.has(rgb));if(base&&rgb!==C[base].slice(1).toLowerCase())accent++}
 }
 assert.ok(opaque>0)
 if(base){
  assert.equal(opaque,w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<2||y<2||x>=w-2||y>=h-2){
   const i=(y*w+x)*4;assert.equal(im.data.subarray(i,i+3).toString('hex'),C[base].slice(1).toLowerCase())
  }
 }else{
  // Deliberate transparent margin all around the authored support prop.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x===0||y===0||x===w-1||y===h-1)assert.equal(im.data[(y*w+x)*4+3],0)
 }
 const archive=await go('editable_asset.export',{assetId}),preview=await go('editable_asset.preview',{data:archive.data})
 assert.equal(preview.data,data)
 const dest=(await app.call('project.create',{name:'Restore '+slug})).result.id
 const restored=(await app.call('editable_asset.restore',{projectId:dest,data:archive.data,fingerprint:preview.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:dest})).version})).result
 assert.equal((await app.call('render.preview',{projectId:dest,assetId:restored.assetId})).result.data,data)
 await write(slug+'.png',b);await write(slug+'.sfasset.zip',bytes(archive.data))
 const record={slug,assetId,w,h,anchor,collision,base,accent,opaque,operations,hash:sha(b),restoredExactly:true}
 rows.push({...record,data,im});return record
}
async function tile(slug,base,definition){
 const {asset}=await go('asset.create',{name:slug,width:32,height:32,category:'Mature yard materials'}),assetId=asset.id
 await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Fine low contrast native material; exact 2px compatible edge band.'}})
 const layers=[['Base field',background(base)],['Fine restrained surface planes',canonicalRuns(definition[0])],['Short hand-placed texture accents',canonicalRuns(definition[1])]]
 for(const [i,[name,runs]] of layers.entries()){
  const layerId=i?(await go('layer.create',{assetId,name})).layerId:asset.layers[0].id
  if(!i)await go('layer.update',{assetId,layerId,patch:{name}})
  await go('draw.pixel_runs',{assetId,layerId,runs})
 }
 return exportAsset({slug,assetId,w:32,h:32,base,operations:layers})
}
const brush=()=>{const ops=[];return {ops,r:(c,x,y,u,v)=>ops.push({kind:'rectangle',filled:true,color:C[c],points:[[x,y],[u,v]]}),p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
async function prop(slug,w,h,anchor,collision,definitions){
 const {asset}=await go('asset.create',{name:slug,width:w,height:h,category:'Mature yard props'}),assetId=asset.id
 const pivot=[anchor[0]/w,anchor[1]/h]
 await go('asset.update',{assetId,patch:{anchor:pivot,pivot,...(collision?{collision}:{}),tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',description:'Original restrained yard contact detail at cottage scale.'}})
 const operations=[]
 for(const [i,[name,fn,finish]] of definitions.entries()){
  const layerId=i?(await go('layer.create',{assetId,name})).layerId:asset.layers[0].id
  if(!i)await go('layer.update',{assetId,layerId,patch:{name}})
  const b=brush();fn(b);await go('workflow.batch',{steps:b.ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
  operations.push({name,strokes:b.ops})
  // Existing bounded material tool only where it matches authored stonework.
  if(finish){
   await go('selection.create_mask',{assetId,mode:'rectangle',x:4,y:3,width:26,height:9})
   const finishArgs={assetId,layerId,baseColors:[C.stoneL],joint:C.stone,highlight:C.stoneHi,axis:'horizontal',course:5,length:12,jointJitter:1,phaseY:4,seed:31,light:'upper-left'}
   const result=await go('draw.material_courses',finishArgs)
   assert.ok(result.changedPixels>0)
   operations.at(-1).materialCourses={args:finishArgs,result};await go('selection.create_mask',{assetId,mode:'clear'})
  }
 }
 return exportAsset({slug,assetId,w,h,anchor,collision,operations})
}
function stackLog(b,x,y,len,face){
 // Cut end on the left, wood cylinder extends up-right, restrained warm light.
 b.p('deep',[[x,y-4],[x+len,y-8],[x+len+4,y-6],[x+len+5,y-2],[x+5,y+3],[x,y+1]])
 b.p('timber',[[x+3,y-4],[x+len,y-7],[x+len+3,y-5],[x+len+4,y-2],[x+4,y+2]])
 b.p('wood',[[x+3,y-4],[x+len,y-7],[x+len+3,y-5],[x+5,y-1]])
 b.l('woodL',[x+5,y-4],[x+len-2,y-6])
 b.l('timber',[x+6,y],[x+len+2,y-3])
 b.p('woodL',[[x,y-3],[x+3,y-4],[x+5,y-2],[x+5,y+1],[x+3,y+2],[x,y+1]])
 b.p(face,[[x+1,y-3],[x+3,y-3],[x+4,y-1],[x+3,y+1],[x+1,y+1]])
 b.l('wood',[x+2,y-2],[x+2,y]);b.l('woodH',[x+1,y-3],[x+2,y-3])
}
try{
 await go('style.update',{patch:{name:'Mature cottage ground contacts',locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 const src={foreground:[],background:[]}
 for(const role of ['background','foreground'])for(let i=0;i<3;i++){
  const slug=(role==='background'?'fine-meadow':'packed-earth')+'-'+String.fromCharCode(97+i),base=role==='background'?'grass':'earth',template=(role==='background'?grass:earth)[i]
  src[role].push((await tile(slug,base,template)).assetId)
 }
 await prop('ashlar-step',34,18,[17,14],null,[
  ['Packed earth contact',b=>{b.p('earthContact',[[3,13],[30,12],[32,14],[27,16],[5,16],[1,15]]);b.l('earthD',[2,15],[10,16])}],
  ['Weathered stone front',b=>{b.p('deep',[[3,7],[30,7],[32,11],[31,14],[2,14],[1,11]]);b.p('stoneD',[[3,8],[30,8],[30,13],[3,13]]);b.l('stone',[4,9],[29,9]);b.l('deep',[12,11],[12,13]);b.l('deep',[23,11],[23,13])}],
  ['Stone tread upper plane',b=>{b.p('stone',[[4,3],[29,3],[32,8],[29,10],[3,10],[1,8]]);b.p('stoneL',[[5,4],[28,4],[30,8],[28,9],[4,9],[3,8]]);b.l('stoneHi',[5,4],[12,4]);b.l('stoneHi',[19,4],[25,4])},true]
 ])
 await prop('yard-woodpile',35,22,[17,19],{x:5,y:13,width:26,height:6},[
  ['Soft contact shadow',b=>{b.p('contact',[[4,14],[10,12],[29,13],[33,17],[29,20],[6,20],[2,18]])}],
  ['Split-log bottom tier',b=>{stackLog(b,10,15,18,'woodH');stackLog(b,5,17,17,'woodL');stackLog(b,2,14,19,'woodL')}],
  ['Upper tier with edge light',b=>{stackLog(b,7,10,19,'woodH');stackLog(b,13,11,15,'woodL');stackLog(b,5,11,17,'woodL')}],
  ['Visible split-log ends',b=>{
   // Re-establish the exposed end faces only where the stacked cylinders meet.
   // Three different end sizes and a broken annual-ring stroke avoid checkerboard.
   for(const [x,y,w,h] of [[3,11,5,6],[7,7,5,6],[10,13,5,5]]){
    b.p('timber',[[x,y+1],[x+2,y],[x+w-1,y+1],[x+w,y+3],[x+w-1,y+h-1],[x+1,y+h],[x,y+h-1]])
    b.p('woodL',[[x+1,y+1],[x+w-2,y+1],[x+w-1,y+3],[x+w-2,y+h-1],[x+1,y+h-1]])
    b.l('woodH',[x+1,y+1],[x+2,y+1]);b.l('wood',[x+2,y+3],[x+3,y+3],[x+3,y+4])
   }
  }]
 ])
 const oldIds={foreground:[],background:[]}
 const beforeSource=new Map()
 for(const role of ['foreground','background']){
  const family=oldProof.assets.filter(a=>a.material===(role==='foreground'?'track':'meadow'))
  assert.equal(family.length,3);for(const f of family){oldIds[role].push(f.assetId);beforeSource.set(f.assetId,(await go('render.preview',{assetId:f.assetId})).data)}
 }
 const args=ids=>({foregroundAssetId:ids.foreground[0],backgroundAssetId:ids.background[0],foregroundVariantAssetIds:ids.foreground.slice(1),backgroundVariantAssetIds:ids.background.slice(1)})
 const recipe=JSON.parse(await readFile(join(quiet,'route.json'),'utf8'))
 const before=await go('terrain.path.preview',{recipe,baseTiles:args(oldIds)}),after=await go('terrain.path.preview',{recipe,baseTiles:args(src)})
 const beforePack=unzipSync(bytes((await go('terrain.path.export',{recipe,baseTiles:args(oldIds)})).data)),afterPack=unzipSync(bytes((await go('terrain.path.export',{recipe,baseTiles:args(src)})).data))
 const a=decode(bytes(before.data)),b=decode(bytes(after.data)),path1=decode(Buffer.from(beforePack['path.png'])),path2=decode(Buffer.from(afterPack['path.png']))
 let pathPixels=0,changedGround=0,changedTrack=0
 for(let i=0;i<path1.data.length;i+=4){assert.equal(path1.data[i+3],path2.data[i+3]);if(path1.data[i+3])pathPixels++;if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i)){if(path1.data[i+3])changedTrack++;else changedGround++}}
 assert.ok(changedGround>5000&&changedTrack>1000)
 const board=bitmap(a.w*2+8,a.h);blit(board,a,0,0);blit(board,b,a.w+8,0)
 await write('fine-ground-compare-native.png',png(board));await write('fine-ground-old-native.png',bytes(before.data));await write('fine-ground-new-native.png',bytes(after.data))
 for(const [id,data] of beforeSource)assert.equal((await go('render.preview',{assetId:id})).data,data)
 // Native tilemap scene with same continuous path overlay (no stepped-path
 // geometry invented); place actual yard support props next to the path.
 const grid=Array.from({length:14},()=> '0'.repeat(20))
 const native=await go('tileset.save',{baseTiles:{...args(src),variants:true},grid,name:'Fine meadow native map'})
 assert.equal(native.validation.seams,0)
 const path=await go('terrain.path.save',{recipe,baseTiles:args(src),name:'Fine earth native path'}),pathId=path.assetId??path.asset?.id
 const layer=(await go('asset.inspect',{assetId:pathId})).asset.layers.find(l=>l.name==='Continuous path')
 const [step,wood]=rows.slice(-2)
 const scene={mapId:native.assetId,spawn:[1,10],blocked:[],pathOverlay:{assetId:pathId,layerId:layer.id},props:[{assetId:step.assetId,x:286,y:163,anchor:step.anchor},{assetId:wood.assetId,x:258,y:154,anchor:wood.anchor,collisionFootprints:[{dx:wood.collision.x+wood.collision.width/2-wood.anchor[0],dy:wood.collision.y+wood.collision.height/2-wood.anchor[1],width:wood.collision.width,height:wood.collision.height}]}]}
 const preview=await run('scene.stage.preview',{scene}),saved=await go('scene.stage.save',{scene,name:'Fine yard contacts native scene',expectedVersion:preview.version})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,preview.result.data)
 await write('yard-contacts-native.png',bytes(preview.result.data))
 const sheet=bitmap(240,82)
 for(const [i,row] of rows.slice(0,6).entries())blit(sheet,row.im,i*40,2)
 for(const [i,row] of rows.slice(-2).entries()){
  const base=rows[0].im;blit(sheet,base,20+i*100,44);blit(sheet,base,52+i*100,44);blit(sheet,row.im,29+i*100,45)
 }
 await write('grounding-kit-native.png',png(sheet));await write('grounding-kit-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 const portable=(await go('project.export_file')).data,re=(await app.call('project.import_file',{data:portable})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:re,assetId:saved.assetId})).result.data,preview.result.data)
 for(const row of rows)assert.equal((await app.call('render.preview',{projectId:re,assetId:row.assetId})).result.data,row.data)
 await write('mature-yard-grounding.spriteforge',bytes(portable))
 assert.deepEqual(await readFile(join(quiet,'quiet-materials.spriteforge')),original)
 function metrics(im,mask){const counts={grass:{n:0,high:0,nonBase:0},earth:{n:0,high:0,nonBase:0}};for(let i=0;i<im.data.length;i+=4){const role=mask.data[i+3]?'earth':'grass',rec=counts[role],base=Buffer.from(C[role].slice(1),'hex'),r=im.data.subarray(i,i+3);rec.n++;if(!r.equals(base))rec.nonBase++;if(Math.hypot(r[0]-base[0],r[1]-base[1],r[2]-base[2])>25)rec.high++}return counts}
 const proof={palette,sourceKit:'pilot10-quiet-materials',rows:rows.map(({im,data,...r})=>r),pathGeometry:recipe,pathPixels,pathAlphaExact:true,changedGround,changedTrack,old:metrics(a,path1),candidate:metrics(b,path2),mapSeams:native.validation.seams,scene,savedId:saved.assetId,oldSourcesPreserved:true,portableReopenExact:true}
 await write('grounding-proof.json',JSON.stringify(proof,null,2)+'\n')
 console.log(JSON.stringify({pathPixels,changedGround,changedTrack,old:proof.old,candidate:proof.candidate,rows:rows.map(r=>({slug:r.slug,accent:r.accent,hash:r.hash}))},null,2))
}finally{app.close()}
