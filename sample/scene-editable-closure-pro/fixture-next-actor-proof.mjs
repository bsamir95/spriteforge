// Concrete headroom gate for a newer same-rig actor. Import valid source
// actor and prior scene separately into a disposable in-memory Engine.
// Fixture-only Store assembly represents ordinary live editable state. It
// never bypasses or changes production portable import/export limits; full
// export is explicitly tested against those unchanged limits.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {unzipSync} from 'fflate'
import {expectedGraph,expectedBlobKeys,listAssets,sorted,strip} from './fixture-dependency-oracle.mjs'
const [newArg,outArg,...flags]=process.argv.slice(2)
assert.ok(newArg&&outArg,'usage: node fixture-next-actor-proof.mjs NEW_ACTOR_MERGE_DIR OUT [--save-portables]')
assert.ok(flags.every(x=>x==='--save-portables'))
const newDir=resolve(newArg),out=resolve(outArg),here=fileURLToPath(new URL('.',import.meta.url)),sample=resolve(here,'..')
fs.mkdirSync(out,{recursive:true})
const read=p=>fs.readFileSync(p),parse=p=>JSON.parse(read(p)),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
const actorNames=fs.readdirSync(newDir).filter(n=>n.endsWith('.spriteforge'));assert.equal(actorNames.length,1,'Choose one merged editable actor')
const actorFile=join(newDir,actorNames[0]),actorRaw=read(actorFile),actor=JSON.parse(actorRaw),proof=parse(join(newDir,'proof.json'))
assert.equal(sha(actorRaw),proof.projectHash);assert.equal(proof.exportFrames,420);assert.equal(proof.exportClips,64)
const actorDir=join(sample,'character-native-interaction-pro/integrated/final'),base405=JSON.parse(read(join(actorDir,'interaction-actions.spriteforge'))),proof405=parse(join(actorDir,'proof.json'))
const oldDir=join(sample,'character-native-field-pro/integrated'),oldRaw=read(join(oldDir,'field-actions.spriteforge')),oldActor=JSON.parse(oldRaw),oldProof=parse(join(oldDir,'proof.json'))
assert.equal(sha(oldRaw),oldProof.projectHash)
assert.deepEqual(proof.group,proof405.group);assert.deepEqual(proof.group,oldProof.group)
assert.deepEqual(Object.keys(actor.project.assets),Object.keys(base405.project.assets))
const dirs=new Set(Object.values(proof.group))
for(const[id,a]of Object.entries(base405.project.assets))if(!dirs.has(id))assert.deepEqual(strip(actor.project.assets[id]),strip(a),'Non-direction source changed '+id)
const newExpected=Object.fromEntries(['godot','phaser'].map(engine=>[engine,sha(read(join(newDir,engine+'.zip')))]))
const fieldDir=join(sample,'character-scene-field-pro/evidence/runtime'),carryDir=join(sample,'character-scene-directional-carry-pro/evidence')
const fieldProof=parse(join(fieldDir,'fixture-proof.json')),carryProof=parse(join(carryDir,'integrated-scene-proof.json'))
assert.equal(fieldProof.sourceHash,oldProof.projectHash);assert.equal(carryProof.sourceHash,oldProof.projectHash)
const scopes=[
 {name:'field',scene:join(fieldDir,'scene-field.spriteforge'),sourceSha:fieldProof.portableHash,root:fieldProof.sceneId,fullAssets:144,retainedAssets:70,expected:{godot:fieldProof.godotZipHash,phaser:fieldProof.phaserZipHash},preview:join(fieldDir,'scene-native-preview.png'),mode:'field'},
 {name:'carry',scene:join(carryDir,'scene-integrated-field-carry.spriteforge'),sourceSha:carryProof.portableHash,root:'33456ef4-63b',fullAssets:141,retainedAssets:68,expected:Object.fromEntries(carryProof.report.map(x=>[x.target,x.sha256])),preview:join(carryDir,'scene-native-preview.png'),mode:'carry'},
 {name:'actor',root:proof.group.down,fullAssets:126,retainedAssets:56,expected:newExpected}
]
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result},rows=[]
const limits={portable:18000000,raw:12000000}
const rawSize=blobs=>Object.values(blobs).reduce((n,b)=>n+Buffer.from(b,'base64').length,0)
try{
 // This valid standalone actor import verifies and inserts all added content
 // addressed blobs into the SAME disposable Store before scene assembly.
 const actorProjectId=call('project.import_file',{data:actorRaw.toString('base64')}).id
 const actorLive=e.store.load(actorProjectId).p
 for(const [id,a]of Object.entries(actor.project.assets))assert.deepEqual(strip(actorLive.assets[id]),strip(a))
 for(const scope of scopes){
  let projectId=actorProjectId,originalScene=null,allBlobs=actor.blobs,assembled=false
  if(scope.scene){
   const sceneRaw=read(scope.scene),scene=JSON.parse(sceneRaw);originalScene=sceneRaw
   assert.equal(sha(sceneRaw),scope.sourceSha)
   projectId=call('project.import_file',{data:sceneRaw.toString('base64')}).id
   const {p,row}=e.store.load(projectId),oldProject=structuredClone(p)
   for(const [id,a]of Object.entries(oldActor.project.assets))assert.deepEqual(strip(p.assets[id]),strip(a),'Old scene actor ancestry not exact '+id)
   for(const id of dirs)p.assets[id]={...structuredClone(actorLive.assets[id]),projectId}
   for(const[id,a]of Object.entries(oldProject.assets))if(!dirs.has(id))assert.deepEqual(p.assets[id],a,'Unrelated scene asset changed '+id)
   assert.deepEqual(p.assets[scope.root],oldProject.assets[scope.root]);assert.deepEqual(p.style,oldProject.style)
   allBlobs={...scene.blobs}
   for(const [k,b]of Object.entries(actor.blobs)){if(allBlobs[k]!==undefined)assert.equal(allBlobs[k],b);else allBlobs[k]=b}
   // Only in-memory fixture setup. Product API still runs all export guards.
   e.store.save(p,row,'QA fixture: same eight actor IDs, verified live blobs')
   assembled=true
  }
  const {p}=e.store.load(projectId),before=structuredClone(p)
  assert.equal(Object.keys(p.assets).length,scope.fullAssets)
  const allIds=new Set(Object.keys(p.assets)),required=expectedBlobKeys(p,allIds)
  const fullBlobs=Object.fromEntries(sorted(required).map(k=>{assert.ok(allBlobs[k]);assert.equal(sha(Buffer.from(allBlobs[k],'base64')),k);return [k,allBlobs[k]]}))
  // Size derived mechanically from the exact live document and verified
  // required blobs; no fake export was synthesized or used for production.
  const wouldBeBytes=Buffer.byteLength(JSON.stringify({format:'spriteforge-project',version:1,project:p,blobs:fullBlobs})),wouldBeRaw=rawSize(fullBlobs)
  const revisionState=()=>{const{head,undo,redo}=call('workspace.inspect',{projectId});assert.ok(head!==undefined);return{head,undo,redo}},rev=revisionState()
  const fullAttempt=e.call('project.export_file',{projectId})
  let fullBytes=null,fullArchive=null,capError=null
  if(wouldBeBytes>limits.portable||wouldBeRaw>limits.raw){
   assert.equal(fullAttempt.ok,false,'Over-budget full export must fail')
   assert.match(fullAttempt.error?.message??'',/Project file exceeds (?:12 MB of uncompressed content|18 MB)/)
   capError=fullAttempt.error.message
  }else{
   assert.ok(fullAttempt.ok,fullAttempt.error?.message);fullBytes=bytes(fullAttempt.result);fullArchive=JSON.parse(fullBytes)
   assert.equal(fullBytes.length,wouldBeBytes);assert.equal(rawSize(fullArchive.blobs),wouldBeRaw);assert.deepEqual(fullArchive.project,p);assert.deepEqual(fullArchive.blobs,fullBlobs)
  }
  const expected=expectedGraph(p,scope.root),omitted=sorted(allIds).filter(id=>!expected.has(id));assert.equal(expected.size,scope.retainedAssets)
  for(const id of dirs)assert.ok(expected.has(id))
  const selected=call('project.export_file',{projectId,assetIds:[scope.root]}),subset=bytes(selected),sub=JSON.parse(subset),again=bytes(call('project.export_file',{projectId,assetIds:[scope.root]}))
  assert.deepEqual(subset,again)
  const m=selected.selection;assert.ok(m);assert.deepEqual(m.assetIds,[scope.root]);assert.deepEqual(sorted(m.retainedAssetIds),sorted(expected));assert.equal(m.selectedCount,1);assert.equal(m.retainedCount,expected.size);assert.equal(m.omittedCount,omitted.length)
  assert.deepEqual(sorted(Object.keys(sub.project.assets)),sorted(expected));assert.deepEqual(sub.project.style,p.style)
  for(const id of expected)assert.deepEqual(sub.project.assets[id],p.assets[id])
  const keys=expectedBlobKeys(p,expected);assert.deepEqual(sorted(Object.keys(sub.blobs)),sorted(keys));for(const k of keys)assert.equal(sub.blobs[k],fullBlobs[k])
  assert.equal(m.portableBytes,subset.length);assert.equal(m.rawBytes,rawSize(sub.blobs));assert.ok(m.portableBytes<limits.portable&&m.rawBytes<limits.raw&&m.portableBytes<wouldBeBytes)
  const subsetId=call('project.import_file',{data:subset.toString('base64')}).id,reopened=JSON.parse(bytes(call('project.export_file',{projectId:subsetId})))
  for(const id of expected)assert.deepEqual(strip(reopened.project.assets[id]),strip(p.assets[id]))
  assert.deepEqual(reopened.project.style,p.style);assert.deepEqual(reopened.blobs,sub.blobs);assert.equal(Object.keys(reopened.project.assets).length,expected.size)
  const parity=[]
  if(scope.mode){
   const preview1=bytes(call('scene.stage.preview',{projectId,assetId:scope.root})),preview2=bytes(call('scene.stage.preview',{projectId:subsetId,assetId:scope.root}))
   assert.deepEqual(preview1,read(scope.preview));assert.deepEqual(preview2,preview1)
   fs.writeFileSync(join(out,scope.name+'-native-preview.png'),preview2)
   parity.push({tool:'scene.stage.preview',sha256:sha(preview2),frozenExact:true,fullLiveVsSubsetExact:true})
   for(const target of ['godot','phaser']){
    const a=bytes(call('scene.stage.export',{projectId,assetId:scope.root,target})),b=bytes(call('scene.stage.export',{projectId:subsetId,assetId:scope.root,target}))
    assert.equal(sha(a),scope.expected[target]);assert.deepEqual(b,a);parity.push({tool:'scene.stage.export',target,sha256:sha(b),frozenExact:true,fullLiveVsSubsetExact:true})
   }
  }else{
   const ids=Object.values(proof.group)
   for(const engine of ['godot','phaser']){
    const a=bytes(call('export.engine',{projectId,ids,engine})),b=bytes(call('export.engine',{projectId:subsetId,ids,engine}))
    assert.equal(sha(a),scope.expected[engine]);assert.deepEqual(b,a)
    const clips=JSON.parse(Buffer.from(unzipSync(b)['animations.json']));assert.equal(clips.length,64);assert.equal(clips.reduce((n,c)=>n+c.frames.length,0),420)
    parity.push({tool:'export.engine',engine,sha256:sha(b),frameCount:420,clipCount:64,newActorPackExact:true,fullLiveVsSubsetExact:true})
   }
  }
  assert.deepEqual(revisionState(),rev);assert.deepEqual(e.store.load(projectId).p,before)
  if(fullBytes){assert.deepEqual(bytes(call('project.export_file',{projectId})),fullBytes)}
  else{const retry=e.call('project.export_file',{projectId});assert.equal(retry.ok,false);assert.equal(retry.error.message,capError)}
  if(scope.scene)assert.deepEqual(read(scope.scene),originalScene)
  assert.deepEqual(read(actorFile),actorRaw);assert.equal(sha(read(join(oldDir,'field-actions.spriteforge'))),oldProof.projectHash)
  if(flags.includes('--save-portables'))fs.writeFileSync(join(out,scope.name+'-selected.spriteforge'),subset)
  rows.push({scope:scope.name,root:scope.root,fixtureOnlyLiveAssembly:assembled,fullAssets:scope.fullAssets,retainedAssets:expected.size,omittedAssets:omitted.length,
   fullRequiredRawBytes:wouldBeRaw,fullComputedPortableBytes:wouldBeBytes,fullExportStatus:fullBytes?'actual-pass':'rejected-by-existing-cap',fullActualExportBytes:fullBytes?.length??null,fullCapError:capError,
   remainingFullPortableHeadroom:limits.portable-wouldBeBytes,remainingFullRawHeadroom:limits.raw-wouldBeRaw,
   selectedPortableBytes:subset.length,selectedRawBytes:m.rawBytes,remainingSelectedPortableHeadroom:limits.portable-subset.length,remainingSelectedRawHeadroom:limits.raw-m.rawBytes,
   selectedSha:sha(subset),retainedBlobCount:keys.size,fullBlobCount:required.size,retained:listAssets(p.assets,expected),omitted:listAssets(p.assets,omitted),
   wholeSelectedPortableReopenExact:true,sourceReadonly:true,styleAndRetainedMetadataExact:true,reachableBlobSetAndBytesExact:true,allRuntimeParityExact:true,parity})
  console.log('PASS',scope.name,rows.at(-1).fullExportStatus,wouldBeBytes,'→',subset.length,'portable bytes')
 }
 fs.writeFileSync(join(out,'next-actor-closure-proof.json'),JSON.stringify({actual:true,actorSha:proof.projectHash,frameCount:420,clipCount:64,limits,sourceUnchanged:true,results:rows},null,2)+'\n')
}finally{e.store.db.close()}
