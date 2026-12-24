// Real negative fixture tests; never write source project or source proofs.
// Usage: node .../check-append-native-action.mjs POSITIVE_OUTPUT_FOLDER
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {Engine} from '../../../core/index.js'
const here=new URL('../',import.meta.url),script=fileURLToPath(new URL('./append-native-action.mjs',import.meta.url))
const source=fileURLToPath(new URL('pickup/carry/carry.spriteforge',here))
const proofPath=fileURLToPath(new URL('pickup/carry/proof.json',here))
const outputDir=resolve(process.argv[2]??'');assert.ok(process.argv[2],'Supply successful integration output path')
const raw=fs.readFileSync(source),proof=JSON.parse(fs.readFileSync(proofPath)),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(raw),proof.projectHash)
const temp=fs.mkdtempSync(join(os.tmpdir(),'sf-append-reject-')),checks=[]
function variant(name,mutate,staleProof=false){
 const doc=JSON.parse(raw),asset=doc.project.assets[proof.assetId]
 mutate(doc,asset)
 const bytes=Buffer.from(JSON.stringify(doc)),oldProof=structuredClone(proof)
 if(!staleProof)oldProof.projectHash=sha(bytes)
 const port=join(temp,name+'.spriteforge'),p=join(temp,name+'.json')
 fs.writeFileSync(port,bytes);fs.writeFileSync(p,JSON.stringify(oldProof))
 return ['--donor',port,p]
}
function reject(name,argv,expected){
 const out=join(temp,name+'-out')
 const result=spawnSync(process.execPath,[script,out,...argv],{encoding:'utf8',timeout:150000,maxBuffer:2**20})
 assert.ok(!result.error,name+': '+result.error)
 assert.notEqual(result.status,0,name+' unexpectedly accepted')
 assert.match(result.stderr,expected,name+' wrong rejection')
 assert.ok(!fs.existsSync(out)||fs.readdirSync(out).length===0,name+' left partial files')
 checks.push({name,rejected:true,noOutput:true})
}
try{
 reject('tampered-proof',variant('tampered-proof',(_,a)=>a.name+=' changed',true),/Portable differs from its reviewed proof/)
 reject('mixed-direction',variant('mixed-direction',(_,a)=>a.clips.at(-1).direction='right'),/Mixed-facing donor/)
 reject('wrong-facing',variant('wrong-facing',(_,a)=>a.clips.forEach(c=>c.direction='right')),/Rig geometry differs/)
 reject('duplicate-direction',['--donor',source,proofPath,'--donor',source,proofPath],/Require one complete donor per known direction/)
 reject('rig-conflict',variant('rig-conflict',(_,a)=>{a.skeleton.bones.find(b=>b.id==='near-forearm').offset[0]+=.25}),/Rig geometry differs/)
 reject('frame-conflict',variant('frame-conflict',(_,a)=>{a.frames[0].duration++}),/Expected values to be strictly equal/)
 const e=new Engine(':memory:')
 try{
  const port=fs.readFileSync(join(outputDir,'directional-actions.spriteforge')),integration=JSON.parse(fs.readFileSync(join(outputDir,'proof.json')))
  assert.equal(sha(port),integration.projectHash)
  const importResult=e.call('project.import_file',{data:port.toString('base64')})
  assert.ok(importResult.ok,importResult.error?.message)
  const projectId=importResult.result.id
  for(const [tag,missing] of Object.entries(integration.missing)){
   if(!missing.length||integration.available[tag].length===0)continue
   const r=e.call('character.export_direction_set',{projectId,assetId:integration.group.down,tags:[tag]})
   assert.equal(r.ok,false);assert.match(r.error.message,/Missing/)
   checks.push({name:'partial-export-'+tag,rejected:true,missing})
  }
  const r=e.call('character.export_direction_set',{projectId,assetId:integration.group.down,tags:['idle','walk','run']})
  assert.ok(r.ok);assert.equal(r.result.metadata.frames.length,168)
  checks.push({name:'existing-locomotion',passed:true,frames:168})
 }finally{e.store.db.close()}
 assert.equal(sha(fs.readFileSync(source)),proof.projectHash)
 console.log(JSON.stringify({checks,sourceExact:true},null,2))
}finally{fs.rmSync(temp,{recursive:true,force:true})}
