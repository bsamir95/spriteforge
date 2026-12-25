import {studio} from '../../sdk.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url))),dir=join(root,'sample/blank-asset-benchmark/environment')
const batch=JSON.parse(readFileSync(join(dir,'report.json')))
const app=studio({database:':memory:'})
try{
 const health=(await app.call('python_analysis.health')).result;assert.equal(health.available,true)
 const imported=await app.call('project.import_file',{data:readFileSync(join(dir,'environment-motion.spriteforge')).toString('base64')})
 const projectId=imported.result.id
 const version=(await app.call('workspace.inspect',{projectId})).version
 const rows=[]
 for(const r of batch.reports){
  const frames=Array.from({length:r.frameCount},(_,i)=>i)
  const q=await app.call('python_analysis.review',{projectId,assetId:r.assetId,frames,options:{mode:'motion',loop:true,binaryAlpha:true,maxArtifactPixels:2}})
  assert.equal(q.version,version)
  const a=q.result.analysis
  assert.deepEqual(a.sources.map(f=>f.rgbaSha256),r.frameHashes)
  assert.ok(a.report.frames.every(f=>f.partialAlpha===0))
  assert.equal(a.report.loop,true)
  rows.push({id:r.id,sourceHashExact:true,sourceFrames:frames.length,partialAlphaPixels:a.report.frames.map(f=>f.partialAlpha),boundary:a.report.boundary,temporal:a.report.temporal,scope:'review candidates only; intended native poses may legitimately differ',elapsedMs:null})
 }
 assert.equal((await app.call('workspace.inspect',{projectId})).version,version)
 writeFileSync(join(dir,'python-motion-qa.json'),JSON.stringify({health,projectVersionUnchanged:true,rows},null,2)+'\n')
 for(const r of rows)console.log(r.id,r.boundary.outlierCandidate,r.temporal.candidateCount,r.boundary.changedFraction)
}finally{app.close()}
