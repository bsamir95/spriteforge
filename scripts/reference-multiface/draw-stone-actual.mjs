import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize} from '../../core/raster.js'
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]||'multiface-stone-output');mkdirSync(dir,{recursive:true});const out=pathToFileURL(dir+'/'),put=(n,b)=>writeFileSync(new URL(n,out),b)
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a),palette=['#342A32','#51505B','#6B6870','#8A8580','#ADA49A','#D1C5B0']
const faces={},sources={};
async function make(key,w,h,bg,marks){const a=(await call('asset.create',{name:'Original stone plinth '+key,width:w,height:h})).result.asset
 const paint=(color,p,kind='pencil',filled=false)=>call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind,color,points:p,filled})
 await paint(bg,[[0,0],[w-1,h-1]],'rectangle',true)
 for(const [color,x1,y1,x2,y2] of marks)await paint(color,[[x1,y1],[x2,y2]])
 faces[key]={assetId:a.id,layerId:a.layers[0].id,sourceRect:{x:0,y:0,width:w,height:h}}
 sources[key]=(await call('render.preview',{assetId:a.id})).result.data;put(key+'.png',Buffer.from(sources[key],'base64'))
}
try{
 await call('style.update',{patch:{palette,locked:true,lighting:'Upper left'}})
 const [dark,shade,mid,stone,light,hi]=palette
 await make('front',20,12,stone,[
 [shade,0,0,19,0],[light,0,1,19,1],[mid,0,2,19,2],[mid,0,3,19,3],
 [light,2,4,7,4],[light,13,4,17,4],[mid,0,6,6,6],[mid,7,7,19,7],
 [mid,6,4,6,5],[mid,13,5,13,6],[light,1,8,5,8],[light,9,9,16,9],
 [mid,4,9,4,10],[mid,15,9,15,10],[shade,0,11,19,11], [shade,0,1,0,10],[mid,19,1,19,10]])
 await make('right',12,12,mid,[
 [shade,0,0,11,0],[stone,0,1,11,1],[shade,0,2,11,2],[shade,0,3,11,3],
 [stone,1,4,6,4],[stone,8,5,10,5],[shade,0,7,5,7],[shade,6,6,11,6],
 [shade,4,4,4,6],[shade,8,5,8,6],[stone,2,8,6,8],[stone,7,9,10,9],
 [shade,5,9,5,10],[shade,0,11,11,11],[shade,11,1,11,10]])
 await make('top',20,8,light,[
 [stone,0,0,19,0],[hi,0,1,19,1],[stone,0,7,19,7],
 [stone,0,2,0,6],[stone,19,2,19,6],[stone,5,3,13,3],[stone,6,4,6,6],
 [stone,14,2,14,5],[hi,2,5,5,5],[hi,9,5,12,5],[hi,15,6,18,6]])
 const old=await Promise.all(Object.values(faces).map(f=>call('asset.inspect',{assetId:f.assetId})))
 const geometry={joint:[32,24],left:[12,20],right:[44,18],height:12},args={name:'Original stone plinth',planar:true,canvas:{width:56,height:48},geometry,faces,expectedVersion:(await call('workspace.inspect')).version}
 const preview=(await call('reference_multiface.preview',args)).result;assert.equal((await call('workspace.inspect')).version,args.expectedVersion)
 const saved=await call('reference_multiface.apply',{...args,approved:true,fingerprint:preview.fingerprint});const {assetId,asset}=saved.result
 assert.deepEqual(asset.layers.map(l=>l.name),['Front','Right','Top']);assert.equal((await call('render.preview',{assetId})).result.data,preview.after)
 for(let i=0;i<old.length;i++)assert.deepEqual(old[i].result,(await call('asset.inspect',{assetId:old[i].result.assetId})).result)
 const data=(await call('editable_asset.export',{assetId})).result.data;assert.equal((await call('editable_asset.preview',{data})).result.data,preview.after);put('stone-plinth.sfasset.zip',Buffer.from(data,'base64'))
 put('stone-plinth-1x.png',Buffer.from(preview.after,'base64'));const r=decode(Buffer.from(preview.after,'base64'));put('stone-plinth-4x.png',png(resize(r,r.w*4,r.h*4)))
 const source=bitmap(56,12);let off=0;for(const n of ['front','right','top']){const src=decode(Buffer.from(sources[n],'base64'));blit(source,src,off,0);off+=src.w+2}put('source-1x.png',png(source));put('source-4x.png',png(resize(source,224,48)))
 const ref=decode(readFileSync(new URL('../../sample/asset-production-pro/pilot3/sandstone.png',import.meta.url))),board=bitmap(56+ref.w+12,Math.max(48,ref.h+10));blit(board,r,0,0);blit(board,ref,56+8,10);put('comparison-1x.png',png(board));put('comparison-4x.png',png(resize(board,board.w*4,board.h*4)))
 const {after,...meta}=preview;put('metrics.json',JSON.stringify({...meta,sourceUnchanged:true,archiveExact:true,layerNames:asset.layers.map(l=>l.name)},null,2));console.log(JSON.stringify(preview.metrics,null,2))
}finally{app.close()}
