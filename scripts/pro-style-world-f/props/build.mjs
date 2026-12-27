import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync,readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {createHash} from 'node:crypto';
import {studio} from '../../../sdk.js';
import {bitmap, blit, decode, png, resize} from '../../../core/raster.js';
import {assets} from './recipes.mjs';
const profile=JSON.parse(readFileSync(new URL('../../../sample/pro-style-world-f/style-profile.json',import.meta.url))).style;
const palette=profile.palette;

const out=resolve(process.argv[2]??'sample/pro-style-world-f/props');
mkdirSync(out,{recursive:true});
const app=studio({database:':memory:'});
const raw=data=>Buffer.from(data,'base64');
const hash=b=>createHash('sha256').update(b).digest('hex');
const save=(name,b)=>writeFileSync(join(out,name),b);
const rows=[];
const calls={};
async function go(projectId,tool,args={}) {
 calls[tool]=(calls[tool]??0)+1;
 const r=await app.call(tool,{projectId,...args});
 return r.result;
}
try {
 const {id:projectId}=await go('woodland','project.create',{name:'Misli Meşə · original native village props'});
 assert.equal((await go(projectId,'workspace.inspect')).assets.length,0);
 await go(projectId,'style.update',{patch:profile});
 for(const r of assets){
  const {asset}=await go(projectId,'asset.create',{name:r.name,width:r.width,height:r.height,category:r.category});
  const assetId=asset.id;
  assert.ok(decode(raw((await go(projectId,'render.preview',{assetId})).data)).data.every(x=>x===0));
  const layers=[];
  for(const [i,l] of r.layers.entries()){
   const layerId=i===0?asset.layers[0].id:(await go(projectId,'layer.create',{assetId,name:l.name})).layerId;
   if(i===0)await go(projectId,'layer.update',{assetId,layerId,patch:{name:l.name}});
   for(let n=0;n<l.strokes.length;n+=50){
    await go(projectId,'workflow.batch',{steps:l.strokes.slice(n,n+50).map(stroke=>({tool:'draw.stroke',args:{assetId,layerId,...stroke}}))});
   }
   layers.push({name:l.name,id:layerId,strokes:l.strokes.length});
  }
  const anchor=[r.anchor[0]/r.width,r.anchor[1]/r.height];
  await go(projectId,'asset.update',{assetId,patch:{anchor,pivot:anchor,collision:r.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original hand-authored 1x pixel geometry. Editable material planes, no external artwork.',tags:['pro-style-world-f','native-props',r.slug]}});
  const bytes=raw((await go(projectId,'render.preview',{assetId})).data);
  const im=decode(bytes);
  let opaque=0,minx=im.w,miny=im.h,maxx=-1,maxy=-1;
  const colors=new Set();
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const i=(y*im.w+x)*4,a=im.data[i+3];
   assert.ok(a===0||a===255,'Nonbinary alpha');
   if(!a)continue;
   opaque++; minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);
   const c='#'+Buffer.from(im.data.subarray(i,i+3)).toString('hex');assert.ok(palette.includes(c),c);colors.add(c);
  }
  assert.ok(opaque>0&&minx>0&&miny>0&&maxx<im.w-1&&maxy<im.h-1,'Crop');
  for(const l of layers){
   const layerBytes=raw((await go(projectId,'render.preview',{assetId,layerId:l.id})).data);
   const layerImage=decode(layerBytes);
   let count=0;
   for(let n=0;n<layerImage.data.length;n+=4){
     const a=layerImage.data[n+3];assert.ok(a===0||a===255,'Nonbinary layer alpha');
     if(a){count++;assert.ok(palette.includes('#'+Buffer.from(layerImage.data.subarray(n,n+3)).toString('hex')),'Layer outside locked palette');}
   }
   assert.ok(count,'Empty structural layer');
   l.sha256=hash(layerBytes);l.opaque=count;
  }
  save(r.slug+'.png',bytes);
  rows.push({slug:r.slug,assetId,width:r.width,height:r.height,anchor,anchorPixels:r.anchor,collision:r.collision,layers,sha256:hash(bytes),opaque,bounds:[minx,miny,maxx,maxy],colors:colors.size});
 }
 const archive=raw((await go(projectId,'project.export_file',{assetIds:rows.map(r=>r.assetId)})).data);
 save('village-props.spriteforge',archive);
 const {id:reopened}=await go(projectId,'project.import_file',{data:archive.toString('base64')});
 for(const r of rows){
  assert.equal(hash(raw((await go(reopened,'render.preview',{assetId:r.assetId})).data)),r.sha256);
  const {asset}=await go(reopened,'asset.inspect',{assetId:r.assetId});
  assert.deepEqual(asset.anchor,r.anchor);assert.deepEqual(asset.pivot,r.anchor);assert.deepEqual(asset.collision,r.collision);assert.equal(asset.tileSize,32);assert.equal(asset.pixelScale,1);
  for(const l of r.layers)assert.equal(hash(raw((await go(reopened,'render.preview',{assetId:r.assetId,layerId:l.id})).data)),l.sha256);
 }
 const style=(await go(reopened,'style.get')).style;
 for(const [key,value] of Object.entries(profile))assert.deepEqual(style[key],value,key);
 // Verify one reversible actual brush edit in the reopened editable workspace.
 const edited=rows[0],layerId=edited.layers.at(-1).id;
 await go(reopened,'draw.stroke',{assetId:edited.assetId,layerId,kind:'pencil',color:palette[0],size:1,points:[[1,1]]});
 assert.notEqual(hash(raw((await go(reopened,'render.preview',{assetId:edited.assetId})).data)),edited.sha256);
 await go(reopened,'history.undo');
 assert.equal(hash(raw((await go(reopened,'render.preview',{assetId:edited.assetId})).data)),edited.sha256);
 assert.equal(hash(raw((await go(reopened,'render.preview',{assetId:rows[1].assetId})).data)),rows[1].sha256);
 // Actual composites only, uniform flat muted backdrop for native size review.
 const board=bitmap(308,76);
 for(let i=0;i<board.data.length;i+=4)board.data.set([73,99,59,255],i);
 for(const [i,r] of rows.entries()){
  const im=decode(raw((await go(reopened,'render.preview',{assetId:r.assetId})).data));
  blit(board,im,[40,116,180,255][i]-r.anchorPixels[0],67-r.anchorPixels[1]);
 }
 save('board-native.png',png(board));save('board-2x.png',png(resize(board,board.w*2,board.h*2)));
 const manifest={assets:rows,palette,project: 'village-props.spriteforge',archiveSha256:hash(archive),calls,strokeCount:rows.flatMap(r=>r.layers).reduce((n,l)=>n+l.strokes,0),roundTrip:{assets:rows.length,layers:rows.flatMap(r=>r.layers).length,pixelExact:true},styleLocked:true,undoPixelExact:true,nativeScale:1,tileSize:32};
 save('manifest.json',JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({strokeCount:manifest.strokeCount,roundTrip:manifest.roundTrip,assets:rows.map(({slug,sha256,opaque,colors})=>({slug,sha256,opaque,colors}))}));
}finally{app.close()}
