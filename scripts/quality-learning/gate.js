/** Research-only, fail-closed evidence selection. Neither art scoring nor a trainer.
 * Local files are read-only. The CLI writes a new standalone decision ledger.
 */
import {createHash} from 'node:crypto'
import {readFileSync,realpathSync,statSync,writeFileSync} from 'node:fs'
import {resolve,relative,isAbsolute,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {decode} from '../../core/raster.js'

export const REQUIRED_CHECKS = Object.freeze({
 character:Object.freeze(['silhouetteReadability','anatomyConsistency','pivotAlignment','directionConsistency']),
 animation:Object.freeze(['motionConsistency','pivotAlignment','frameSemantics','loopOrTransition']),
 terrain:Object.freeze(['seamContinuity','transitionValidity','textureRepetition']),
 vegetation:Object.freeze(['silhouetteReadability','scaleConsistency','materialConsistency','grounding']),
 prop:Object.freeze(['silhouetteReadability','scaleConsistency','materialConsistency','grounding']),
 'item-icon':Object.freeze(['silhouetteReadability','scaleConsistency','materialConsistency','inventoryReadability']),
 building:Object.freeze(['silhouetteReadability','scaleConsistency','materialConsistency','grounding']),
 ui:Object.freeze(['readability','scaleConsistency','layoutIntegrity']),
 effect:Object.freeze(['silhouetteReadability','timingConsistency','loopOrTransition'])
})
export const GATE_LIMITS=Object.freeze({candidates:128,artifactsPerCandidate:16,maxSide:512,pixelsPerCandidate:2097152,totalDecodedPixels:16777216,manifestBytes:2*1024*1024,sourceBytes:48*1024*1024,evidenceBytes:2*1024*1024,pngBytes:2*1024*1024,totalFileBytes:192*1024*1024,minimumReviewTenths:85,familyCap:2,categoryCap:12,sourceCap:4,totalCap:64})
const LICENSES=new Set(['MIT','CC0-1.0','CC-BY-4.0','CC-BY-SA-4.0','owner-authorized','repository-original'])
const ROLES=new Set(['train','validation','test'])
const HASH=/^[a-f0-9]{64}$/
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/
const HEX=/^#[a-fA-F0-9]{6}$/
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype
const own=(o,key)=>Object.hasOwn(o,key)
const hash=b=>createHash('sha256').update(b).digest('hex')
const cmp=(a,b)=>a<b?-1:a>b?1:0
const validId=v=>typeof v==='string'&&ID.test(v)
const authorityId=v=>validId(v)&&!['constructor','prototype','__proto__'].includes(v)
const sortedUnique=v=>[...new Set(v)].sort(cmp)
const jsonEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const fail=code=>{throw Object.assign(new Error(code),{gateCode:code})}
const requireValue=(ok,code)=>{if(!ok)fail(code)}
function boundedJson(data,code){try {return JSON.parse(data.toString('utf8'))}catch{fail(code)}}
function allowedKeys(o,keys){return object(o)&&Object.keys(o).every(k=>keys.includes(k))}
function validateEvidenceRef(e){return allowedKeys(e,['path','sha256'])&&typeof e.path==='string'&&HASH.test(e.sha256)}
// Explicit local source, constrained to the chosen root, no symlink traversal.
function fileReader(root){
 root=realpathSync(root)
 requireValue(statSync(root).isDirectory(),'invalid-root')
 const cache=new Map();let total=0
 return (path,expected,max,kind)=>{
   requireValue(typeof path==='string'&&path.length>0&&path.length<=240&&!isAbsolute(path)&&
     !path.includes('\\')&&!path.includes(':')&&!/[\x00-\x1f]/.test(path)&&path.split('/').every(p=>p&&p!=='.'&&p!=='..'),kind+'-invalid-path')
   requireValue(typeof expected==='string'&&HASH.test(expected),kind+'-invalid-hash')
   const abs=resolve(root,path)
   let real,st
   try{real=realpathSync(abs);st=statSync(real)}catch{fail(kind+'-missing-file')}
   const rel=relative(root,real)
   requireValue(rel&&rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel)&&real===abs,kind+'-outside-root-or-symlink')
   requireValue(st.isFile()&&st.size>0&&st.size<=max,kind+'-file-budget')
   let entry=cache.get(real)
   if(!entry){
      requireValue(total+st.size<=GATE_LIMITS.totalFileBytes,'total-file-budget')
      const data=readFileSync(real); requireValue(data.length===st.size&&data.length<=max,kind+'-file-changed')
      entry={data,digest:hash(data)};cache.set(real,entry);total+=data.length
   }
   requireValue(entry.digest===expected,kind+'-hash-mismatch')
   return entry.data
 }
}
const pngSig=Buffer.from([137,80,78,71,13,10,26,10])
function imageSignature(im){
 // Deterministic, coarse silhouette and RGB. Near-repeat *heuristic*, not
 // semantic similarity or an art score. Require sufficient visible support.
 const cells=[]
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const sx=Math.floor((x+.5)*im.w/16),sy=Math.floor((y+.5)*im.h/16),i=(sy*im.w+sx)*4
   cells.push([im.data[i],im.data[i+1],im.data[i+2],im.data[i+3]])
 }
 return {w:im.w,h:im.h,cells}
}
function near(a,b){
 if(!a||!b||a.w!==b.w||a.h!==b.h)return false
 let union=0,intersection=0,dist=0
 for(let i=0;i<a.cells.length;i++){
   const x=a.cells[i],y=b.cells[i],u=x[3]>0,v=y[3]>0
   if(u||v)union++
   if(u&&v){intersection++;dist+=Math.max(...x.slice(0,3).map((v,j)=>Math.abs(v-y[j])),Math.abs(x[3]-y[3]))}
 }
 return union>=16&&intersection/union>=.96&&dist/intersection<=12
}
function inspectArtifact(a,c,read,budget){
 requireValue(allowedKeys(a,['path','pngSha256','rgbaSha256','width','height','alphaSha256'])&&
   typeof a.path==='string'&&HASH.test(a.pngSha256)&&HASH.test(a.rgbaSha256)&&
   Number.isInteger(a.width)&&a.width>=1&&a.width<=GATE_LIMITS.maxSide&&
   Number.isInteger(a.height)&&a.height>=1&&a.height<=GATE_LIMITS.maxSide,'invalid-artifact')
 const pixels=a.width*a.height
 requireValue(budget.candidate+pixels<=GATE_LIMITS.pixelsPerCandidate&&budget.total+pixels<=GATE_LIMITS.totalDecodedPixels,'decoded-pixel-budget')
 const p=read(a.path,a.pngSha256,GATE_LIMITS.pngBytes,'artifact')
 requireValue(p.length>=24&&p.subarray(0,8).equals(pngSig)&&p.readUInt32BE(16)===a.width&&p.readUInt32BE(20)===a.height,'png-dimensions-or-format')
 budget.candidate+=pixels;budget.total+=pixels
 let im
 try{im=decode(p,GATE_LIMITS.maxSide)}catch{fail('png-decode-error')}
 requireValue(im.w===a.width&&im.h===a.height&&im.data.length===pixels*4,'decoded-dimensions')
 requireValue(hash(im.data)===a.rgbaSha256,'native-rgba-hash-mismatch')
 const allowed=new Set(c.allowedPalette.map(v=>v.toLowerCase()))
 const alpha=Buffer.alloc(pixels),canonical=Buffer.from(im.data)
 let outside=0,partial=0,visible=0
 for(let i=0,j=0;i<im.data.length;i+=4,j++){
   const opacity=alpha[j]=im.data[i+3]
   if(opacity===0){canonical.fill(0,i,i+4);continue}
   visible++
   if(opacity!==255)partial++
   if(!allowed.has('#'+im.data.subarray(i,i+3).toString('hex')))outside++
 }
 requireValue(!outside,'palette-violation')
 if(c.alpha==='binary')requireValue(!partial,'alpha-violation')
 if(c.alpha==='preserve') requireValue(typeof a.alphaSha256==='string'&&HASH.test(a.alphaSha256)&&hash(alpha)===a.alphaSha256,'alpha-hash-mismatch')
 return {rawHash:a.rgbaSha256,canonicalHash:hash(canonical),visible,partial,signature:imageSignature(im)}
}
function boundReport(e,c,hashes,read,kind){
 requireValue(validateEvidenceRef(e),kind+'-invalid-evidence')
 const data=read(e.path,e.sha256,GATE_LIMITS.evidenceBytes,kind)
 const report=boundedJson(data,kind+'-invalid-json')
 requireValue(object(report)&&report.candidateId===c.id&&jsonEqual(report.artifactRgbaSha256s,hashes),kind+'-stale-or-unbound')
 return report
}
function rowFor(c,id){
 return {id,category:authorityId(c?.category)?c.category:null,groupId:authorityId(c?.groupId)?c.groupId:null,
 familyId:authorityId(c?.familyId)?c.familyId:null,role:ROLES.has(c?.role)?c.role:null,status:'quarantine',hardFailures:[],missing:[],policyReasons:[],
 reviewScoreTenths:null,rewardUnits:0,verifiedArtifacts:0,sourceSha256:null,canonicalSequenceSha256:null,canonicalFrameSha256s:[]}
}
function assess(c,row,locks,read,budget){
 const block=reason=>row.hardFailures.push(reason)
 const required=REQUIRED_CHECKS[c.category]
 try{
   requireValue(allowedKeys(c,['id','category','groupId','familyId','producerId','role','source','artifacts','contract','checks','review'])&&
     [c.id,c.category,c.groupId,c.familyId,c.producerId].every(authorityId)&&ROLES.has(c.role),'invalid-candidate-payload')
   requireValue(own(locks,c.groupId)&&locks[c.groupId]===c.role,'split-lock-violation')
   if(!own(REQUIRED_CHECKS,c.category))row.missing.push('unsupported-category')
   requireValue(allowedKeys(c.source,['path','sha256','license','rightsEvidence','rightsReviewed'])&&
     typeof c.source.path==='string'&&HASH.test(c.source.sha256),'invalid-source-payload')
   // Explicit rights review, supported license identifier, and verifiable source/evidence.
   requireValue(c.source.rightsReviewed===true&&LICENSES.has(c.source.license)&&validateEvidenceRef(c.source.rightsEvidence),'license-or-rights-unverified')
   read(c.source.path,c.source.sha256,GATE_LIMITS.sourceBytes,'source')
   read(c.source.rightsEvidence.path,c.source.rightsEvidence.sha256,GATE_LIMITS.evidenceBytes,'rights')
   row.sourceSha256=c.source.sha256
   requireValue(allowedKeys(c.contract,['allowedPalette','alpha'])&&Array.isArray(c.contract.allowedPalette)&&
      c.contract.allowedPalette.length>=1&&c.contract.allowedPalette.length<=256&&
      c.contract.allowedPalette.every(v=>typeof v==='string'&&HEX.test(v))&&
      new Set(c.contract.allowedPalette.map(v=>v.toLowerCase())).size===c.contract.allowedPalette.length&&
      ['binary','preserve'].includes(c.contract.alpha),'invalid-pixel-contract')
   requireValue(Array.isArray(c.artifacts)&&c.artifacts.length>=1&&c.artifacts.length<=GATE_LIMITS.artifactsPerCandidate,'invalid-artifact-count')
   budget.candidate=0
   const artifacts=c.artifacts.map(a=>inspectArtifact(a,c.contract,read,budget))
   requireValue(artifacts.some(a=>a.visible>0),'empty-candidate')
   if(c.category==='animation'){
      requireValue(artifacts.length>=2,'animation-needs-multiple-frames')
      requireValue(c.artifacts.every(a=>a.width===c.artifacts[0].width&&a.height===c.artifacts[0].height),'animation-frame-dimensions')
   }
   row.verifiedArtifacts=artifacts.length
   const rawHashes=artifacts.map(a=>a.rawHash), canonicalHashes=artifacts.map(a=>a.canonicalHash)
   row.canonicalSequenceSha256=hash(Buffer.from(canonicalHashes.join('')))
   row._signatures=artifacts.map(a=>a.signature)
   row._canonicalHashes=canonicalHashes
   row.canonicalFrameSha256s=canonicalHashes.slice()
   if(!object(c.checks))row.missing.push('technical-evidence-missing')
   else if(Array.isArray(required)){
      // Unknown extra checks do not substitute for the category contract.
      for(const name of required){
        const check=own(c.checks,name)?c.checks[name]:null
        if(check===null||check===undefined){row.missing.push('missing-check:'+name);continue}
        try {
          requireValue(allowedKeys(check,['passed','evidence'])&&typeof check.passed==='boolean','invalid-check:'+name)
          const report=boundReport(check.evidence,c,rawHashes,read,'check:'+name)
          requireValue(object(report.checks)&&own(report.checks,name)&&object(report.checks[name])&&report.checks[name].passed===check.passed,'unverified-check:'+name)
          if(!check.passed)block('technical-failure:'+name)
        }catch(e){block(e.gateCode||'invalid-check:'+name)}
      }
   }
   if(c.review===null||c.review===undefined)row.missing.push('independent-visual-review-missing')
   else {
      try {
        const v=c.review
        requireValue(allowedKeys(v,['reviewerId','kind','scoreTenths','inspectedNative','inspectedContext','evidence'])&&
          authorityId(v.reviewerId)&&['independent-human','independent-reviewer'].includes(v.kind)&&
          Number.isInteger(v.scoreTenths)&&v.scoreTenths>=0&&v.scoreTenths<=100&&
          v.inspectedNative===true&&v.inspectedContext===true,'invalid-review')
        requireValue(v.reviewerId!==c.producerId,'self-review')
        const report=boundReport(v.evidence,c,rawHashes,read,'review')
        requireValue(object(report.review)&&['reviewerId','kind','scoreTenths','inspectedNative','inspectedContext'].every(k=>report.review[k]===v[k]),'review-attestation-mismatch')
        row.reviewScoreTenths=v.scoreTenths
        if(v.scoreTenths<GATE_LIMITS.minimumReviewTenths)row.policyReasons.push('visual-score-below-threshold')
      }catch(e){block(e.gateCode||'invalid-review')}
   }
 }catch(e){block(e.gateCode||'invalid-candidate-payload')}
}
function intersects(a,b){return a?.some(v=>b?.includes(v))}
function repeat(a,b){
 // Exact sequence across transparent hidden RGB variants and same-size
 // near-repeat comparisons are separate evidence. Sequence comparison uses
 // aligned frame tuples; no retiming or semantic clustering is claimed.
 if(a.canonicalSequenceSha256&&a.canonicalSequenceSha256===b.canonicalSequenceSha256)return 'exact-duplicate'
 const as=a._signatures,bs=b._signatures
 if(a.category===b.category&&as?.length&&as.length===bs?.length&&as.every((s,i)=>near(s,bs[i])))return 'near-repeat'
 return null
}
function comparableRows(a,b){return a.id!==b.id&&a._canonicalHashes&&b._canonicalHashes}
function capCounts(){return {families:new Map(),categories:new Map(),sources:new Map()}}
function add(map,key){map.set(key,(map.get(key)||0)+1)}
function historicalCollisions(rows,history){
 for(const a of rows)for(const b of history){
   if(!a.role||!ROLES.has(b.role)||a.role===b.role)continue
   let why=null
   if(a.groupId&&a.groupId===b.groupId)why='historical-cross-split-group'
   else if(a.familyId&&a.familyId===b.familyId)why='historical-cross-split-family'
   else if(a.sourceSha256&&a.sourceSha256===b.sourceSha256)why='historical-cross-split-source'
   else if(intersects(a._canonicalHashes,b.canonicalFrameSha256s))why='historical-cross-split-native-frame'
   if(why)a.hardFailures.push(why)
 }
}
function finalize(rows,limits){
 // Inspect split collisions before accepting any record. Group and family locks
 // remain effective even if one record is unreviewed or technically rejected.
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const a=rows[i],b=rows[j]
   if(!a.role||!b.role||a.role===b.role)continue
   let why=null
   if(a.groupId&&a.groupId===b.groupId)why='cross-split-group'
   else if(a.familyId&&a.familyId===b.familyId)why='cross-split-family'
   else if(a.sourceSha256&&a.sourceSha256===b.sourceSha256)why='cross-split-source'
   else if(comparableRows(a,b)&&intersects(a._canonicalHashes,b._canonicalHashes))why='cross-split-native-frame'
   else if(comparableRows(a,b)&&repeat(a,b)==='near-repeat')why='cross-split-near-repeat'
   if(why){a.hardFailures.push(why);b.hardFailures.push(why)}
 }
 let eligible=[]
 for(const r of rows){
   if(r.hardFailures.length||r.policyReasons.includes('visual-score-below-threshold'))r.status='reject'
   else if(r.missing.length)r.status='quarantine'
   else if(r.role==='train')eligible.push(r)
   else r.status='reserved-'+r.role
 }
 const selected=[],counts=capCounts()
 eligible=eligible.sort((a,b)=>b.reviewScoreTenths-a.reviewScoreTenths||cmp(a.id,b.id))
 // Cycle over categories; strong scores do not swamp another artwork category.
 const queues=new Map(sortedUnique(eligible.map(r=>r.category)).map(c=>[c,eligible.filter(r=>r.category===c)]))
 while([...queues.values()].some(q=>q.length)){
   for(const q of queues.values()){
     while(q.length){
       const r=q.shift()
       let reason=null
       const duplicate=selected.find(s=>repeat(s,r))
       if(duplicate)reason=repeat(duplicate,r)
       else if((counts.families.get(r.familyId)||0)>=limits.familyCap)reason='family-cap'
       else if((counts.categories.get(r.category)||0)>=limits.categoryCap)reason='category-cap'
       else if((counts.sources.get(r.sourceSha256)||0)>=limits.sourceCap)reason='source-cap'
       else if(selected.length>=limits.totalCap)reason='total-cap'
       if(reason){r.policyReasons.push(reason);r.status='quarantine';continue}
       r.status='rewarded-train';r.rewardUnits=r.reviewScoreTenths
       selected.push(r);add(counts.families,r.familyId);add(counts.categories,r.category);add(counts.sources,r.sourceSha256)
       break
     }
   }
 }
 return selected.map(r=>r.id)
}
function normalizedLimits(input){
 const defaults={familyCap:GATE_LIMITS.familyCap,categoryCap:GATE_LIMITS.categoryCap,sourceCap:GATE_LIMITS.sourceCap,totalCap:GATE_LIMITS.totalCap}
 if(input===undefined)return defaults
 requireValue(allowedKeys(input,Object.keys(defaults)),'invalid-limits')
 for(const key of Object.keys(input))requireValue(Number.isInteger(input[key])&&input[key]>=1&&input[key]<=defaults[key],'invalid-limits')
 return {...defaults,...input}
}
export function evaluateCandidates(manifest,{root=process.cwd()}={}){
 requireValue(allowedKeys(manifest,['schemaVersion','groupLocks','limits','candidates','previousLedger'])&&manifest.schemaVersion===1&&
   object(manifest.groupLocks)&&Object.keys(manifest.groupLocks).length<=512&&
   Object.entries(manifest.groupLocks).every(([k,v])=>authorityId(k)&&ROLES.has(v))&&
   Array.isArray(manifest.candidates)&&manifest.candidates.length<=GATE_LIMITS.candidates,'invalid-manifest')
 const entries=manifest.candidates
 requireValue(entries.every(c=>object(c)&&authorityId(c.id))&&new Set(entries.map(c=>c.id)).size===entries.length,'candidate-id-invalid-or-duplicate')
 const read=fileReader(root),budget={candidate:0,total:0},limits=normalizedLimits(manifest.limits)
 let history=[],priorHash=null
 if(manifest.previousLedger!==undefined){
   requireValue(validateEvidenceRef(manifest.previousLedger),'invalid-previous-ledger-ref')
   const previous=boundedJson(read(manifest.previousLedger.path,manifest.previousLedger.sha256,GATE_LIMITS.evidenceBytes,'previous-ledger'),'invalid-previous-ledger')
   requireValue(object(previous)&&previous.schemaVersion===1&&previous.researchOnly===true&&previous.automaticDeployment===false&&
     object(previous.groupLocks)&&Object.entries(previous.groupLocks).every(([k,v])=>authorityId(k)&&ROLES.has(v))&&
     Array.isArray(previous.rows)&&previous.rows.length<=512&&previous.rows.every(r=>object(r)&&authorityId(r.id)&&
     (r.role===null||ROLES.has(r.role))&&(r.sourceSha256===null||HASH.test(r.sourceSha256))&&
     Array.isArray(r.canonicalFrameSha256s)&&r.canonicalFrameSha256s.length<=GATE_LIMITS.artifactsPerCandidate&&r.canonicalFrameSha256s.every(v=>typeof v==='string'&&HASH.test(v))),
     'invalid-previous-ledger')
   requireValue(Object.entries(previous.groupLocks).every(([k,v])=>own(manifest.groupLocks,k)&&manifest.groupLocks[k]===v),'frozen-group-lock-changed')
   requireValue(Array.isArray(previous.historicalSplitRecords)&&previous.historicalSplitRecords.length<=512&&
     previous.historicalSplitRecords.every(r=>object(r)&&ROLES.has(r.role)&&authorityId(r.groupId)&&authorityId(r.familyId)&&
       (r.sourceSha256===null||HASH.test(r.sourceSha256))&&Array.isArray(r.canonicalFrameSha256s)&&r.canonicalFrameSha256s.length<=GATE_LIMITS.artifactsPerCandidate&&r.canonicalFrameSha256s.every(v=>typeof v==='string'&&HASH.test(v))),
     'invalid-previous-split-history')
   history=previous.historicalSplitRecords
   priorHash=manifest.previousLedger.sha256
 }
 const rows=entries.slice().sort((a,b)=>cmp(a.id,b.id)).map(c=>{const row=rowFor(c,c.id);assess(c,row,manifest.groupLocks,read,budget);return row})
 historicalCollisions(rows,history)
 const selected=finalize(rows,limits)
 // Preserve every known group/family/source/native hash across research runs.
 const historyByKey=new Map()
 for(const r of [...history,...rows])if(ROLES.has(r.role)&&authorityId(r.groupId)&&authorityId(r.familyId)){
   const rec={role:r.role,groupId:r.groupId,familyId:r.familyId,sourceSha256:r.sourceSha256,canonicalFrameSha256s:r.canonicalFrameSha256s}
   historyByKey.set(JSON.stringify(rec),rec)
 }
 requireValue(historyByKey.size<=512,'historical-record-budget')
 const historicalSplitRecords=[...historyByKey.keys()].sort(cmp).map(k=>historyByKey.get(k))
 for(const r of rows){
  delete r._signatures;delete r._canonicalHashes
  for(const k of ['hardFailures','missing','policyReasons'])r[k]=sortedUnique(r[k])
 }
 const splitLocks=Object.fromEntries(Object.entries(manifest.groupLocks).sort(([a],[b])=>cmp(a,b)))
 const statusCounts=Object.fromEntries(['rewarded-train','reserved-validation','reserved-test','reject','quarantine'].map(s=>[s,rows.filter(r=>r.status===s).length]))
 return {schemaVersion:1,researchOnly:true,automaticDeployment:false,automaticLabeling:false,
   minimumReviewTenths:GATE_LIMITS.minimumReviewTenths,reviewRatingGuidance:'0.3-step subjective progression encouraged; no automatic visual score',
   evidenceLimit:'scores/checks/rights are explicit attestations bound to artifact hashes, not independently authenticated identity or legal conclusions',
   nearRepeatPolicy:'same dimensions, 16x16 sample silhouette IoU>=0.96, mean maximum RGBA channel difference<=12; heuristic, not semantics',
   limits,groupLocks:splitLocks,previousLedgerSha256:priorHash,historicalSplitRecords,decodedPixels:budget.total,statusCounts,selectedTrainIds:selected,rows}
}
function main(){
 try{
   const [input,output,...extra]=process.argv.slice(2)
   requireValue(input&&output&&!extra.length,'usage: node scripts/quality-learning/gate.js manifest.json new-ledger.json')
   const st=statSync(input);requireValue(st.isFile()&&st.size<=GATE_LIMITS.manifestBytes,'manifest-file-budget')
   const bytes=readFileSync(input);requireValue(bytes.length<=GATE_LIMITS.manifestBytes,'manifest-file-budget')
   const manifest=boundedJson(bytes,'manifest-invalid-json')
   const ledger=evaluateCandidates(manifest,{root:process.cwd()})
   // O_EXCL: cannot overwrite a source artifact, existing ledger, or manifest.
   writeFileSync(output,JSON.stringify(ledger,null,2)+'\n',{flag:'wx'})
   console.log(JSON.stringify({statusCounts:ledger.statusCounts,researchOnly:true,automaticDeployment:false,selectedTrainIds:ledger.selectedTrainIds}))
 }catch(e){console.error(e.gateCode||e.code||'quality-gate-error');process.exitCode=1}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main()
