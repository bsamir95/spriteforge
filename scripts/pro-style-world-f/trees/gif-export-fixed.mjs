// Re-export exact authored tree frames with the current repository GIF encoder.
// Optionally pass a separate verified core checkout while preparing integration.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]??'output/style-world-trees-f'),repo=resolve(process.argv[3]??'.')
const {Engine}=await import(pathToFileURL(join(repo,'core/index.js')).href)
const p=JSON.parse(readFileSync(join(out,'proof.json'))),e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const go=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const projectId=go('project.import_file',{data:readFileSync(join(out,'trees.spriteforge')).toString('base64')}).id
 for(const a of p.assets){
   if(!a.clip)continue
   const native=e.store.load(projectId).p.assets[a.id]
   for(let i=0;i<a.frameHashes.length;i++)assert.equal(sha(e.store.render(native,i).data),a.frameHashes[i])
   for(const scale of [1,3]){
      const bytes=Buffer.from(go('export.asset',{projectId,assetId:a.id,format:'gif',tag:a.clip,scale}).data,'base64')
      writeFileSync(join(out,a.key+'-'+a.state+(scale===1?'':'-3x')+'.gif'),bytes)
   }
 }
}finally{e.store.db.close()}
