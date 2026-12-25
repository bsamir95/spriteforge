// Independent benchmark QA harness: no drawing, no new tool registry.
// Reuses existing native SDK Engine, portable import, Style DNA and optional Python.
// Run: SPRITEFORGE_PYTHON_ANALYSIS=1 SPRITEFORGE_PYTHON_EXECUTABLE=... node scripts/blank-asset-benchmark/qa-archive.js archive [output.json]
import {Engine} from '../../core/index.js'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [file,out]=process.argv.slice(2);assert.ok(file,'Supply an editable archive')
const src=readFileSync(file),sha=b=>createHash('sha256').update(b).digest('hex')
const profile=JSON.parse(readFileSync(new URL('./profile.json',import.meta.url),'utf8'))
const e=new Engine(':memory:')
const raw=(name,args)=>e.call(name,args)
const checked=(name,args)=>{const r=raw(name,args);assert.ok(r.ok,JSON.stringify(r.error));return r}
try{
 let pid,ids
 if(file.endsWith('.spriteforge')){
  pid=checked('project.import_file',{data:src.toString('base64')}).result.id
  ids=checked('workspace.inspect',{projectId:pid}).result.assets.map(a=>a.id)
 }else{
  pid=checked('project.create',{name:'Independent benchmark QA'}).result.id
  checked('style.update',{projectId:pid,patch:profile})
  const p=checked('editable_asset.preview',{projectId:pid,data:src.toString('base64')})
  ids=[checked('editable_asset.restore',{projectId:pid,data:src.toString('base64'),fingerprint:p.result.fingerprint,expectedVersion:p.version}).result.assetId]
 }
 const call=(name,args={})=>checked(name,{projectId:pid,...args}),before=call('workspace.inspect')
 const health=call('python_analysis.health').result
 assert.ok(health.available,'Python QA unavailable')
 const assets=[]
 for(const assetId of ids){
  const a=call('asset.inspect',{assetId}).result.asset,frames=a.frames.length,qa=[]
  const max=Math.min(8,Math.floor(1048576/(a.width*a.height)))
  if(a.width<=512&&a.height<=512&&max>=1){
   for(let i=0;i<frames;i+=max){
    const indices=Array.from({length:Math.min(max,frames-i)},(_,j)=>i+j)
    const an=call('python_analysis.inspect',{assetId,frames:indices}).result.analysis
    // Native render SHA and source match independently validated by production bridge.
    qa.push({indices,analysis:an})
   }
  }
  let style=[]
  if(a.width<=2048&&a.height<=2048&&a.width*a.height<=4194304){
   const per=Math.min(100,Math.max(1,Math.floor(16777216/(a.width*a.height))))
   for(let i=0;i<frames;i+=per){
    const indices=Array.from({length:Math.min(per,frames-i)},(_,j)=>i+j)
    style.push(call('quality.review_style_pack',{items:[{assetId,role:a.category??'benchmark',frames:indices,expectedGridStep:1}],detail:'rows',expectedVersion:before.version}).result)
   }
  }
  const reports=style.flatMap(r=>r.entries)
  for(const p of qa.flatMap(q=>q.analysis.frames)){
   const m=reports.find(r=>r.frame===p.index)
   if(m)assert.equal(p.rgbaSha256,m.rgbaSha256,'Python hash differs from native core')
  }
  assets.push({assetId,name:a.name,category:a.category,width:a.width,height:a.height,frames,
    pythonCoverage:qa.reduce((n,v)=>n+v.indices.length,0),pythonSkipped:qa.length?null:'Image exceeds native Python bound',
    allNativeHashes:reports.map(r=>r.rgbaSha256),python:qa,style})
 }
 const after=call('workspace.inspect');assert.equal(after.version,before.version);assert.deepEqual(after.result,before.result)
 const report={file,sourceSha256:sha(src),sourceUnchanged:true,projectRevision:before.version,python:health,assetCount:assets.length,assets}
 const result=JSON.stringify(report,null,2)+'\n'
 if(out)writeFileSync(out,result)
 console.log(JSON.stringify({file,assetCount:assets.length,pythonFrames:assets.reduce((n,a)=>n+a.pythonCoverage,0),nativeFrames:assets.reduce((n,a)=>n+a.allNativeHashes.length,0),unchanged:true}))
}finally{e.store.db.close()}
