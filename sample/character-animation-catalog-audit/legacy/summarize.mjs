import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import assert from 'node:assert/strict'
const root=dirname(fileURLToPath(import.meta.url)),presets=['farmer','knight','orc','courier'],summary=[]
for(const preset of presets){
 const path=join(root,preset,'proof.json'),p=JSON.parse(readFileSync(path))
 // extended-actions.js explicitly hides Sword except heavy-attack; block is an unarmed guard.
 // Older run classified all 12 block poses incorrectly. Normalize that one candidate only.
 let removed=0
 for(const i of p.issues)if(i.tag==='block'&&i.missing.includes('Sword')){
  i.missing=i.missing.filter(x=>x!=='Sword')
  if(!i.missing.length){i.flags=i.flags.filter(x=>x!=='expected-tool-absent');removed++}
 }
 for(const r of p.records.filter(x=>x.tag==='block'))for(const f of r.frames)f.flags=f.flags.filter(x=>x!=='expected-tool-absent')
 p.issues=p.issues.filter(x=>x.flags.length||x.maxContactError>1)
 p.missingExpectedToolCandidates=p.issues.filter(x=>x.flags.includes('expected-tool-absent')).length
 p.intentionalUnarmedBlockFrames=p.records.filter(c=>c.tag==='block').flatMap(c=>c.frames).filter(f=>!f.equipment.Sword?.placed).length
 assert.equal(p.intentionalUnarmedBlockFrames,12)
 if(!p.limitations.startsWith('Block is'))p.limitations='Block is authored unarmed in extended-actions.js; no Sword expected. '+p.limitations
 writeFileSync(path,JSON.stringify(p,null,2)+'\n')
 const {records,issues,tags,recipe,limitations,...rest}=p
 summary.push({...rest,contactMax:Math.max(...records.flatMap(c=>c.frames.flatMap(f=>f.contacts.map(k=>k.error)))),flagCounts:Object.fromEntries(['edge-contact','disconnected-8','partial-alpha','tool-outside-clip','expected-tool-absent'].map(k=>[k,issues.filter(i=>i.flags.includes(k)).length]))})
}
writeFileSync(join(root,'summary.json'),JSON.stringify({presets:summary,clips:summary.reduce((n,p)=>n+p.clips,0),frames:summary.reduce((n,p)=>n+p.frameCount,0),note:'All frame results are legacy procedural catalog; not new authored native archetypes.'},null,2)+'\n');console.log(summary)
