import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {studio} from '../../sdk.js';
import {bitmap,blit,decode,png,resize,hex} from '../../core/raster.js';
import {assets,palette} from './recipes.mjs';
const out=resolve(process.argv[2]??'sample/release-06-winter-props');
mkdirSync(out,{recursive:true});
const app=studio({database:':memory:'});
const raw=data=>Buffer.from(data,'base64');
const hash=b=>createHash('sha256').update(b).digest('hex');
const save=(n,b)=>writeFileSync(join(out,n),b);
const logs=[];
async function call(tool,args={}){
 const t=performance.now();
 const r=await app.call(tool,args);
 logs.push({tool,ms:+(performance.now()-t).toFixed(2),...(tool==='workflow.batch'?{steps:args.steps.map(s=>s.tool)}:{})});
 return r;
}
try{
 const projectId=(await call('project.create',{name:'Northwind · original winter assets'})).result.id;
 const go=async(tool,args={})=>(await call(tool,{projectId,...args})).result;
 const before=await go('workspace.inspect');
 assert.equal(before.assets.length,0);
 const rows=[];
 for(const r of assets){
  const a=(await go('asset.create',{name:r.name,width:r.width,height:r.height,category:r.category})).asset;
  const assetId=a.id;
  const blank=decode(raw((await go('render.preview',{assetId})).data));
  assert.ok(blank.data.every(v=>v===0));
  const layers=[];
  for(const [i,l] of r.layers.entries()){
   const layerId=i===0?a.layers[0].id:(await go('layer.create',{assetId,name:l.name})).layerId;
   if(i===0)await go('layer.update',{assetId,layerId,patch:{name:l.name}});
   for(let n=0;n<l.strokes.length;n+=50)await go('workflow.batch',{steps:l.strokes.slice(n,n+50).map(stroke=>({tool:'draw.stroke',args:{assetId,layerId,...stroke}}))});
   layers.push({name:l.name,layerId,strokes:l.strokes.length});
  }
  const normalizedAnchor=[r.anchor[0]/r.width,r.anchor[1]/r.height];
  await go('asset.update',{assetId,patch:{anchor:normalizedAnchor,pivot:normalizedAnchor,collision:r.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original native manually authored winter artwork. Blank source without external pixels. Editable material layers.',tags:['winter-audit',r.slug]}});
  const img=raw((await go('render.preview',{assetId})).data);
  const im=decode(img);
  let minx=im.w,miny=im.h,maxx=-1,maxy=-1,count=0;
  const pal=new Set();
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const i=(y*im.w+x)*4,a=im.data[i+3];assert.ok(a===255||a===0);
   if(!a)continue;count++;minx=Math.min(x,minx);miny=Math.min(y,miny);maxx=Math.max(x,maxx);maxy=Math.max(y,maxy);
   const c=hex(im.data.subarray(i,i+4));assert.ok(palette.includes(c),c);pal.add(c);
  }
  assert.ok(minx>0&&miny>0&&maxx<im.w-1&&maxy<im.h-1,'outer margin '+r.slug);
  for(const [i,l] of layers.entries()){
   const bytes=raw((await go('render.preview',{assetId,layerId:l.layerId})).data);
   l.sha256=hash(bytes);l.file=r.slug+'-layer-'+i+'.png';save(l.file,bytes);
  }
  const archive=raw((await go('editable_asset.export',{assetId})).data);
  save(r.slug+'.png',img);save(r.slug+'.sfasset.zip',archive);
  rows.push({slug:r.slug,id:assetId,name:r.name,width:r.width,height:r.height,anchor:r.anchor,normalizedAnchor,collision:r.collision,chimney:r.chimney??null,
    bounds:{x:minx,y:miny,width:maxx-minx+1,height:maxy-miny+1},opaque:count,paletteColors:pal.size,layerCount:layers.length,drawStrokes:layers.reduce((n,l)=>n+l.strokes,0),layers,nativeFile:r.slug+'.png',nativeSha256:hash(img),archive:r.slug+'.sfasset.zip',archiveSha256:hash(archive)});
 }
 const portable=raw((await go('project.export_file',{assetIds:rows.map(r=>r.id)})).data);
 save('northwind-props.spriteforge',portable);
 const reopened=(await call('project.import_file',{data:portable.toString('base64')})).result.id;
 for(const r of rows){
  const rgo=async(tool,args={})=>(await call(tool,{projectId:reopened,...args})).result;
  assert.equal(hash(raw((await rgo('render.preview',{assetId:r.id})).data)),r.nativeSha256);
  const a=(await rgo('asset.inspect',{assetId:r.id})).asset;
  assert.deepEqual(a.anchor,r.normalizedAnchor);assert.deepEqual(a.collision,r.collision);
  for(const l of r.layers)assert.equal(hash(raw((await rgo('render.preview',{assetId:r.id,layerId:l.layerId})).data)),l.sha256);
 }
 const manifest={schemaVersion:1,portable:'northwind-props.spriteforge',portableSha256:hash(portable),pixelScale:1,tileSize:32,styleLocked:false,projectId,assets:rows,palette,source:'original native authored draw.stroke shapes; no imported imagery',roundTrip:{assets:rows.length,layers:rows.reduce((n,r)=>n+r.layerCount,0),pixelExact:true}};
 save('manifest.json',JSON.stringify(manifest,null,2)+'\n');
 const board=bitmap(282,184);
 // Native rendering only: contact-sheet blits; no postprocessing/art modification.
 for(const [i,r] of rows.entries()){
  const im=decode(raw((await go('render.preview',{assetId:r.id})).data));
  const [x,y]=i<4?[[35,79],[89,79],[146,79],[204,79]][i]:i===4?[68,178]:[205,178];
  blit(board,im,x-r.anchor[0],y-r.anchor[1]);
 }
 save('board-native.png',png(board));save('board-3x.png',png(resize(board,board.w*3,board.h*3)));
 save('sdk-log.json',JSON.stringify(logs,null,2)+'\n');
 console.log(JSON.stringify({assets:rows.map(r=>({slug:r.slug,id:r.id,layerCount:r.layerCount,drawStrokes:r.drawStrokes,anchor:r.anchor,chimney:r.chimney,opaque:r.opaque})),roundTrip:manifest.roundTrip,portableSha256:manifest.portableSha256}));
}finally{app.close()}
