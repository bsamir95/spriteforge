// Re-export the identical portable through current core; old archive file
// timestamps may differ, but every uncompressed byte must remain exact.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
const [oldArg,outArg]=process.argv.slice(2);assert.ok(oldArg&&outArg,'usage: node repack-exact.mjs ORIGINAL_MERGE_DIR NEW_DIR')
const old=resolve(oldArg),out=resolve(outArg);assert.notEqual(old,out)
const actorName='interaction-actions.spriteforge',actor=fs.readFileSync(join(old,actorName)),proofBytes=fs.readFileSync(join(old,'proof.json')),proof=JSON.parse(proofBytes),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(actor),proof.projectHash);fs.mkdirSync(out,{recursive:true})
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
try{
 const projectId=call('project.import_file',{data:actor.toString('base64')}).id,version=call('workspace.inspect',{projectId}).version
 const args={projectId,ids:Object.values(proof.group)},rows=[
  {name:'godot.zip',tool:'export.engine',args:{...args,engine:'godot'}},
  {name:'phaser.zip',tool:'export.engine',args:{...args,engine:'phaser'}},
  {name:'locomotion-directional.zip',tool:'character.export_direction_set',args:{projectId,assetId:proof.group.down,tags:['idle','walk','run'],columns:8}},
 ]
 const report=[]
 for(const r of rows){
  const before=fs.readFileSync(join(old,r.name)),base=unzipSync(before),a=Buffer.from(call(r.tool,r.args).data,'base64'),b=Buffer.from(call(r.tool,r.args).data,'base64'),entries=unzipSync(a)
  assert.deepEqual(Object.keys(entries),Object.keys(base),r.name+' entry list changed')
  const checks=Object.entries(entries).map(([name,bytes])=>{assert.deepEqual(bytes,base[name],r.name+' '+name+' content changed');return {name,bytes:bytes.length,sha256:sha(bytes)}})
  assert.deepEqual(a,b,r.name+' not repeatable')
  fs.writeFileSync(join(out,r.name),a)
  report.push({name:r.name,oldZipHash:sha(before),newZipHash:sha(a),entriesExact:true,repeatZipByteExact:true,entries:checks})
 }
 assert.equal(call('workspace.inspect',{projectId}).version,version)
 assert.deepEqual(fs.readFileSync(join(old,actorName)),actor);assert.deepEqual(fs.readFileSync(join(old,'proof.json')),proofBytes)
 fs.writeFileSync(join(out,actorName),actor);fs.writeFileSync(join(out,'proof.json'),proofBytes)
 fs.writeFileSync(join(out,'repack-proof.json'),JSON.stringify({actorSha:sha(actor),sourceUnchanged:true,readOnly:true,allEntriesExact:true,allRepeatExportsByteExact:true,packages:report},null,2)+'\n')
 console.log(JSON.stringify(report.map(({entries,...r})=>({...r,entryCount:entries.length})),null,2))
}finally{e.store.db.close()}
