import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-village-fence');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const source='sample/asset-production-pro/pilot10-quiet-materials/quiet-materials.spriteforge'
const original=await readFile(source),projectId=(await app.call('project.import_file',{data:original.toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
// Created for this kit; warm muted timber, ochre sign motif, consistent upper-left light.
// All asset pixels are native SpriteForge strokes, not image resampling or borrowed tiles.
const C={groundDark:'#506F4F',ink:'#49372F',dark:'#624933',side:'#795A43',wood:'#9A7150',light:'#B88C63',highlight:'#D0AC80',grain:'#856148',iron:'#5D5B55',ironL:'#9A9A86',sign:'#AD875E',signLight:'#D9BD91',mark:'#6C513B'}
const palette=[...new Set([...Object.values(C),'#68845A','#647F57','#6E895D','#7C9765','#A68A6B','#94775C','#9D8163','#AF9272','#B69A78','#7D7C6B','#9A9180','#B1A18B'])]
const write=(n,data)=>writeFile(join(out,n),data)
const sha=b=>createHash('sha256').update(b).digest('hex')
const definitions=[
 {slug:'fence-post',name:'Village post · peg cap',w:12,h:26,anchor:[6,22],collision:{x:4,y:20,width:4,height:4},layers:[
  ['Contact shade',b=>b.p('groundDark',[[3,21],[7,20],[10,22],[9,24],[4,24],[1,23]])],
  ['Timber post',b=>{
   b.p('ink',[[3,4],[5,2],[8,3],[9,5],[9,20],[7,23],[4,22],[3,20]])
   b.p('wood',[[4,6],[7,5],[7,21],[5,22],[4,20]])
   b.p('side',[[7,5],[8,5],[8,20],[7,22],[6,21],[7,15]])
   b.l('light',[4,7],[4,18]);b.l('grain',[6,7],[6,12]);b.l('light',[5,17],[5,20])
   b.p('ink',[[2,4],[4,1],[8,1],[10,4],[9,6],[3,6]])
   b.p('light',[[3,4],[5,2],[8,2],[9,4],[7,5],[4,5]])
   b.l('highlight',[4,3],[6,2],[8,3]);b.l('side',[5,5],[8,5])
  }],
  ['Peg heads',b=>{b.r('dark',5,8,6,8);b.r('dark',5,15,6,15);b.r('light',5,14,5,14)}]
 ]},
 {slug:'fence-rail-east',name:'Village rail · east 32 px',w:32,h:26,anchor:[0,22],collision:{x:0,y:20,width:32,height:4},layers:[
  ['Contact shade',b=>{b.r('groundDark',0,23,31,24)}],
  ['Upper and lower rails',b=>{
   for(const y of [8,15]){
    b.r('ink',0,y,31,y+4);b.r('wood',0,y+1,31,y+3);b.r('light',0,y+1,31,y+1);b.r('side',0,y+3,31,y+3)
    b.l('highlight',[4,y+1],[10,y+1]);b.l('highlight',[21,y+1],[26,y+1])
   }
  }],
  ['Woodgrain',b=>{b.l('grain',[10,10],[15,10]);b.l('grain',[20,10],[23,10]);b.l('grain',[11,17],[13,17]);b.l('grain',[25,17],[28,17])}]
 ]},
 {slug:'fence-rail-north',name:'Village rail · north 32 px',w:14,h:58,anchor:[6,54],collision:{x:4,y:20,width:4,height:36},layers:[
  ['Contact shade',b=>{b.r('groundDark',7,22,9,54)}],
  ['Receding rails',b=>{
    // Rear anchor is [6,22]; front anchor [6,54]. 32px depth with the same
    // 14px post-to-cap separation used by horizontal timber.
    b.r('ink',4,8,8,47);b.r('side',5,9,7,46);b.r('light',5,9,5,46);b.r('dark',7,9,7,46)
    // A subtle separate face on the near end reads as a narrow receding rail.
    b.r('wood',6,12,6,44);b.l('highlight',[5,12],[5,18]);b.l('highlight',[5,30],[5,36]);b.l('grain',[6,21],[6,24]);b.l('grain',[6,37],[6,40])
  }],
  ['Rail end cap',b=>{b.p('side',[[4,40],[7,40],[8,43],[7,47],[5,47],[4,44]]) ;b.l('light',[5,41],[5,45]);b.r('dark',6,46,7,46)}]
 ]},
 {slug:'fence-gate',name:'Village gate · closed',w:32,h:26,anchor:[0,22],collision:{x:0,y:20,width:32,height:4},layers:[
  ['Contact shade',b=>b.r('groundDark',0,23,31,24)],
  ['Gate frame',b=>{
   for(const y of [8,15]){b.r('ink',2,y,29,y+4);b.r('wood',3,y+1,28,y+3);b.r('light',3,y+1,28,y+1);b.r('side',3,y+3,28,y+3)}
   for(const x of [2,27]){b.r('ink',x,6,x+2,20);b.r('wood',x+1,7,x+1,19)}
   b.p('ink',[[5,9],[8,8],[26,17],[26,20],[23,20],[5,12]])
   b.p('wood',[[6,10],[8,9],[25,18],[24,19],[6,11]])
   b.l('light',[8,10],[13,12],[18,15],[22,17])
  }],
  ['Iron hinge and latch',b=>{
   b.r('iron',2,9,6,10);b.r('iron',2,16,5,17);b.r('ironL',4,9,4,9);b.r('ironL',4,16,4,16)
   b.r('dark',25,12,29,13);b.r('iron',26,12,29,12);b.r('ironL',27,12,27,12)
  }]
 ]},
 {slug:'market-sign',name:'Village hanging shop sign',w:24,h:30,anchor:[11,26],collision:{x:9,y:24,width:4,height:4},layers:[
  ['Contact shade',b=>b.p('groundDark',[[7,25],[12,24],[17,26],[15,28],[8,28],[5,27]])],
  ['Signpost and arm',b=>{
   b.p('ink',[[9,5],[11,3],[13,5],[13,25],[11,27],[9,26]])
   b.r('wood',10,6,11,25);b.r('side',12,6,12,25);b.l('light',[10,7],[10,20])
   b.p('ink',[[3,5],[5,3],[22,3],[22,6],[20,7],[4,7]])
   b.r('wood',4,4,21,5);b.r('light',5,4,20,4);b.l('side',[12,7],[16,11])
   b.l('iron',[15,6],[15,10]);b.l('iron',[20,6],[20,10])
  }],
  ['Wooden plaque',b=>{
   b.p('ink',[[13,10],[15,9],[21,10],[22,12],[22,19],[20,21],[14,20],[13,18]])
   b.p('signLight',[[14,11],[20,11],[21,12],[21,18],[19,20],[14,19]])
   b.r('sign',14,12,20,18);b.l('highlight',[14,11],[20,11])
   // Simple basket pictogram, not text, readable at 1x.
   b.l('mark',[16,14],[16,13],[18,13],[19,14]);b.p('mark',[[15,15],[20,15],[19,18],[16,18]])
   b.r('light',17,16,18,16)
  }]
 ]}
]
const brush=()=>{const ops=[];return {ops,r:(c,x0,y0,x1,y1)=>ops.push({kind:'rectangle',filled:true,color:C[c],points:[[x0,y0],[x1,y1]]}),p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const rows=[]
try{
 await go('style.update',{patch:{name:'Quiet village timber',locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 for(const d of definitions){
  const {asset}=await go('asset.create',{name:d.name,width:d.w,height:d.h,category:'Village fence kit'}),assetId=asset.id
  const pivot=[d.anchor[0]/d.w,d.anchor[1]/d.h],record={slug:d.slug,name:d.name,width:d.w,height:d.h,anchor:d.anchor,pivot,collision:d.collision,assetId,operations:[]}
  await go('asset.update',{assetId,patch:{anchor:pivot,pivot,collision:d.collision,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','village','modular','fence'],description:'Original reusable 32px native village kit. Each distinct drawing layer remains editable.'}})
  for(const [i,[lname,fn]] of d.layers.entries()){
   const layerId=i?(await go('layer.create',{assetId,name:lname})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId,layerId,patch:{name:lname}})
   const b=brush();fn(b);await go('workflow.batch',{steps:b.ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))});record.operations.push({name:lname,layerId,strokes:b.ops})
  }
  const {data}=await go('render.preview',{assetId}),pngBytes=Buffer.from(data,'base64'),im=decode(pngBytes),allowed=new Set(palette.map(v=>v.slice(1).toLowerCase()))
  let n=0,minX=im.w,minY=im.h,maxX=-1,maxY=-1
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const i=(y*im.w+x)*4,a=im.data[i+3];assert.ok(a===0||a===255)
   if(a){assert.ok(allowed.has(im.data.subarray(i,i+3).toString('hex')));n++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
  }
  assert.ok(n>30&&minY>=0&&maxY<im.h)
  // East rail by definition touches canvas edges for seamless 32px joins;
  // vertical axis and all standalone silhouettes retain transparent margins.
  if(d.slug==='fence-rail-east')assert.deepEqual([minX,maxX],[0,31])
  else if(d.slug!=='fence-gate')assert.ok(minX>0&&maxX<im.w-1)
  const info=(await go('asset.inspect',{assetId})).asset
  assert.deepEqual(info.pivot,pivot);assert.deepEqual(info.anchor,pivot);assert.deepEqual(info.collision,d.collision)
  const archive=await go('editable_asset.export',{assetId}),preview=await go('editable_asset.preview',{data:archive.data})
  assert.equal(preview.data,data)
  const pid=(await app.call('project.create',{name:'Restore '+d.slug})).result.id
  const restored=(await app.call('editable_asset.restore',{projectId:pid,data:archive.data,fingerprint:preview.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})).result
  assert.equal((await app.call('render.preview',{projectId:pid,assetId:restored.assetId})).result.data,data)
  await write(d.slug+'.png',pngBytes);await write(d.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  rows.push({...record,im,data,hash:sha(pngBytes),opaquePixels:n,bounds:[minX,minY,maxX,maxY],archiveRestoresExactly:true})
 }
 const existing=(await go('workspace.inspect')).assets
 const quiet=existing.filter(a=>a.name.toLowerCase().includes('meadow')&&a.width===32)
 const track=existing.filter(a=>a.name.toLowerCase().includes('track')&&a.width===32)
 assert.ok(quiet.length>=3&&track.length>=1)
 const bg=decode(Buffer.from((await go('render.preview',{assetId:quiet[0].id})).data,'base64'))
 const sheet=bitmap(240,64)
 for(let y=0;y<2;y++)for(let x=0;x<8;x++)blit(sheet,bg,x*32,y*32)
 for(const [i,r] of rows.entries())blit(sheet,r.im,i*48+Math.floor((48-r.width)/2),Math.min(58-r.anchor[1],64-r.height))
 await write('fence-kit-native.png',png(sheet));await write('fence-kit-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 // A three-sided enclosure with a closed gate on the southern edge. Native
 // post/rail spacing is exactly 32px on both axes. No automatic physics claim.
 const grid=Array.from({length:9},(_,i)=>i>=6&&i<=7?'111111111111':'000000000000')
 const mapId=(await go('tileset.save',{name:'Village paddock study',grid,baseTiles:{foregroundAssetId:track[0].id,backgroundAssetId:quiet[0].id,backgroundVariantAssetIds:quiet.slice(1).map(a=>a.id),variants:true}})).assetId
 const props=[],placements=[]
 const add=(slug,x,y)=>{const r=rows.find(r=>r.slug===slug),c=r.collision
  props.push({assetId:r.assetId,x,y,anchor:r.anchor,collisionFootprints:[{dx:c.x+c.width/2-r.anchor[0],dy:c.y+c.height/2-r.anchor[1],width:c.width,height:c.height}]})
  placements.push({slug,x,y,anchor:r.anchor,collision:props.at(-1).collisionFootprints[0]})
 }
 // Outer bounds 96..224 × 64..160. Horizontal rails connect on the
 // post center grid, vertical rails anchor their front endpoint.
 for(const x of [96,128,160,192])add('fence-rail-east',x,64)
 for(const x of [96,128,192])add('fence-rail-east',x,160)
 add('fence-gate',160,160)
 for(const y of [96,128,160])for(const x of [96,224])add('fence-rail-north',x,y)
 for(const x of [96,128,160,192,224])for(const y of [64,160])add('fence-post',x,y)
 for(const y of [96,128])for(const x of [96,224])add('fence-post',x,y)
 add('market-sign',245,176)
 const scene={mapId,spawn:[1,6],blocked:[],props}
 const preview=await app.call('scene.stage.preview',{projectId,scene}),saved=await go('scene.stage.save',{scene,name:'Village fence native kit',expectedVersion:preview.version})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,preview.result.data)
 const native=decode(Buffer.from(preview.result.data,'base64'))
 await write('fence-paddock-native.png',png(native));await write('fence-paddock-2x.png',png(resize(native,native.w*2,native.h*2)))
 const archive=(await go('project.export_file')).data;await write('village-fence-kit.spriteforge',Buffer.from(archive,'base64'))
 const restored=(await app.call('project.import_file',{data:archive})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:restored,assetId:saved.assetId})).result.data,preview.result.data)
 assert.equal(new Set(rows.map(r=>r.hash)).size,definitions.length)
 assert.deepEqual(await readFile(source),original)
 const proof={source,palette,items:rows.map(({im,data,...r})=>r),placements,scene,savedId:saved.assetId,portableRestoreExact:true,scale:1,closedGate:true,openGateByRemoval:true}
 await write('fence-kit-proof.json',JSON.stringify(proof,null,2))
 console.log(rows.map(r=>({slug:r.slug,opaque:r.opaquePixels,bounds:r.bounds,pivot:r.anchor,hash:r.hash})))
}finally{app.close()}
