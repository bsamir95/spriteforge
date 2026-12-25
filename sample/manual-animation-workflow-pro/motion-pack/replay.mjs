// Diagnostic actual native motion transfer; not a generator, not an
// art-quality score. Run from repo root with Node 24.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Engine } from '../../../core/index.js'
import { digest } from '../../../core/store.js'
import { decode,region,resize,png } from '../../../core/raster.js'
import { unzipSync } from 'fflate'
const out=process.argv[2]??'output/manual-animation-workflow/motion-pack'
mkdirSync(out,{recursive:true})
const archive='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const bytes=readFileSync(archive),e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const projectId=call('project.import_file',{data:bytes.toString('base64')}).id
 const go=(tool,args={})=>call(tool,{projectId,...args}),read=()=>e.store.load(projectId)
 const sourceAssetId='d4b969d8-c34',source=read().p.assets[sourceAssetId]
 const assetId=go('asset.duplicate',{assetId:sourceAssetId,name:'Native rest-only pose-pack demonstration'}).assetId
 go('timeline.selection',{assetId,operation:'delete',indices:source.frames.slice(1).map((_,i)=>i+1)})
 const before=read().p.assets[assetId],head=read().row.version
 const args={assetId,sourceAssetId,tags:['run','floor-pickup','fish-cast','fish-wait','fish-reel','chop'],targetFrame:0}
 const preview=go('timeline.preview_motion_pack',args)
 assert.equal(read().row.version,head);assert.deepEqual(read().p.assets[assetId],before)
 assert.equal(preview.frameCount,40);assert.equal(preview.rows.length,6);assert.ok(preview.rows.every(r=>r.rasterDependent))
 assert.equal(preview.rows.find(r=>r.tag==='fish-wait').distinctRenders,1)
 const image=decode(Buffer.from(preview.data,'base64'))
 writeFileSync(join(out,'native-pose-only-1x.png'),Buffer.from(preview.data,'base64'))
 writeFileSync(join(out,'native-pose-only-4x.png'),png(resize(image,image.w*4,image.h*4)))
 const applied=go('timeline.apply_motion_pack',{...args,expectedVersion:preview.reviewedVersion,reviewToken:preview.reviewToken})
 const after=read().p.assets[assetId]
 assert.deepEqual(applied.rows,preview.rows);assert.deepEqual(read().p.assets[sourceAssetId],source)
 assert.deepEqual(after.frames[0],before.frames[0]);assert.deepEqual(after.layers,before.layers);assert.deepEqual(after.skeleton,before.skeleton)
 for(const [r,row] of preview.rows.entries()){
   for(const f of row.frames)assert.equal(digest(e.store.render(after,f.index).data),f.rgbaSha256)
   for(const {column,index} of row.shown)assert.deepEqual(region(image,column*after.width,r*after.height,after.width,after.height),e.store.render(after,index))
 }
 let old
 for(const engine of ['godot','phaser']){
  const bundle=unzipSync(Buffer.from(go('export.engine',{ids:[assetId],engine}).data,'base64'))
  if(old) {assert.deepEqual(bundle['atlas.png'],old['atlas.png']);assert.deepEqual(bundle['animations.json'],old['animations.json'])}
  old=bundle
  const animations=JSON.parse(Buffer.from(bundle['animations.json'])),atlas=decode(Buffer.from(bundle['atlas.png']))
  for(const row of preview.rows){
    const clip=animations.find(c=>c.tag===row.tag);assert.deepEqual(clip.frames.map(f=>f.index),row.destinationOrder)
    for(const f of clip.frames){assert.equal(f.ms,after.frames[f.index].duration);assert.equal(f.event,after.frames[f.index].event);assert.deepEqual(region(atlas,...f.rect),e.store.render(after,f.index))}
  }
 }
 assert.deepEqual(readFileSync(archive),bytes)
 const summary={scope:'compatible native side-view skeletal keys only; donor artwork/props and raster-dependent actions are not reproduced',archiveSha256:digest(bytes),sourceAssetId,targetBaseFrames:before.frames.length,targetFrames:after.frames.length,
   donorUnchanged:true,oldDrawingUnchanged:true,previewReadOnly:true,oneCommit:true,exactPreviewAndEnginePixels:true,packageFrames:preview.frameCount,maxContactError:preview.maxContactError,
   rows:preview.rows}
 const file=JSON.stringify(summary,null,2)+'\n';writeFileSync(join(out,'proof.json'),file);console.log('PASS native rest-only pose pack: 6 clips,40 native frames, exact preview and both engine bundles')
}finally{e.store.db.close()}
