// Independent real-project closure acceptance. The new public API selects a
// dependency closure; this oracle does not call its closure implementation.
// No source portable, scene asset or runtime pack is rewritten.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {unzipSync} from 'fflate'
import {expectedGraph,expectedBlobKeys,listAssets,sorted,strip} from './fixture-dependency-oracle.mjs'
const [outArg,...flags]=process.argv.slice(2);assert.ok(outArg,'usage: node fixture-closure-proof.mjs OUT [--save-portables]')
const savePortables=flags.includes('--save-portables');assert.ok(flags.every(x=>x==='--save-portables'))
const out=resolve(outArg),here=fileURLToPath(new URL('.',import.meta.url)),sample=resolve(here,'..')
fs.mkdirSync(out,{recursive:true})
const read=p=>fs.readFileSync(p),parse=p=>JSON.parse(read(p)),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
const actorDir=join(sample,'character-native-interaction-pro/integrated/final'),actorFile=join(actorDir,'interaction-actions.spriteforge'),actorRaw=read(actorFile),actor=JSON.parse(actorRaw),actorProof=parse(join(actorDir,'proof.json')),actorRuntime=parse(join(actorDir,'runtime/summary.json'))
const oldActDir=join(sample,'character-native-field-pro/integrated'),oldActFile=join(oldActDir,'field-actions.spriteforge'),oldActRaw=read(oldActFile),oldActor=JSON.parse(oldActRaw),oldProof=parse(join(oldActDir,'proof.json'))
assert.equal(sha(actorRaw),actorProof.projectHash);assert.equal(sha(oldActRaw),oldProof.projectHash)
assert.deepEqual(actorProof.group,oldProof.group);assert.deepEqual(Object.keys(actor.project.assets),Object.keys(oldActor.project.assets))
const dirs=new Set(Object.values(actorProof.group))
for(const [id,a]of Object.entries(oldActor.project.assets))if(!dirs.has(id))assert.deepEqual(strip(a),strip(actor.project.assets[id]))
const fieldDir=join(sample,'character-scene-field-pro/evidence/runtime'),carryDir=join(sample,'character-scene-directional-carry-pro/evidence')
const fieldProof=parse(join(fieldDir,'fixture-proof.json')),carryProof=parse(join(carryDir,'integrated-scene-proof.json'))
assert.equal(fieldProof.sourceHash,oldProof.projectHash);assert.equal(carryProof.sourceHash,oldProof.projectHash)
const scopes=[
 {name:'field',file:join(fieldDir,'scene-field.spriteforge'),sourceSha:fieldProof.portableHash,root:fieldProof.sceneId,expectedAssets:70,fullAssets:144,expected:{godot:fieldProof.godotZipHash,phaser:fieldProof.phaserZipHash},preview:join(fieldDir,'scene-native-preview.png'),mode:'field'},
 {name:'carry',file:join(carryDir,'scene-integrated-field-carry.spriteforge'),sourceSha:carryProof.portableHash,root:'33456ef4-63b',expectedAssets:68,fullAssets:141,expected:Object.fromEntries(carryProof.report.map(x=>[x.target,x.sha256])),preview:join(carryDir,'scene-native-preview.png'),mode:'carry'},
 {name:'actor',file:actorFile,sourceSha:actorProof.projectHash,root:actorProof.group.down,expectedAssets:56,fullAssets:126,expected:{godot:actorRuntime.godotZipHash,phaser:actorRuntime.phaserZipHash}}
]
const rawSize=a=>Object.values(a.blobs).reduce((n,b)=>n+Buffer.from(b,'base64').length,0)

function expandedFixture(scope){
 const raw=read(scope.file);assert.equal(sha(raw),scope.sourceSha)
 const source=JSON.parse(raw)
 if(!scope.mode)return {raw,source,fixture:structuredClone(source)}
 const fixture=structuredClone(source)
 // All 126 actor assets originally present and exact. Only same eight views
 // receive the new editable action clips. Original scene style is retained.
 for(const[id,a]of Object.entries(oldActor.project.assets))assert.deepEqual(strip(fixture.project.assets[id]),strip(a))
 for(const id of dirs)fixture.project.assets[id]={...structuredClone(actor.project.assets[id]),projectId:fixture.project.id}
 for(const [key,b]of Object.entries(actor.blobs)){
  if(fixture.blobs[key]!==undefined)assert.equal(fixture.blobs[key],b)
  else{assert.equal(sha(Buffer.from(b,'base64')),key);fixture.blobs[key]=b}
 }
 for(const[id,a]of Object.entries(source.project.assets))if(!dirs.has(id))assert.deepEqual(fixture.project.assets[id],a)
 assert.deepEqual(fixture.project.style,source.project.style)
 assert.deepEqual(fixture.project.assets[scope.root],source.project.assets[scope.root])
 return {raw,source,fixture}
}
const checkedSummary=[]
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
try{
 for(const scope of scopes){
  const {raw,fixture}=expandedFixture(scope)
  const incoming=Buffer.from(JSON.stringify(fixture))
  assert.ok(incoming.length<=18000000&&rawSize(fixture)<=12000000,'Original full fixture must fit unchanged caps')
  const projectId=call('project.import_file',{data:incoming.toString('base64')}).id
  const revisionState=()=>{const {head,undo,redo}=call('workspace.inspect',{projectId});assert.ok(head!==undefined&&typeof undo==='boolean'&&typeof redo==='boolean');return {head,undo,redo}}
  const version=revisionState()
  const full=bytes(call('project.export_file',{projectId})),fullArchive=JSON.parse(full),p=fullArchive.project
  assert.equal(Object.keys(p.assets).length,scope.fullAssets)
  for(const[id,a]of Object.entries(fixture.project.assets))assert.deepEqual(strip(p.assets[id]),strip(a),'Full source changed after import '+id)
  assert.deepEqual(p.style,fixture.project.style)
  const expected=expectedGraph(p,scope.root),omitted=Object.keys(p.assets).filter(id=>!expected.has(id))
  assert.equal(expected.size,scope.expectedAssets,'Independent fixture graph changed unexpectedly')
  for(const id of dirs)assert.ok(expected.has(id),'Missing actual actor direction '+id)
  if(scope.mode){
   const s=p.assets[scope.root].sceneStage
   assert.ok(expected.has(s.mapId)&&expected.has(p.assets[s.mapId].atlasId))
   assert.ok(s.props.every(x=>expected.has(x.assetId)))
   if(scope.mode==='field')assert.ok([s.player.field.dugAssetId,s.player.field.wetAssetId].every(id=>expected.has(id)))
  }
  const selectionArgs={projectId,assetIds:[scope.root]},selection=call('project.export_file',selectionArgs),subset=bytes(selection),second=bytes(call('project.export_file',selectionArgs)),sub=JSON.parse(subset)
  assert.deepEqual(subset,second,'Selected export must be deterministic')
  assert.deepEqual(sorted(Object.keys(sub.project.assets)),sorted(expected),'Unexpected retained/omitted assets')
  assert.deepEqual(sub.project.style,p.style,'Style contract changed')
  for(const id of expected)assert.deepEqual(sub.project.assets[id],p.assets[id],'Retained editable asset metadata changed '+id)
  const blobSet=expectedBlobKeys(p,expected)
  assert.deepEqual(sorted(Object.keys(sub.blobs)),sorted(blobSet),'Duplicate or missing reachable blob')
  for(const k of blobSet){assert.equal(sub.blobs[k],fullArchive.blobs[k],'Retained blob bytes changed '+k);assert.equal(sha(Buffer.from(sub.blobs[k],'base64')),k)}
  const actualMeta=selection.selection;assert.ok(actualMeta,'Missing selection metadata')
  assert.deepEqual(actualMeta.assetIds,[scope.root])
  assert.deepEqual(sorted(actualMeta.retainedAssetIds),sorted(expected))
  assert.equal(actualMeta.selectedCount,1);assert.equal(actualMeta.retainedCount,expected.size);assert.equal(actualMeta.omittedCount,omitted.length)
  assert.equal(actualMeta.rawBytes,rawSize(sub));assert.equal(actualMeta.portableBytes,subset.length)
  assert.ok(subset.length<full.length&&rawSize(sub)<rawSize(fullArchive))
  const subsetId=call('project.import_file',{data:subset.toString('base64')}).id
  const reopenedRaw=bytes(call('project.export_file',{projectId:subsetId})),reopened=JSON.parse(reopenedRaw)
  assert.deepEqual(sorted(Object.keys(reopened.project.assets)),sorted(expected))
  for(const id of expected){assert.deepEqual(strip(reopened.project.assets[id]),strip(p.assets[id]),'Reopened retained asset metadata changed '+id)}
  assert.deepEqual(reopened.project.style,p.style)
  assert.deepEqual(reopened.blobs,sub.blobs)
  const results=[]
  if(scope.mode){
   const prev=bytes(call('scene.stage.preview',{projectId,assetId:scope.root})),now=bytes(call('scene.stage.preview',{projectId:subsetId,assetId:scope.root}))
   const expectedPreview=read(scope.preview);assert.deepEqual(prev,expectedPreview);assert.deepEqual(now,expectedPreview)
   fs.writeFileSync(join(out,scope.name+'-native-preview.png'),now)
   results.push({kind:'scene.stage.preview',sha256:sha(now),bytes:now.length,frozenExact:true,fullVsSelectedExact:true})
   for(const engine of ['godot','phaser']){
    const old=bytes(call('scene.stage.export',{projectId,assetId:scope.root,target:engine})),chosen=bytes(call('scene.stage.export',{projectId:subsetId,assetId:scope.root,target:engine}))
    assert.equal(sha(old),scope.expected[engine],'Full scene frozen package changed');assert.deepEqual(chosen,old)
    results.push({kind:'scene.stage.export',engine,sha256:sha(chosen),bytes:chosen.length,frozenExact:true,fullVsSelectedExact:true})
   }
  }else{
   const ids=Object.values(actorProof.group)
   for(const engine of ['godot','phaser']){
    const old=bytes(call('export.engine',{projectId,ids,engine})),chosen=bytes(call('export.engine',{projectId:subsetId,ids,engine}))
    assert.equal(sha(old),scope.expected[engine],'Full actor frozen package changed');assert.deepEqual(chosen,old)
    const clips=JSON.parse(Buffer.from(unzipSync(chosen)['animations.json']));assert.equal(clips.length,62);assert.equal(clips.reduce((n,c)=>n+c.frames.length,0),405)
    results.push({kind:'export.engine',engine,sha256:sha(chosen),bytes:chosen.length,clipCount:clips.length,frameCount:405,frozenExact:true,fullVsSelectedExact:true})
   }
  }
  assert.deepEqual(revisionState(),version,'Source project revision/undo/redo changed')
  assert.deepEqual(bytes(call('project.export_file',{projectId})),full,'Source full archive changed after selected export/reopen')
  assert.deepEqual(read(scope.file),raw);assert.deepEqual(read(actorFile),actorRaw);assert.deepEqual(read(oldActFile),oldActRaw)
  if(savePortables)fs.writeFileSync(join(out,scope.name+'-selected.spriteforge'),subset)
  checkedSummary.push({scope:scope.name,root:scope.root,sourceSha:scope.sourceSha,mergedActorSha:actorProof.projectHash,
   fullAssets:scope.fullAssets,retainedAssets:expected.size,omittedAssets:omitted.length,fullPortableBytes:full.length,selectedPortableBytes:subset.length,fullRawBytes:rawSize(fullArchive),selectedRawBytes:rawSize(sub),
   reductionPercent:100*(1-subset.length/full.length),fullBlobCount:Object.keys(fullArchive.blobs).length,retainedBlobCount:blobSet.size,selectedSha:sha(subset),retained:listAssets(p.assets,expected),omitted:listAssets(p.assets,omitted),
   actorDirectionCount:8,allRetainedEditableAssetsExact:true,allReachableBlobsExact:true,styleExact:true,portableReopenExact:true,sourceUnchanged:true,sourceRevisionUndoRedoExact:true,selectedExportRepeatExact:true,results})
  console.log('PASS',scope.name,scope.fullAssets+'→'+expected.size+' assets',full.length+'→'+subset.length+' bytes',results.length+' frozen native exports')
 }
 const summary={allActual:true,sourceUnchanged:true,exactIndependentGraph:true,fullVsSelectedRuntimeExact:true,results:checkedSummary}
 fs.writeFileSync(join(out,'closure-fixture-proof.json'),JSON.stringify(summary,null,2)+'\n')
}finally{e.store.db.close()}
