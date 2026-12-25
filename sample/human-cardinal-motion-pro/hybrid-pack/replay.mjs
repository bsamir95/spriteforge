// Real authored native action proof: no offline frame/rig merge.
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,region,png,resize} from '../../../core/raster.js'
import {framePlacements} from '../../../core/layer-placement.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {unzipSync} from 'fflate'
const file=process.argv[2]??'output/human-hybrid/input/human-right/editable.spriteforge',out=process.argv[3]??'output/human-cardinal-hybrid-pack'
const data=readFileSync(file),sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const sourceAssetId='77ebc419-f80',tags=['floor-pickup','floor-putdown','fish-cast','fish-wait','fish-reel']
mkdirSync(out,{recursive:true})
try{
 const pid=call('project.import_file',{data:data.toString('base64')}).id
 const read=()=>e.store.load(pid),get=id=>read().p.assets[id],scope=(t,args)=>call(t,{projectId:pid,...args})
 const source=get(sourceAssetId),assetId=scope('asset.duplicate',{assetId:sourceAssetId,name:'Native right · reviewed hybrid action pack'}).assetId
 scope('timeline.selection',{assetId,operation:'delete',indices:source.frames.flatMap((f,i)=>tags.includes(f.tag)?[i]:[])})
 const before=get(assetId),args={assetId,sourceAssetId,tags,targetFrame:0}
 const layerPairs=source.layers.map(s=>({sourceLayerId:s.id,targetLayerId:before.layers.find(l=>l.name===s.name).id}))
 // Select just native hands and the action props for a partial reviewed preview.
 const selectedNames=['Far hand','Near hand','Wooden floor crate','Fishing rod','Fishing line','Fishing bobber']
 const partial=scope('timeline.preview_motion_pack',{...args,artwork:{layerPairs:layerPairs.filter(p=>selectedNames.includes(source.layers.find(l=>l.id===p.sourceLayerId).name))}})
 assert.ok(partial.rows.every(r=>r.warnings.includes('partial-artwork-transfer')&&r.warnings.includes('donor-layer-order-not-copied')))
 const plain=scope('timeline.preview_motion_pack',args)
 const artwork={layerPairs,copyLayerOrder:true},preview=scope('timeline.preview_motion_pack',{...args,artwork})
 assert.equal(preview.donorArtworkTransferred,true);assert.ok(preview.rows.every(r=>!r.rasterDependent))
 assert.ok(preview.rows.every(r=>!r.omittedChannels.includes('donor-layer-order')))
 assert.equal(read().row.version,preview.reviewedVersion)
 for(const incorrect of [{...args,artwork:{layerPairs:layerPairs.slice(1),copyLayerOrder:true}},{...args,artwork:{layerPairs:[layerPairs[0],layerPairs[0]]}},{...args,artwork,expectedVersion:preview.reviewedVersion,reviewToken:partial.reviewToken}]){
   const t=incorrect.reviewToken?'timeline.apply_motion_pack':'timeline.preview_motion_pack'
   assert.equal(e.call(t,{projectId:pid,...incorrect}).ok,false)
   assert.equal(read().row.version,preview.reviewedVersion)
 }
 scope('timeline.apply_motion_pack',{...args,artwork,expectedVersion:preview.reviewedVersion,reviewToken:preview.reviewToken})
 const a=get(assetId)
 assert.deepEqual(a.layers,before.layers);assert.deepEqual(a.skeleton,before.skeleton)
 assert.deepEqual(a.frames.slice(0,before.frames.length),before.frames);assert.deepEqual(a.clips.slice(0,before.clips.length),before.clips)
 assert.deepEqual(get(sourceAssetId),source)
 let oldFrameComparisons=0,layerComparisons=0,fullComparisons=0,visiblePropFrames=0
 for(let i=0;i<before.frames.length;i++){assert.deepEqual(e.store.render(a,i),e.store.render(before,i));oldFrameComparisons++}
 const maxFrames=Math.max(...preview.rows.map(r=>r.frames.length)),board=bitmap(a.width*maxFrames,a.height*preview.rows.length)
 for(const [rowIndex,row] of preview.rows.entries())for(const [col,{index,sourceIndex}] of row.frames.entries()){
  const f=a.frames[index],d=source.frames[sourceIndex]
  assert.deepEqual(e.store.render(a,index),e.store.render(source,sourceIndex));fullComparisons++
  for(const {sourceLayerId,targetLayerId} of layerPairs){
   const over=d.overrides[sourceLayerId]??{},dst=f.overrides[targetLayerId],l=source.layers.find(l=>l.id===sourceLayerId)
   assert.equal(dst.pixels,over.pixels??l.pixels);assert.equal(dst.celLink,undefined)
   for(const k of ['x','y','opacity'])assert.equal(dst[k],over[k])
   assert.deepEqual(e.store.render(a,index,targetLayerId),e.store.render(source,sourceIndex,sourceLayerId));layerComparisons++
  }
  for(const part of framePlacements(a,f)){
   if(selectedNames.slice(2).includes(part.layer.name)&&part.layer.visible&&part.layer.opacity*(part.over.opacity??1)>0&&e.store.render(a,index,part.layer.id).data.some((v,i)=>i%4===3&&v>0))visiblePropFrames++
  }
  blit(board,e.store.render(a,index),col*a.width,rowIndex*a.height)
 }
 const archive=Buffer.from(scope('project.export_file',{assetIds:[assetId]}).data,'base64'),newPid=call('project.import_file',{data:archive.toString('base64')}).id
 const reopened=e.store.load(newPid).p.assets[assetId]
 assert.deepEqual({...reopened,projectId:a.projectId},a)
 for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(reopened,i),e.store.render(a,i))
 let atlasOccurrences=0
 for(const engine of ['godot','phaser']){
  const zip=Buffer.from(scope('export.engine',{engine,ids:[assetId]}).data,'base64'),files=unzipSync(zip),atlas=decode(Buffer.from(files['atlas.png'])),clips=JSON.parse(Buffer.from(files['animations.json']))
  for(const c of clips){const expected=a.clips.find(x=>x.tag===c.tag);assert.equal(c.direction,expected.direction);assert.equal(c.loop,expected.loop)
    for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null);atlasOccurrences++}}
  writeFileSync(join(out,engine+'.zip'),zip)
 }
 writeFileSync(join(out,'editable.spriteforge'),archive);writeFileSync(join(out,'native-1x.png'),png(board));writeFileSync(join(out,'native-4x.png'),png(resize(board,board.w*4,board.h*4)))
 writeFileSync(join(out,'plain.png'),Buffer.from(plain.data,'base64'));writeFileSync(join(out,'partial.png'),Buffer.from(partial.data,'base64'));writeFileSync(join(out,'complete.png'),Buffer.from(preview.data,'base64'))
 const proof={sourceHash:sha(data),sourceUnchanged:true,assetId,sourceAssetId,clips:tags,oldFrameComparisons,fullComparisons,layerComparisons,visiblePropFrames,atlasOccurrences,portableReopenExact:true,artwork:preview.artwork,selectedNames,partialWarnings:partial.rows.map(r=>[r.tag,r.warnings]),scope:'Exact compositing for complete mapping of this original compatible native source; partial mapping only guarantees chosen channels and requires visual review. Not live engine playback.'}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');assert.equal(sha(readFileSync(file)),sha(data));console.log(JSON.stringify({...proof,artwork:{...proof.artwork,layerPairs:undefined}}))
}finally{e.store.db.close()}
