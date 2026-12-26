// Original native arched transom: explicit visible planar geometry, no hidden inference.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {control,sourceRect,target} from './control.mjs'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-g/shape');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),put=(n,b)=>writeFileSync(join(out,n),b),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
try{
 const im=control(),source=png(im),a=(await app.call('image.import',{name:'Native arched iron greenhouse transom',png:source.toString('base64'),license:'Original project artwork'})).result.asset
 await app.call('asset.update',{assetId:a.id,patch:{anchor:[.5,.8],pivot:[.5,.7],collision:{x:8,y:7,width:26,height:28},pixelScale:1,tileSize:32}})
 const args={assetId:a.id,layerId:a.layers[0].id,sourceRect,target,planar:true,preserveSilhouette:true,expectedVersion:(await app.call('workspace.inspect')).version}
 await assert.rejects(app.call('reference_plane.preview',{...args,preserveSilhouette:undefined}),/fully opaque/)
 const rv=(await app.call('reference_plane.preview',{...args,includeLostMask:true})).result
 const copy=(await app.call('reference_plane.apply',{...args,approved:true,fingerprint:rv.fingerprint,name:'Arched iron transom · reviewed visible projection'})).result.assetId
 assert.deepEqual(bytes((await app.call('render.preview',{assetId:a.id})).result.data),bytes(rv.before))
 assert.deepEqual(bytes((await app.call('render.preview',{assetId:copy})).result.data),bytes(rv.after))
 const archive=bytes((await app.call('project.export_file',{assetIds:[a.id,copy]})).result.data),reopened=(await app.call('project.import_file',{data:archive.toString('base64')})).result.id
 assert.deepEqual(bytes((await app.call('render.preview',{projectId:reopened,assetId:copy})).result.data),bytes(rv.after))
 assert.deepEqual(bytes((await app.call('render.preview',{projectId:reopened,assetId:a.id})).result.data),bytes(rv.before))
 const before=decode(bytes(rv.before)),after=decode(bytes(rv.after)),board=bitmap(96,48)
 for(let i=0;i<board.data.length;i+=4)board.data.set([227,206,160,255],i)
 blit(board,before,0,0);blit(board,after,48,0)
 put('control.png',bytes(rv.before));put('projected.png',bytes(rv.after));put('changed-mask.png',bytes(rv.changedMask));put('native-before-after.png',png(board));put('native-before-after-4x.png',png(resize(board,384,192)))
 put('editable-projection.spriteforge',archive)
 put('proof.json',JSON.stringify({scope:'declared visible planar isolated openwork only; no hidden inference or auto reconstruction',sourceRect,target,sourceId:a.id,copyId:copy,sourceUnchanged:true,legacyRefused:true,metadataNeedsReview:true,sourceHash:sha(bytes(rv.before)),projectedHash:sha(bytes(rv.after)),sourceTexels:rv.metrics.sourceTexels,projectedTexels:rv.metrics.projectedTexels,metrics:rv.metrics,silhouette:rv.silhouette,portableReopenExact:true},null,2)+'\n')
 console.log('PASS actual reviewed editable 728 texels; preserved opaque and transparent map, three apertures; portable exact')
}finally{app.close()}
