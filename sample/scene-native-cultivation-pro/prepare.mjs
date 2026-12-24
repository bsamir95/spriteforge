// Native cultivation fixture: exact translations of existing editable Plant /
// Harvest layers, no new color, redraw, mirror or invented asset pixels.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {bitmap,blit,bounds,png,region,resize,decode} from '../../core/raster.js'
import {expectedGraph,expectedBlobKeys,sorted,strip} from '../scene-editable-closure-pro/fixture-dependency-oracle.mjs'
const out=resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true})
const artOnly=process.argv.includes('--art-only')
const oldDir=new URL('../scene-native-three-field-pro/evidence/',import.meta.url)
const source=new URL('scene-three-field.spriteforge',oldDir),raw=fs.readFileSync(source)
const sourceProof=JSON.parse(fs.readFileSync(new URL('fixture-proof.json',oldDir)))
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
assert.equal(sha(raw),sourceProof.portableSha)
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
const xy=[3,4],translation=[-8,-12],anchor=[16,28],root=[104,144]
const cropLocal=[root[0]-xy[0]*32,root[1]-xy[1]*32]
const counts=im=>Array.from(im.data).filter((v,i)=>i%4===3&&v===255).length
const eq=(a,b)=>assert.deepEqual(a.data,b.data)
function prepare(){
try{
 const projectId=call('project.import_file',{data:raw.toString('base64')}).id
 const p=e.store.load(projectId).p,oldId=sourceProof.newSceneId,old=structuredClone(p.assets[oldId].sceneStage),actor=p.assets[old.player.assetId]
 assert.deepEqual(actor.anchor.map(x=>x*32),anchor);assert.equal(Object.keys(p.assets).length,70)
 const clip=(tag)=>actor.clips.find(c=>c.tag===tag),layer=name=>actor.layers.find(l=>l.name===name)
 assert.equal(clip('plant').order.length,7);assert.equal(clip('harvest').order.length,7)
 const seedFrame=clip('plant').order[4],cropFrame=clip('harvest').order[0]
 const donors={seed:{frame:seedFrame,layer:layer('Planting seed'),count:3},crop:{frame:cropFrame,layer:layer('Harvest planted turnip'),count:29}}
 const overlays={},artRows=[]
 for(const [name,d] of Object.entries(donors)){
  const source=e.store.render(actor,d.frame,d.layer.id),overlay=blit(bitmap(32,32),source,...translation)
  assert.equal(counts(source),d.count);assert.equal(counts(overlay),d.count)
  assert.deepEqual(bounds(overlay),{...bounds(source),x:bounds(source).x+translation[0],y:bounds(source).y+translation[1]})
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const k=(y*32+x)*4;if(!source.data[k+3])continue
   const u=x+translation[0],v=y+translation[1];assert.ok(u>=4&&u<28&&v>=4&&v<28)
   assert.equal(overlay.data.readUInt32BE((v*32+u)*4),source.data.readUInt32BE(k))
   assert.equal(root[0]+x-anchor[0],xy[0]*32+u);assert.equal(root[1]+y-anchor[1],xy[1]*32+v)
  }
  if(name==='seed')eq(source,e.store.render(actor,clip('plant').order[5],d.layer.id))
  else for(const i of clip('harvest').order.slice(0,3))eq(source,e.store.render(actor,i,d.layer.id))
  const id=call('image.import',{projectId,name:'Willow field · native '+name,category:'Terrain',png:png(overlay).toString('base64'),provenance:'Exact integer translation from native editable '+d.layer.name+' frame '+d.frame+'; no recolor or resize'}).assetId
  const a=e.store.load(projectId).p.assets[id];eq(e.store.render(a),overlay)
  assert.equal(a.frames.length,1);assert.equal(a.layers.length,1);assert.ok(!a.layers[0].locked)
  overlays[name]={id,image:overlay}
  fs.writeFileSync(join(out,name+'-native.png'),png(overlay));fs.writeFileSync(join(out,name+'-4x.png'),png(resize(overlay,128,128)))
  artRows.push({name,id,sourceAssetId:actor.id,sourceFrame:d.frame,sourceLayerId:d.layer.id,sourceBounds:bounds(source),overlayBounds:bounds(overlay),opaque:d.count,translation,sha256:sha(png(overlay)),sourcePixelSha:sha(source.data),sourceRGBAExact:true,editable:true})
 }
 const map=p.assets[old.mapId],terrain=e.store.render(map),base=region(terrain,96,128,32,32),dug=e.store.render(p.assets[old.player.field.dugAssetId]),wet=e.store.render(p.assets[old.player.field.wetAssetId])
 const eligible=[]
 for(let y=1;y<map.grid.length-1;y++)for(let x=1;x<map.grid[0].length-1;x++)if([-1,0,1].every(dy=>[-1,0,1].every(dx=>map.grid[y+dy][x+dx]==='1'))){
  const tile=region(terrain,x*32,y*32,32,32);let fringe=true
  for(let v=0;v<32;v++)for(let u=0;u<32;u++)if(u<4||v<4||u>=28||v>=28){const k=(v*32+u)*4;if(tile.data.readUInt32BE(k)!==base.data.readUInt32BE(k))fringe=false}
  const overlappingProps=old.props.filter(q=>{const a=p.assets[q.assetId],l=q.x-q.anchor[0],t=q.y-q.anchor[1];return x*32<l+a.width&&(x+1)*32>l&&y*32<t+a.height&&(y+1)*32>t}).map(q=>q.assetId)
  eligible.push({cell:[x,y],fringe,overlappingProps})
 }
 assert.deepEqual(eligible.filter(c=>c.fringe&&!c.overlappingProps.length).map(c=>c.cell),[xy])
 const copy=im=>({...im,data:Buffer.from(im.data)})
 const states=[base,dug,blit(copy(dug),overlays.seed.image),blit(copy(wet),overlays.seed.image),blit(copy(wet),overlays.crop.image),wet]
 const board=bitmap(32*states.length,32);states.forEach((v,i)=>blit(board,v,32*i,0))
 fs.writeFileSync(join(out,'field-states-1x.png'),png(board));fs.writeFileSync(join(out,'field-states-4x.png'),png(resize(board,board.w*4,board.h*4)))
 fs.writeFileSync(join(out,'art-proof.json'),JSON.stringify({sourceSha:sha(raw),sourceUnchanged:true,sourceActor:actor.id,actorAnchor:anchor,tile:xy,exactRootWorld:root,rootLocal:cropLocal,geometryCandidates:eligible,chosenSingleCellReason:'Only unoccupied full interior soil with actual compatible tile fringe; separate plant and ripe-harvest scenes preserve original map/props.',art:artRows,boardOrder:['bare','dug','planted','watered','ripe','wet'],visualBoardIsAuthoredAssetPreviewNotRuntime:true},null,2)+'\n')
 if(artOnly){console.log('PASS donor overlays native exact',artRows);return}
 const oldExports=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(call('scene.stage.export',{projectId,assetId:oldId,target}))]))
 for(const [target,b]of Object.entries(oldExports))assert.equal(sha(b),sourceProof.newExports[target])
 const oldPreview=bytes(call('scene.stage.preview',{projectId,assetId:oldId}))
 const scenes=[]
 for(const mode of ['plant','harvest']){
  const folder=join(out,mode);fs.mkdirSync(folder,{recursive:true})
  const scene=structuredClone(old);scene.player.field.cultivation={seedAssetId:overlays.seed.id,cropAssetId:overlays.crop.id,ripeCells:mode==='harvest'?[xy]:[]}
  const saved=call('scene.stage.save',{projectId,scene,name:'Willow Market · native '+mode+' QA'}),id=saved.assetId,current=e.store.load(projectId).p
  const zips=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(call('scene.stage.export',{projectId,assetId:id,target}))]))
  const g=unzipSync(zips.godot),ph=unzipSync(zips.phaser);assert.deepEqual(g['scene.json'],ph['assets/scene.json'])
  const m=JSON.parse(Buffer.from(g['scene.json'])),oldG=unzipSync(oldExports.godot),oldM=JSON.parse(Buffer.from(oldG['scene.json']))
  // Every previous scene clip is preserved, even if player-N.png indices
  // shift due to additional native frames.
  for(const [face,clips]of Object.entries(oldM.player.views))for(const [tag,frames]of Object.entries(clips)){
   assert.equal(m.player.views[face][tag].length,frames.length)
   for(const [i,{image,...meta}]of frames.entries()){
    const {image:ni,...nm}=m.player.views[face][tag][i];assert.deepEqual(nm,meta);assert.deepEqual(g[ni],oldG[image])
   }
  }
  const ownership=[]
  for(const tag of ['plant','harvest']){
   const frames=m.player.views.down['field-'+tag];assert.equal(frames.length,7)
   for(const [i,frame]of frames.entries()){
    const index=clip(tag).order[i],src=actor.frames[index],original=e.store.render(actor,index),actual=decode(Buffer.from(g[frame.image]))
    assert.equal(frame.duration,src.duration);assert.equal(frame.event,src.event)
    assert.deepEqual(g[frame.image],ph['assets/'+frame.image])
    const split=(tag==='plant'&&i>=3&&i<=5)||(tag==='harvest'&&i<3)
    const donor=donors[tag==='plant'?'seed':'crop'],world=e.store.render(actor,donor.frame,donor.layer.id)
    if(split){
     // Independent native RGBA oracle: all source pixels outside the world
     // raster must be unchanged. Recompose exact donor underneath actor.
     let changed=0
     for(let k=0;k<actual.data.length;k+=4){
      if(!world.data[k+3])assert.equal(actual.data.readUInt32BE(k),original.data.readUInt32BE(k),'Unrelated actor pixel changed')
      if(actual.data.readUInt32BE(k)!==original.data.readUInt32BE(k))changed++
     }
     assert.ok(changed>0)
     eq(blit(blit(bitmap(32,32),world),actual),original)
     ownership.push({tag,index,frame:i,split:true,changed,compositeExact:true,worldPixelCount:counts(world)})
    }else{
     eq(actual,original);ownership.push({tag,index,frame:i,split:false,actorExact:true,
      ...(tag==='plant'&&i===6?{persistentSeedIntentional:true}: {})})
    }
   }
  }
  assert.equal(ownership.filter(x=>x.split).length,6)
  assert.deepEqual(Buffer.from(g['field-seed.png']),png(overlays.seed.image));assert.deepEqual(Buffer.from(g['field-crop.png']),png(overlays.crop.image))
  assert.deepEqual(g['field-seed.png'],ph['assets/field-seed.png']);assert.deepEqual(g['field-crop.png'],ph['assets/field-crop.png'])
  // Runtime agents may start checking this exact package while portable
  // closure proof runs; final receipt below is written only after all gates.
  for(const [target,b]of Object.entries(zips))fs.writeFileSync(join(folder,target+'.zip'),b)
  fs.writeFileSync(join(folder,'field-bare.png'),png(base));fs.writeFileSync(join(folder,'seed-native.png'),png(overlays.seed.image));fs.writeFileSync(join(folder,'crop-native.png'),png(overlays.crop.image))
  console.log('PACK READY '+mode,Object.fromEntries(Object.entries(zips).map(([k,v])=>[k,sha(v)])))
  // Existing oracle traverses saved explicit references; independently
  // insist seed & crop are both in the selected dependency set.
  const expected=expectedGraph(current,id),keys=expectedBlobKeys(current,expected)
  assert.equal(expected.size,72);assert.ok(expected.has(overlays.seed.id)&&expected.has(overlays.crop.id));assert.ok(!expected.has(oldId))
  const selected=call('project.export_file',{projectId,assetIds:[id]}),portable=bytes(selected),archive=JSON.parse(portable)
  assert.deepEqual(sorted(Object.keys(archive.project.assets)),sorted(expected));assert.deepEqual(sorted(Object.keys(archive.blobs)),sorted(keys));assert.equal(selected.selection.rawBytes,Object.values(archive.blobs).reduce((n,b)=>n+Buffer.from(b,'base64').length,0));assert.equal(selected.selection.portableBytes,portable.length)
  assert.ok(portable.length<18000000&&selected.selection.rawBytes<12000000)
  assert.deepEqual(bytes(call('project.export_file',{projectId,assetIds:[id]})),portable)
  const reopened=call('project.import_file',{data:portable.toString('base64')}).id,rr=e.store.load(reopened).p
  for(const aid of expected)assert.deepEqual(strip(rr.assets[aid]),strip(current.assets[aid]))
  assert.deepEqual(rr.style,current.style)
  for(const [target,b]of Object.entries(zips)){assert.deepEqual(bytes(call('scene.stage.export',{projectId:reopened,assetId:id,target})),b);fs.writeFileSync(join(folder,target+'.zip'),b)}
  fs.writeFileSync(join(folder,'scene-cultivation.spriteforge'),portable);fs.writeFileSync(join(folder,'field-bare.png'),png(base));fs.writeFileSync(join(folder,'seed-native.png'),png(overlays.seed.image));fs.writeFileSync(join(folder,'crop-native.png'),png(overlays.crop.image));fs.writeFileSync(join(folder,'scene-native-preview.png'),g['preview.png'])
  const proof={mode,sourceSha:sha(raw),sourceUnchanged:true,sceneId:id,oldSceneId:oldId,root,cell:xy,oldClipPixelsAndMetadataExact:true,nativeCultivationFrames:14,cultivationActorOwnershipRecomposedExact:true,ownership,oldExports:Object.fromEntries(Object.entries(oldExports).map(([k,v])=>[k,sha(v)])),newExports:Object.fromEntries(Object.entries(zips).map(([k,v])=>[k,sha(v)])),selected: selected.selection,portableSha:sha(portable),selectedReopenExact:true,manifestField:m.player.field}
  fs.writeFileSync(join(folder,'fixture-proof.json'),JSON.stringify(proof,null,2)+'\n');scenes.push(proof)
  console.log('PASS '+mode,portable.length,proof.newExports)
 }
 const live=e.store.load(projectId).p;for(const [aid,a]of Object.entries(p.assets))assert.deepEqual(live.assets[aid],a)
 for(const [target,b]of Object.entries(oldExports))assert.deepEqual(bytes(call('scene.stage.export',{projectId,assetId:oldId,target})),b)
 assert.deepEqual(bytes(call('scene.stage.preview',{projectId,assetId:oldId})),oldPreview)
 assert.deepEqual(fs.readFileSync(source),raw)
 fs.writeFileSync(join(out,'fixture-summary.json'),JSON.stringify({sourceSha:sha(raw),sourceUnchanged:true,oldExportsAndPreviewExact:true,scenes},null,2)+'\n')
}finally{e.store.db.close()}
}
prepare()
