// Exercise the integrated optional reviewer on the current native actor, not a generated fixture.
// Every clip follows its authored order; uncertainty is explicitly counted, not scored as failure.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {clipOrder} from '../../core/clips.js'
const source='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const bytes=readFileSync(source),hash=b=>createHash('sha256').update(b).digest('hex')
const group=JSON.parse(readFileSync('sample/character-native-action-pro/run/run-art-proof.json')).group
const out=process.argv[2]??'output/animation-anatomy-pro/human'
mkdirSync(out,{recursive:true})
assert.ok(process.env.SPRITEFORGE_TEST_PYTHON,'Set SPRITEFORGE_TEST_PYTHON')
process.env.SPRITEFORGE_PYTHON_ANALYSIS='1'
process.env.SPRITEFORGE_PYTHON_EXECUTABLE=process.env.SPRITEFORGE_TEST_PYTHON
const {Engine}=await import('../../core/index.js');const e=new Engine(':memory:')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:bytes.toString('base64')}).id, before=e.store.load(pid)
 const snapshots=()=>['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('select count(*) n from '+t).get().n)
 const counts=snapshots(), clips=[]
 for(const [direction,id] of Object.entries(group)){
  const a=before.p.assets[id], view=[]
  for(const c of a.clips){
   const order=clipOrder(a,c.tag), frames=[]
   for(let start=0;start<order.length;start+=8){
    const chosen=order.slice(start,start+8)
    const r=call('python_analysis.review',{projectId:pid,assetId:id,options:{mode:'anatomy',clip:{tag:c.tag,start,count:chosen.length}}})
    assert.deepEqual(r.analysis.sources.map(x=>x.index),chosen)
    assert.deepEqual(r.analysis.sources.map(x=>x.rgbaSha256),chosen.map(i=>hash(e.store.render(a,i).data)))
    assert.equal(r.analysis.report.scope,'skeletal-pixel')
    assert.deepEqual(r.analysis.report.frames.map(x=>x.durationMs),chosen.map(i=>a.frames[i].duration))
    for(const f of r.analysis.report.frames){
     assert.equal(f.bones.length,a.skeleton.bones.length)
     for(const p of f.parts) for(const l of p.layers) assert.equal(l.rgbaSha256,hash(e.store.render(a,f.index,l.layerId).data))
    }
    frames.push(...r.analysis.report.frames)
   }
   const summary={
    direction,tag:c.tag,frames:frames.length,boneMeasurements:frames.reduce((n,f)=>n+f.bones.length,0),
    partMeasurements:frames.reduce((n,f)=>n+f.parts.length,0),
    candidates:frames.reduce((n,f)=>n+f.candidateCount,0),
    partStates:Object.fromEntries([...new Set(frames.flatMap(f=>f.parts.map(p=>p.state)))].map(s=>[s,frames.reduce((n,f)=>n+f.parts.filter(p=>p.state===s).length,0)])),
    lengthCandidates:frames.reduce((n,f)=>n+f.bones.filter(b=>b.candidate).length,0),
    connectionCandidates:frames.reduce((n,f)=>n+f.connections.filter(c=>c.candidate).length,0),
    partCandidates:frames.flatMap(f=>f.parts.flatMap(p=>p.issues)).reduce((m,x)=>(m[x]=(m[x]??0)+1,m),{}),
    targetCandidates:frames.reduce((n,f)=>n+f.contacts.filter(c=>c.candidate).length,0),
    authoredTargets:frames.reduce((n,f)=>n+f.contacts.length,0),
   }
   clips.push(summary);view.push({tag:c.tag,frames})
  }
  writeFileSync(join(out,direction+'.json'),JSON.stringify(view,null,2)+'\n')
  console.log(direction,view.length,view.reduce((n,c)=>n+c.frames.length,0))
 }
 assert.deepEqual(e.store.load(pid),before);assert.deepEqual(snapshots(),counts);assert.deepEqual(readFileSync(source),bytes)
 const totals={clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames,0),boneMeasurements:clips.reduce((n,c)=>n+c.boneMeasurements,0),partMeasurements:clips.reduce((n,c)=>n+c.partMeasurements,0),candidates:clips.reduce((n,c)=>n+c.candidates,0),authoredTargets:clips.reduce((n,c)=>n+c.authoredTargets,0)}
 const report={sourceSha256:hash(bytes),totals,readOnly:true,sourceHashesExact:true,scope:'authored skeletal and native layer evidence; candidates are not confirmed art defects',clips}
 writeFileSync(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(totals))
}finally{e.store.db.close()}
