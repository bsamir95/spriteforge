// Deterministically combine separately produced category evidence, retaining
// the previous validated ledger's immutable split locks on later iterations.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
export function mergeManifests(manifests,previousLedger){
 const groupLocks={},candidates=[],ids=new Set()
 for(const m of manifests){
  assert.equal(m.schemaVersion,1);assert.ok(m.groupLocks&&Array.isArray(m.candidates))
  for(const [key,value] of Object.entries(m.groupLocks)){assert.ok(!Object.hasOwn(groupLocks,key)||groupLocks[key]===value,'Conflicting family split: '+key);groupLocks[key]=value}
  for(const c of m.candidates){assert.ok(!ids.has(c.id),'Duplicate candidate ID: '+c.id);ids.add(c.id);candidates.push(c)}
 }
 if(previousLedger){
  const ledger=JSON.parse(readFileSync(previousLedger.path))
  assert.equal(createHash('sha256').update(readFileSync(previousLedger.path)).digest('hex'),previousLedger.sha256)
  for(const [key,value] of Object.entries(ledger.groupLocks)){assert.ok(!Object.hasOwn(groupLocks,key)||groupLocks[key]===value,'Previous split lock changed: '+key);groupLocks[key]=value}
 }
 return {schemaVersion:1,groupLocks:Object.fromEntries(Object.entries(groupLocks).sort()),candidates:candidates.sort((a,b)=>a.id.localeCompare(b.id)),...(previousLedger?{previousLedger}:{})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [out,...rest]=process.argv.slice(2)
 assert.ok(out&&rest.length>0,'Usage: node merge-manifests.js new.json manifest1.json ... [--previous path]')
 const idx=rest.indexOf('--previous')
 const inputs=idx===-1?rest:rest.slice(0,idx)
 let previous
 if(idx!==-1){assert.equal(rest.length,idx+2);const path=rest[idx+1];previous={path,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')}}
 const result=mergeManifests(inputs.map(x=>JSON.parse(readFileSync(x))),previous)
 writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
 console.log(result.candidates.length,'category candidates merged')
}
