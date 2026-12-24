// Exercise safe refusal and partial export. No source writes, no output on failure.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Engine} from '../../../core/index.js'
const here=new URL('./',import.meta.url),source=fileURLToPath(new URL('../water-front/water.spriteforge',here)),proofPath=fileURLToPath(new URL('../water-front/proof.json',here)),script=fileURLToPath(new URL('./merge-field-actions.mjs',here))
const raw=fs.readFileSync(source),proof=JSON.parse(fs.readFileSync(proofPath)),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(raw),proof.projectHash)
const temp=fs.mkdtempSync(join(os.tmpdir(),'sf-field-merge-reject-')),checks=[]
function variant(name,mutate,stale=false){
 const doc=JSON.parse(raw),p=structuredClone(proof)
 mutate(doc,doc.project.assets[p.assetId]);const bytes=Buffer.from(JSON.stringify(doc));if(!stale)p.projectHash=sha(bytes)
 const port=join(temp,name+'.spriteforge'),meta=join(temp,name+'.json')
 fs.writeFileSync(port,bytes);fs.writeFileSync(meta,JSON.stringify(p))
 return ['--donor',port,meta]
}
function reject(name,args,expected){
 const out=join(temp,name+'-out')
 const result=spawnSync(process.execPath,[script,out,...args],{encoding:'utf8',timeout:120000,maxBuffer:2**20})
 assert.ok(!result.error,name+': '+result.error);assert.notEqual(result.status,0,name+' unexpectedly accepted')
 assert.match(result.stderr,expected,name+' wrong error')
 assert.ok(!fs.existsSync(out)||fs.readdirSync(out).length===0,name+' left partial output')
 checks.push({name,rejected:true,noOutput:true})
}
try{
 reject('stale-proof',variant('stale',(_,a)=>a.name+=' tampered',true),/Portable differs from its reviewed proof/)
 reject('same-joint-different-bend',variant('bend',(_,a)=>a.skeleton.chains[0].bend*=-1),/IK chain geometry\/bend\/order differs/)
 reject('duplicate-field-donor',['--donor',source,proofPath,'--donor',source,proofPath],/Duplicate action donor/)
 const out=resolve(process.argv[2]??'');assert.ok(process.argv[2],'Supply positive output folder')
 const e=new Engine(':memory:')
 try{
  const p=JSON.parse(fs.readFileSync(join(out,'proof.json'))),bytes=fs.readFileSync(join(out,'field-actions.spriteforge'))
  assert.equal(sha(bytes),p.projectHash)
  const r=e.call('project.import_file',{data:bytes.toString('base64')});assert.ok(r.ok,r.error?.message)
  const projectId=r.result.id
  for(const tag of ['dig','water']){
   const result=e.call('character.export_direction_set',{projectId,assetId:p.group.down,tags:[tag]})
   assert.equal(result.ok,false);assert.match(result.error.message,/Missing/)
   assert.deepEqual(p.available[tag],['down','right'])
   assert.equal(p.missing[tag].length,6)
   checks.push({name:'partial-'+tag,rejected:true,available:p.available[tag],missing:p.missing[tag]})
  }
  const loco=e.call('character.export_direction_set',{projectId,assetId:p.group.down,tags:['idle','walk','run']})
  assert.ok(loco.ok);assert.equal(loco.result.metadata.frames.length,168);checks.push({name:'locomotion-unchanged',passed:true,frames:168})
 }finally{e.store.db.close()}
 assert.equal(sha(fs.readFileSync(source)),proof.projectHash)
 const result={checks,sourceExact:true};console.log(JSON.stringify(result,null,2))
}finally{fs.rmSync(temp,{recursive:true,force:true})}
