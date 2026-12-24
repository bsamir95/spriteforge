// Verify the interaction actor in both previously reviewed native scenes.
// Only replacement of the same eight direction asset IDs (and new content
// addressed blobs) occurs in a temporary clone; frozen source files untouched.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {unzipSync} from 'fflate'
const [actorDir,outArg]=process.argv.slice(2);assert.ok(actorDir,'usage: node check-existing-scenes.mjs MERGED_DIR [OUT_DIR]')
const out=resolve(outArg??join(actorDir,'existing-scenes')),here=fileURLToPath(new URL('.',import.meta.url)),sample=resolve(here,'../..')
fs.mkdirSync(out,{recursive:true})
const read=p=>fs.readFileSync(p),parse=p=>JSON.parse(read(p)),sha=b=>createHash('sha256').update(b).digest('hex')
const actorFile=join(actorDir,'interaction-actions.spriteforge'),mergedRaw=read(actorFile),merged=JSON.parse(mergedRaw),mergeProof=parse(join(actorDir,'proof.json'))
assert.equal(sha(mergedRaw),mergeProof.projectHash)
const oldActorFile=join(sample,'character-native-field-pro/integrated/field-actions.spriteforge'),oldActorRaw=read(oldActorFile),oldActor=JSON.parse(oldActorRaw),oldProof=parse(join(sample,'character-native-field-pro/integrated/proof.json'))
assert.equal(sha(oldActorRaw),oldProof.projectHash)
assert.deepEqual(mergeProof.group,oldProof.group)
assert.deepEqual(Object.keys(oldActor.project.assets),Object.keys(merged.project.assets))
assert.deepEqual(oldActor.project.style,merged.project.style)
const dirs=new Set(Object.values(mergeProof.group)),strip=({projectId,...rest})=>rest
for(const [id,a]of Object.entries(oldActor.project.assets)){
 if(!dirs.has(id))assert.deepEqual(strip(a),strip(merged.project.assets[id]),'Non-directional actor source changed '+id)
}
const fieldDir=join(sample,'character-scene-field-pro/evidence/runtime'),carryDir=join(sample,'character-scene-directional-carry-pro/evidence')
const fieldProof=parse(join(fieldDir,'fixture-proof.json')),carryProof=parse(join(carryDir,'integrated-scene-proof.json'))
assert.equal(fieldProof.sourceHash,oldProof.projectHash);assert.equal(carryProof.sourceHash,oldProof.projectHash)
const scopes=[
 {scope:'native field E/R',file:join(fieldDir,'scene-field.spriteforge'),hash:fieldProof.portableHash,sceneId:fieldProof.sceneId,expected:{godot:fieldProof.godotZipHash,phaser:fieldProof.phaserZipHash},mode:'field'},
 {scope:'three-direction native carry F',file:join(carryDir,'scene-integrated-field-carry.spriteforge'),hash:carryProof.portableHash,sceneId:null,expected:Object.fromEntries(carryProof.report.map(s=>[s.target,s.sha256])),mode:'carry'}
]
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result},report=[]
try{
 for(const s of scopes){
  const oldRaw=read(s.file),source=JSON.parse(oldRaw),archive=structuredClone(source)
  assert.equal(sha(oldRaw),s.hash)
  const {project}=archive;
  assert.deepEqual(Object.keys(project.assets).filter(id=>dirs.has(id)).sort(),[...dirs].sort())
  for(const[id,a]of Object.entries(oldActor.project.assets))assert.deepEqual(strip(project.assets[id]),strip(a),'Scene does not use expected prior actor '+id)
  const candidates=Object.values(project.assets).filter(a=>a.sceneStage?.player?.[s.mode]&&a.sceneStage.player.assetId===mergeProof.group.down)
  assert.equal(candidates.length,1);const sceneId=candidates[0].id
  if(s.sceneId)assert.equal(sceneId,s.sceneId)
  for(const id of dirs)project.assets[id]={...structuredClone(merged.project.assets[id]),projectId:project.id}
  let copied=0
  for(const [hash,blob]of Object.entries(merged.blobs)){
   if(archive.blobs[hash]!==undefined)assert.equal(archive.blobs[hash],blob,'Content-address collision')
   else{assert.equal(sha(Buffer.from(blob,'base64')),hash,'Corrupt new actor blob');archive.blobs[hash]=blob;copied++}
  }
  for(const [id,a]of Object.entries(source.project.assets))if(!dirs.has(id))assert.deepEqual(a,project.assets[id])
  assert.deepEqual(source.project.assets[sceneId],project.assets[sceneId])
  const rawBytes=Object.values(archive.blobs).reduce((n,b)=>n+Buffer.from(b,'base64').length,0),bytes=Buffer.from(JSON.stringify(archive))
  const base={scope:s.scope,originalPortableSha:s.hash,sceneId,replacementOfSameDirectionalAssets:true,originalNonDirectionalSceneAssetsExact:true,sourceSceneMetadataExact:true,copiedBlobs:copied,rawBytes,portableBytes:bytes.length,portableBudget:18000000,rawBudget:12000000}
  if(bytes.length>18000000||rawBytes>12000000){report.push({...base,blocked:'Existing project archive budget exceeded; cap not changed'});continue}
  const newId=call('project.import_file',{data:bytes.toString('base64')}).id
  const inspected=call('asset.inspect',{projectId:newId,assetId:sceneId}).asset
  assert.deepEqual(inspected.sceneStage,source.project.assets[sceneId].sceneStage)
  for(const id of dirs){
   const a=call('asset.inspect',{projectId:newId,assetId:id}).asset
   assert.deepEqual(a.clips,merged.project.assets[id].clips)
  }
  const checked=[]
  for(const target of ['godot','phaser']){
   const result=call('scene.stage.export',{projectId:newId,assetId:sceneId,target}),zip=Buffer.from(result.data,'base64'),hash=sha(zip)
   assert.equal(hash,s.expected[target],s.scope+' '+target+' frozen ZIP changed')
   const entries=unzipSync(zip),m=JSON.parse(Buffer.from(entries[target==='godot'?'scene.json':'assets/scene.json']))
   assert.ok(m.player[s.mode]);assert.ok(!m.player[s.mode==='field'?'carry':'field'])
   assert.ok(Object.values(m.player.views).every(v=>!['plant','harvest','fish','fish-cast','fish-wait','fish-reel','chop'].some(tag=>v[tag])),'Unsupported new gameplay clip exposed')
   checked.push({target,exactFrozenZip:true,sha256:hash,bytes:zip.length})
  }
  const exported=Buffer.from(call('project.export_file',{projectId:newId}).data,'base64')
  const reopened=call('project.import_file',{data:exported.toString('base64')}).id
  assert.deepEqual(call('asset.inspect',{projectId:reopened,assetId:sceneId}).asset.sceneStage,source.project.assets[sceneId].sceneStage)
  assert.equal(sha(read(s.file)),s.hash,'Frozen scene source was changed')
  report.push({...base,exactFrozenExports:checked,portableReopenExact:true,reexportedPortableBytes:exported.length,sourceUnchanged:true})
 }
 assert.equal(sha(read(actorFile)),mergeProof.projectHash)
 assert.equal(sha(read(oldActorFile)),oldProof.projectHash)
 const summary={actorSha:mergeProof.projectHash,previousActorSha:oldProof.projectHash,scenes:report,allExact:report.every(r=>r.portableReopenExact===true)}
 fs.writeFileSync(join(out,'existing-scenes-proof.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2))
}finally{e.store.db.close()}
