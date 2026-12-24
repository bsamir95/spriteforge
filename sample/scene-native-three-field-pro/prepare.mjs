// Original 420-frame editable selected scene; no donor pixels synthesized.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {region,png} from '../../core/raster.js'
import {expectedGraph,expectedBlobKeys,sorted,strip} from '../scene-editable-closure-pro/fixture-dependency-oracle.mjs'
const out=resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true})
const source=new URL('../scene-editable-closure-pro/evidence/field-selected.spriteforge',import.meta.url)
const sourceProof=JSON.parse(fs.readFileSync(new URL('../scene-editable-closure-pro/evidence/next-actor-closure-proof.json',import.meta.url))).results.find(r=>r.scope==='field')
const sourceRaw=fs.readFileSync(source),sourceArchive=JSON.parse(sourceRaw)
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
assert.equal(sha(sourceRaw),sourceProof.selectedSha)
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
try {
 const projectId=call('project.import_file',{data:sourceRaw.toString('base64')}).id
 const p=e.store.load(projectId).p,oldId=sourceProof.root,old=structuredClone(p.assets[oldId].sceneStage)
 const oldExports=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(call('scene.stage.export',{projectId,assetId:oldId,target}))]))
 for(const [target,data]of Object.entries(oldExports))assert.equal(sha(data),sourceProof.parity.find(x=>x.target===target).sha256)
 const originalPreview=bytes(call('scene.stage.preview',{projectId,assetId:oldId}))
 assert.equal(sha(originalPreview),sourceProof.parity.find(x=>x.tool==='scene.stage.preview').sha256)
 const scene=structuredClone(old);scene.player.field.mode='down-left-right'
 const saved=call('scene.stage.save',{projectId,scene,name:'Willow Market · native three-way field QA'}),id=saved.assetId
 const current=e.store.load(projectId).p
 for(const [aid,a]of Object.entries(p.assets))assert.deepEqual(current.assets[aid],a)
 assert.equal(Object.keys(current.assets).length,71)
 assert.deepEqual(bytes(call('scene.stage.preview',{projectId,assetId:id})),originalPreview)
 const zips=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(call('scene.stage.export',{projectId,assetId:id,target}))]))
 const g=unzipSync(zips.godot),ph=unzipSync(zips.phaser),m=JSON.parse(Buffer.from(g['scene.json']))
 assert.deepEqual(g['scene.json'],ph['assets/scene.json'])
 const oldG=unzipSync(oldExports.godot),oldM=JSON.parse(Buffer.from(oldG['scene.json']))
 assert.equal(m.player.field.mode,'down-left-right');assert.deepEqual(Object.keys(m.player.field.views).sort(),['down','left','right'])
 for(const [face,clips]of Object.entries(m.player.views)){
  const expected=oldM.player.views[face]
  assert.deepEqual(Object.keys(clips).sort(),[...Object.keys(expected),...(face==='left'?['field-dig','field-water']:[])].sort())
  for(const [tag,frames] of Object.entries(expected)){
   assert.equal(clips[tag].length,frames.length)
   for(const [i,{image,...metadata}] of frames.entries()){
    const {image:newImage,...newMetadata}=clips[tag][i]
    assert.deepEqual(newMetadata,metadata)
    assert.deepEqual(g[newImage],oldG[image],'Old native image changed '+face+' '+tag+' '+i)
   }
  }
  if(face==='left'){
   const group=current.assets[scene.player.assetId].directionSet
   const left=current.assets[group.members.left]
   assert.ok(left)
   for(const tag of ['dig','water']){
    const donor=left.clips.find(c=>c.tag===tag),rendered=clips['field-'+tag]
    assert.equal(rendered.length,tag==='dig'?7:8)
    for(const [i,frame] of rendered.entries()){
     const native=left.frames[donor.order[i]]
     assert.equal(frame.duration,native.duration);assert.equal(frame.event,native.event)
     assert.deepEqual(Buffer.from(g[frame.image]),png(e.store.render(left,donor.order[i])))
    }
   }
  }
 }
 const map=current.assets[scene.mapId],terrain=e.store.render(map),[x,y]=scene.player.field.cells[0]
 fs.writeFileSync(join(out,'field-bare.png'),png(region(terrain,x*32,y*32,32,32)))
 for(const [target,data]of Object.entries(zips))fs.writeFileSync(join(out,target+'.zip'),data)
 fs.writeFileSync(join(out,'scene-native-preview.png'),g['preview.png'])
 const selected=call('project.export_file',{projectId,assetIds:[id]}),portable=bytes(selected),archive=JSON.parse(portable),expected=expectedGraph(current,id),blobs=expectedBlobKeys(current,expected)
 assert.equal(expected.size,70);assert.ok(!expected.has(oldId));assert.deepEqual(sorted(Object.keys(archive.project.assets)),sorted(expected));assert.deepEqual(sorted(Object.keys(archive.blobs)),sorted(blobs))
 assert.equal(selected.selection.portableBytes,portable.length);assert.ok(selected.selection.rawBytes<12000000&&portable.length<18000000)
 assert.deepEqual(bytes(call('project.export_file',{projectId,assetIds:[id]})),portable)
 const reopened=call('project.import_file',{data:portable.toString('base64')}).id,r=e.store.load(reopened).p
 for(const aid of expected)assert.deepEqual(strip(r.assets[aid]),strip(current.assets[aid]))
 assert.deepEqual(r.style,current.style)
 for(const [target,data]of Object.entries(zips))assert.deepEqual(bytes(call('scene.stage.export',{projectId:reopened,assetId:id,target})),data)
 for(const [target,data]of Object.entries(oldExports))assert.deepEqual(bytes(call('scene.stage.export',{projectId,assetId:oldId,target})),data)
 assert.deepEqual(fs.readFileSync(source),sourceRaw)
 fs.writeFileSync(join(out,'scene-three-field.spriteforge'),portable)
 fs.writeFileSync(join(out,'fixture-proof.json'),JSON.stringify({sourceSha:sha(sourceRaw),sourceUnchanged:true,oldSceneId:oldId,newSceneId:id,oldSceneExportsExact:Object.fromEntries(Object.entries(oldExports).map(([k,v])=>[k,sha(v)])),newExports:Object.fromEntries(Object.entries(zips).map(([k,v])=>[k,sha(v)])),previewUnchanged:true,selectedReopenExportExact:true,selected: selected.selection,portableSha:sha(portable),manifestField:m.player.field,actionFrames:45,sourceRetainedNativeAssets:true},null,2)+'\n')
 console.log('PASS native three-way scene fixture and legacy ZIP exact',m.player.field,portable.length)
}finally{e.store.db.close()}
