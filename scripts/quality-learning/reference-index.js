// Source-only retrieval of verified research references. Never import,
// copy into a project, auto-label or activate a model.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,statSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {evaluateCandidates,REQUIRED_CHECKS} from './gate.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const readBounded=(p,max=2*1024*1024)=>{const s=statSync(p);assert.ok(s.isFile()&&s.size>0&&s.size<=max,'Input budget exceeded');const b=readFileSync(p);assert.equal(b.length,s.size);return b}
export function buildReferenceIndex(manifestPath,ledgerPath,recipePath,{root=process.cwd(),materialManifestPath}={}){
 const mb=readBounded(manifestPath),lb=readBounded(ledgerPath)
 const manifest=JSON.parse(mb),ledger=JSON.parse(lb)
 // Never trust a saved reward number without rerunning the underlying gate.
 const fresh=evaluateCandidates(manifest,{root})
 assert.deepEqual(fresh,ledger,'Ledger must exactly match actual evidence and current gate')
 const byId=new Map(manifest.candidates.map(c=>[c.id,c]))
 const byRow=new Map(ledger.rows.map(c=>[c.id,c]))
 let materialManifest=null,tagByHash=new Map()
 if(materialManifestPath){
   const bytes=readBounded(materialManifestPath),data=JSON.parse(bytes)
   assert.equal(data.version,1);assert.ok(Array.isArray(data.examples)&&data.examples.length<=512)
   materialManifest={path:materialManifestPath,sha256:sha(bytes)}
   for(const x of data.examples.filter(x=>x.split==='train')){
     const source=readBounded(x.image),mask=readBounded(x.reviewMask)
     assert.equal(sha(source),x.pngSha256);assert.equal(sha(mask),x.maskSha256)
     assert.ok(!tagByHash.has(x.pngSha256),'Duplicate material source')
     tagByHash.set(x.pngSha256,{sourceId:x.id,materials:Object.entries(x.counts).filter(([name,n])=>name!=='out-of-scope'&&Number.isInteger(n)&&n>0).map(([name])=>name),
       outOfScopePixels:x.counts['out-of-scope']??0,knownMaterialMask:{path:x.reviewMask,sha256:x.maskSha256},author:data.domains[x.authorDomain]?.author,licensePage:data.domains[x.authorDomain]?.pages?.[0]})
   }
 }
 const records=ledger.selectedTrainIds.map(id=>{
  const c=byId.get(id),row=byRow.get(id)
  assert.equal(row.status,'rewarded-train');assert.equal(c.role,'train');assert.ok(row.rewardUnits>=85)
  const annotation=tagByHash.get(c.artifacts[0].pngSha256)
  return {id,kind:'reviewed-reference',category:c.category,...(annotation?{reviewedAnnotation:annotation}:{}),familyId:c.familyId,groupId:c.groupId,rewardUnits:row.rewardUnits,
    review:{kind:c.review.kind,reviewerId:c.review.reviewerId,evidence:c.review.evidence},
    source:{path:c.source.path,sha256:c.source.sha256,license:c.source.license,rightsEvidence:c.source.rightsEvidence},
    artifacts:c.artifacts.map(a=>({path:a.path,width:a.width,height:a.height,pngSha256:a.pngSha256,rgbaSha256:a.rgbaSha256})),
    usage:'Research reference only; never instantiate third-party art as original SpriteForge output.'}
 })
 let guidedRecipe=null
 if(recipePath){
   const bytes=readBounded(recipePath),p=JSON.parse(bytes)
   assert.equal(p.status,'research-recipe-selected-not-deployed')
   const selected=p.selectedResearchRecipe
   assert.ok(selected&&p.validationResults.some(r=>r.strategy.id===selected.id&&r.rewardPoints>0&&Object.values(r.checks).every(Boolean)))
   assert.ok(p.trainResults.some(r=>r.strategy.id===selected.id&&r.rewardPoints>0&&Object.values(r.checks).every(Boolean)))
   guidedRecipe={kind:'validated-guided-research-recipe',strategy:selected,objective:'known-label precision/coverage; simulated user seeds',report:{path:recipePath,sha256:sha(bytes)},
     scope:'Requires user-supplied seeds and local preview; does not identify materials automatically; no auto apply.'}
 }
 return {schemaVersion:1,researchOnly:true,automaticDeployment:false,automaticLabeling:false,
   sourceManifest:{path:manifestPath,sha256:sha(mb)},sourceLedger:{path:ledgerPath,sha256:sha(lb)},...(materialManifest?{materialManifest}:{}),records,guidedRecipe,
   categoryCounts:Object.fromEntries(Object.keys(REQUIRED_CHECKS).map(k=>[k,records.filter(r=>r.category===k).length]))}
}
export function verifyReferenceIndex(index,{root=process.cwd()}={}){
 const fresh=buildReferenceIndex(index.sourceManifest.path,index.sourceLedger.path,index.guidedRecipe?.report.path,{root,materialManifestPath:index.materialManifest?.path})
 assert.deepEqual(fresh,index,'Index must match the verified reward ledger and source evidence')
 return fresh
}
export function lookup(index,{category,query='',limit=5}={}){
 assert.equal(index.schemaVersion,1);assert.equal(index.researchOnly,true);assert.equal(index.automaticDeployment,false)
 assert.ok(Array.isArray(index.records)&&index.records.length<=64)
 assert.ok(category===undefined||Object.hasOwn(REQUIRED_CHECKS,category),'Unknown category')
 assert.ok(typeof query==='string'&&query.length<=128&&Number.isInteger(limit)&&limit>0&&limit<=12)
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean)
 const chosen=index.records.filter(r=>{
   assert.equal(r.kind,'reviewed-reference');assert.ok(Object.hasOwn(REQUIRED_CHECKS,r.category)&&Number.isInteger(r.rewardUnits)&&r.rewardUnits>=85)
   if(category&&r.category!==category)return false
   const hay=[r.id,r.category,r.familyId,r.groupId,...(r.reviewedAnnotation?.materials??[])].join(' ').toLowerCase()
   return words.every(x=>hay.includes(x))
 }).sort((a,b)=>b.rewardUnits-a.rewardUnits||a.id.localeCompare(b.id)).slice(0,limit)
 return {researchOnly:true,category:category??null,query,records:chosen,...(!chosen.length?{reason:'No reviewed high-quality references in this category. Do not substitute unreviewed or rejected candidates.'}:{}),guidedRecipe:index.guidedRecipe}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [command,...args]=process.argv.slice(2)
  if(command==='build'){
    const [manifest,ledger,out,recipe,materialManifestPath]=args;assert.ok(manifest&&ledger&&out)
    const index=buildReferenceIndex(manifest,ledger,recipe,{materialManifestPath});writeFileSync(out,JSON.stringify(index,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({categoryCounts:index.categoryCounts,guidedRecipe:!!index.guidedRecipe}))
  }else if(command==='lookup'){
    const [path,category,query='']=args;assert.ok(path)
    console.log(JSON.stringify(lookup(verifyReferenceIndex(JSON.parse(readBounded(path))),{category:category||undefined,query}),null,2))
  }else throw Error('Usage: reference-index.js build <manifest> <ledger> <new-index> [recipe] [material-manifest] | lookup <index> [category] [query]')
}
