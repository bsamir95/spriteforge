import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
// Pass real .spriteforge archives as arguments. The script imports temporary copies only.
const paths=process.argv.slice(2)
assert.ok(paths.length,'Provide at least one .spriteforge archive')
const d=mkdtempSync(join(tmpdir(),'sf-scoped-real-')),database=join(d,'proof.sqlite'),e=new Engine(database),sdk=studio({database}),tool='quality.review_style_pack'
const size=v=>Buffer.byteLength(JSON.stringify(v)),hash=v=>createHash('sha256').update(v).digest('hex')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
const proof=[]
try{
for(const path of paths){
 const bytes=readFileSync(path),projectId=call('project.import_file',{data:bytes.toString('base64')}).result.id
 const before=e.store.load(projectId),all=Object.values(before.p.assets)
 const scope={pageFrames:100,requireBinaryAlpha:true}
 let cursor=null,got=[],summaries=[],rowsBytes=0,summaryBytes=0,summaryMs=0,rowsMs=0,legacyRowsMs=0,legacyArgsBytes=0,newArgsBytes=0,pages=0,detailSummaryBytes=0,legacySummaryBytes=0,legacySummaryMs=0
 do{
  const args={projectId,expectedVersion:before.row.version,scope:{...scope,...(cursor?{cursor}:{})}}
  let t=performance.now();const summary=call(tool,args).result;summaryMs+=performance.now()-t;summaryBytes+=size(summary);newArgsBytes+=size(args);pages++
  t=performance.now();const rows=call(tool,{...args,detail:'rows'}).result;rowsMs+=performance.now()-t;rowsBytes+=size(rows)
  const detailed=call(tool,{...args,scope:{...args.scope,includeAssetSummary:true}}).result;detailSummaryBytes+=size(detailed);assert.deepEqual(detailed.summary,summary.summary)
  const entries=rows.entries,explicit={projectId,expectedVersion:before.row.version,detail:'rows',items:rows.coverage.map(v=>({assetId:v.assetId,role:entries.find(e=>e.assetId===v.assetId).role,frames:v.frames,requireBinaryAlpha:true}))}
  legacyArgsBytes+=size(explicit);t=performance.now();const legacy=call(tool,explicit).result;legacyRowsMs+=performance.now()-t
  const {detail,...exargs}=explicit;t=performance.now();const ls=call(tool,exargs).result;legacySummaryMs+=performance.now()-t;legacySummaryBytes+=size(ls);assert.deepEqual(ls.summary,summary.summary)
  assert.deepEqual(rows.entries,legacy.entries);assert.deepEqual(summary.summary,rows.summary);assert.deepEqual(summary.coverage,rows.coverage)
  if(!cursor){
   assert.deepEqual((await sdk.call(tool,args)).result,summary)
   const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env:{...process.env,SPRITEFORGE_DB:database},encoding:'utf8',maxBuffer:8000000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,summary)
  }
  got.push(...entries.map(x=>[x.assetId,x.frame]));summaries.push(...detailed.assetSummary);cursor=summary.page.nextCursor
 }while(cursor)
 const expected=all.sort((a,b)=>a.id.localeCompare(b.id,'en')).flatMap(a=>a.frames.map((_,i)=>[a.id,i]))
 assert.equal(new Set(got.map(JSON.stringify)).size,got.length);assert.equal(got.length,expected.length);assert.deepEqual(new Set(got.map(JSON.stringify)),new Set(expected.map(JSON.stringify)))
 assert.deepEqual(e.store.load(projectId),before);assert.equal(hash(readFileSync(path)),hash(bytes))
 const row={path:path.split('/').at(-1),assets:all.length,frames:got.length,pages,summaryBytes,detailSummaryBytes,legacySummaryBytes,legacySummaryMs:Math.round(legacySummaryMs),rowsBytes,newArgsBytes,legacyArgsBytes,summaryMs:Math.round(summaryMs),rowsMs:Math.round(rowsMs),legacyRowsMs:Math.round(legacyRowsMs),anchorWarnings:summaries.filter(x=>x.anchor.status!=='match').length,paletteOutsidePixels:summaries.reduce((n,x)=>n+x.paletteOutsidePixels,0),contractErrors:summaries.reduce((n,x)=>n+x.contractWarningFrames.length,0),mismatchFrames:summaries.reduce((n,x)=>n+x.mismatchFrames,0),sourceSha256:hash(bytes),sourceUnchanged:true,sdkCliParity:true}
 proof.push(row);console.log(JSON.stringify(row))
}
console.log(JSON.stringify({totalAssets:proof.reduce((n,r)=>n+r.assets,0),totalFrames:proof.reduce((n,r)=>n+r.frames,0)}))
}finally{sdk.close();e.store.db.close();rmSync(d,{recursive:true,force:true})}
