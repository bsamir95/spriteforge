// Combine the two individually verified editable fixture scene roots while
// retaining their actual IDs. Disposable Store fixture assembly, no source
// mutation, no production cap bypass. The final archive is produced by the
// actual multi-root project.export_file API, then reopened.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {expectedGraph,expectedBlobKeys,sorted,strip} from '../scene-editable-closure-pro/fixture-dependency-oracle.mjs'
const out=resolve(process.argv[2]),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
try{
 const fixtures=['plant','harvest'].map(name=>{
  const dir=join(out,name),raw=fs.readFileSync(join(dir,'scene-cultivation.spriteforge')),proof=JSON.parse(fs.readFileSync(join(dir,'fixture-proof.json')))
  assert.equal(sha(raw),proof.portableSha);const id=call('project.import_file',{data:raw.toString('base64')}).id
  const project=e.store.load(id).p;assert.equal(Object.keys(project.assets).length,72)
  return {name,dir,raw,proof,id,project}
 })
 // Verify same exact shared assets and style. Only one root-specific scene
 // differs; its content-addressed preview blob was inserted by valid import.
 const [plant,harvest]=fixtures,{p,row}=e.store.load(plant.id),rootIds=fixtures.map(f=>f.proof.sceneId)
 for(const [id,a] of Object.entries(harvest.project.assets)){
  if(id===harvest.proof.sceneId)continue
  assert.deepEqual(strip(p.assets[id]),strip(a))
 }
 assert.deepEqual(p.style,harvest.project.style);assert.ok(!p.assets[harvest.proof.sceneId])
 p.assets[harvest.proof.sceneId]={...structuredClone(harvest.project.assets[harvest.proof.sceneId]),projectId:plant.id}
 e.store.save(p,row,'QA combine the two validated native cultivation scene roots')
 const live=e.store.load(plant.id).p,expected=new Set(rootIds.flatMap(id=>[...expectedGraph(live,id)]));assert.equal(expected.size,73);assert.equal(Object.keys(live.assets).length,73)
 const selection=call('project.export_file',{projectId:plant.id,assetIds:rootIds}),portable=bytes(selection),archive=JSON.parse(portable)
 assert.deepEqual(sorted(Object.keys(archive.project.assets)),sorted(expected));assert.deepEqual(sorted(Object.keys(archive.blobs)),sorted(expectedBlobKeys(live,expected)))
 assert.equal(selection.selection.portableBytes,portable.length);assert.ok(portable.length<18000000&&selection.selection.rawBytes<12000000)
 assert.deepEqual(bytes(call('project.export_file',{projectId:plant.id,assetIds:rootIds})),portable)
 const re=call('project.import_file',{data:portable.toString('base64')}).id,reopened=e.store.load(re).p
 for(const id of expected)assert.deepEqual(strip(reopened.assets[id]),strip(live.assets[id]))
 const exports={}
 for(const f of fixtures){
  const {sceneId}=f.proof,parity={}
  for(const target of ['godot','phaser']){
   const current=bytes(call('scene.stage.export',{projectId:re,assetId:sceneId,target}))
   const direct=bytes(call('scene.stage.export',{projectId:f.name==='plant'?plant.id:harvest.id,assetId:sceneId,target}))
   assert.deepEqual(current,direct)
   const file=join(f.dir,target+'.zip'),prior=fs.readFileSync(file),prevHash=sha(prior)
   assert.equal(prevHash,f.proof.newExports[target])
   // Engine-only fix may alter only the runtime script, never art or metadata.
   const a=unzipSync(prior),b=unzipSync(current);assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort())
   const changed=Object.keys(a).filter(k=>!Buffer.from(a[k]).equals(Buffer.from(b[k])))
   assert.ok(changed.every(k=>target==='godot'?k==='scene-main.gd':k==='game.js'),'Unexpected exported change '+target+' '+changed)
   fs.writeFileSync(file,current);f.proof.newExports[target]=sha(current);parity[target]={sha256:sha(current),previousSha:prevHash,changedEntries:changed,directVsCombinedExact:true}
  }
  fs.writeFileSync(join(f.dir,'fixture-proof.json'),JSON.stringify(f.proof,null,2)+'\n')
  exports[f.name]={sceneId,parity};assert.deepEqual(fs.readFileSync(join(f.dir,'scene-cultivation.spriteforge')),f.raw)
 }
 const original=new URL('../scene-native-three-field-pro/evidence/scene-three-field.spriteforge',import.meta.url),oldRaw=fs.readFileSync(original)
 assert.equal(sha(oldRaw),plant.proof.sourceSha)
 const oldId=call('project.import_file',{data:oldRaw.toString('base64')}).id
 for(const target of ['godot','phaser'])assert.equal(sha(bytes(call('scene.stage.export',{projectId:oldId,assetId:plant.proof.oldSceneId,target}))),plant.proof.oldExports[target])
 fs.writeFileSync(join(out,'scene-cultivation-combined.spriteforge'),portable)
 fs.writeFileSync(join(out,'combined-proof.json'),JSON.stringify({sourceUnchanged:true,individualSourcesUnchanged:true,fixtureOnlyAssembly:true,actualRootSelection:true,roots:rootIds,selected:selection.selection,portableSha:sha(portable),repeatedExportExact:true,selectedReopenExact:true,oldExportsExact:true,exports},null,2)+'\n')
 console.log('PASS combined',portable.length,selection.selection.rawBytes,exports)
}finally{e.store.db.close()}
