// A bounded recipe search, not reinforcement-learning or semantic inference.
// Only simulated user clicks from reviewed labels reach the existing segmenter.
// No pseudo-labels, source writes, release, or artistic score.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,existsSync,mkdirSync } from 'node:fs'
import { join,dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { Engine } from '../../core/index.js'
import { png, decode, bitmap, blit } from '../../core/raster.js'
import { seededSegmentation } from '../../core/seeded-segmentation.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const CLASSES=['wood','stone','vegetation','cloth','metal','ceramic']
const UNSUPPORTED=254,UNKNOWN=255
export const REWARD_GATE={precision:.85,coverage:.40,unsupportedMax:.10,minMixedFamilies:4,minQualityPoints:85}
export const strategies=[1,2,3,4,6].flatMap(clicks=>[null,0,16,32].map(radius=>({clicks,radius,id:'click-'+clicks+'-'+(radius===null?'open':'rgb-'+radius)})))
const review=n=>Math.round(n*1000)/1000
function adjacent(i,w,h){const x=i%w,y=Math.floor(i/w),out=[];if(x)out.push(i-1);if(x<w-1)out.push(i+1);if(y)out.push(i-w);if(y<h-1)out.push(i+w);return out}
function seedOrder(gt,c,w,h){
 const dist=new Int32Array(gt.length).fill(-1),queue=[]
 const positions=Array.from(gt.keys()).filter(i=>gt[i]===c)
 for(const i of positions)if(adjacent(i,w,h).length<4||adjacent(i,w,h).some(j=>gt[j]!==c)){dist[i]=0;queue.push(i)}
 for(let q=0;q<queue.length;q++)for(const j of adjacent(queue[q],w,h))if(gt[j]===c&&dist[j]===-1){dist[j]=dist[queue[q]]+1;queue.push(j)}
 const first=positions.reduce((a,b)=>dist[b]>dist[a]?b:a)
 const chosen=[first],need=Math.min(6,positions.length),minDist=Math.floor(dist[first]/2)
 while(chosen.length<need){
   const remaining=positions.filter(i=>!chosen.includes(i))
   const internal=remaining.filter(i=>dist[i]>=minDist)
   const list=internal.length?internal:remaining
   const distance=i=>Math.min(...chosen.map(j=>(i%w-j%w)**2+(Math.floor(i/w)-Math.floor(j/w))**2))
   list.sort((a,b)=>distance(b)-distance(a)||dist[b]-dist[a]||a-b)
   chosen.push(list[0])
 }
 return chosen
}
function explicitAllowedColors(data,eligible,seeds,radius){
 if(radius===null)return undefined
 const palette=[...new Set(Array.from(eligible.keys()).filter(i=>eligible[i]).map(i=>data.readUInt32BE(i*4)>>>8))].sort((a,b)=>a-b)
 const diff=(a,b)=>Math.max(...[0,8,16].map(shift=>Math.abs(((a>>shift)&255)-((b>>shift)&255))))
 return seeds.map(points=>{
  const anchor=[...new Set(points.map(i=>data.readUInt32BE(i*4)>>>8))]
  const rank=palette.map(color=>({color,d:Math.min(...anchor.map(a=>diff(a,color)))})).filter(x=>x.d<=radius).sort((a,b)=>a.d-b.d||a.color-b.color)
  return new Set(rank.slice(0,32).map(x=>x.color))
 })
}
function loadDataset(root){
 const set=JSON.parse(readFileSync(join(root,'dataset.json')))
 assert.equal(set.version,3);assert.deepEqual(set.classes,CLASSES)
 const rows=[],groups=new Map(),seen=new Set()
 for(const item of set.examples){
  // The previous V3 test is exposed. Do not use it here, including for ranking.
  if(item.split==='test')continue
  assert.ok(['train','validation'].includes(item.split));assert.equal(groups.get(item.group)??item.split,item.split);groups.set(item.group,item.split)
  const raw=JSON.parse(readFileSync(join(root,item.file))),data=Buffer.from(raw.rgba,'base64'),gt=Buffer.from(raw.labels,'base64')
  assert.equal(sha(data),item.rgbaSha256);assert.equal(sha(gt),item.labelSha256)
  assert.ok(!seen.has(sha(data)));seen.add(sha(data))
  assert.equal(data.length,raw.width*raw.height*4);assert.equal(gt.length,raw.width*raw.height)
  const eligible=Uint8Array.from(gt,(_,i)=>data[i*4+3]===255?1:0)
  const labels=[...CLASSES.keys(),UNSUPPORTED].filter(c=>gt.includes(c))
  if(labels.length<2||labels.length>6)continue
  assert.ok(gt.every((c,i)=>c===UNKNOWN||eligible[i]===1))
  const seedSets=labels.map(c=>seedOrder(gt,c,raw.width,raw.height))
  const allClicks=new Set(seedSets.flat())
  rows.push({item,w:raw.width,h:raw.height,data,gt,eligible,labels,seedSets,allClicks})
 }
 return rows
}
function counts(row,pred){
 const s={material:0,unsupported:0,correct:0,accepted:0,falseUnsupported:0,unassessedAccepted:0}
 for(let i=0;i<row.gt.length;i++){
  if(!row.eligible[i]||row.allClicks.has(i))continue
  const y=row.gt[i],p=pred[i],accept=p<CLASSES.length
  if(y<CLASSES.length){s.material++;if(accept){s.accepted++;if(y===p)s.correct++}}
  else if(y===UNSUPPORTED){s.unsupported++;if(accept)s.falseUnsupported++}
  else if(accept)s.unassessedAccepted++
 }
 return s
}
function sum(rows){const keys=['material','unsupported','correct','accepted','falseUnsupported','unassessedAccepted'];return Object.fromEntries(keys.map(k=>[k,rows.reduce((a,r)=>a+r[k],0)]))}
function metrics(c){
 const precision=c.correct/Math.max(1,c.accepted+c.falseUnsupported),coverage=c.accepted/Math.max(1,c.material)
 const unsupportedRate=c.unsupported?c.falseUnsupported/c.unsupported:null
 return {...c,precision,coverage,unsupportedRate,qualityPoints:Math.round(1000*(2*precision*coverage/Math.max(1e-9,precision+coverage)))/10}
}
function infer(row,strategy){
 const seeds=row.seedSets.map(x=>x.slice(0,strategy.clicks))
 const allowedColors=explicitAllowedColors(row.data,row.eligible,seeds,strategy.radius)
 const result=seededSegmentation({w:row.w,h:row.h,data:row.data,eligible:row.eligible,seeds,allowedColors})
 const pred=Uint8Array.from(result,x=>x>=0&&row.labels[x]<CLASSES.length?row.labels[x]:UNKNOWN)
 return {seeds,allowedColors,result,pred,counts:counts(row,pred)}
}
function evaluate(rows,strategy){
 const byFamily=new Map()
 for(const row of rows){
  const r=infer(row,strategy)
  const arr=byFamily.get(row.item.group)??[]
  arr.push(r.counts);byFamily.set(row.item.group,arr)
 }
 const aggregate=metrics(sum([...byFamily.values()].flat())),familyMetrics=[...byFamily].map(([family,rows])=>({family,...metrics(sum(rows))}))
 const macro={precision:familyMetrics.reduce((n,r)=>n+r.precision,0)/familyMetrics.length,coverage:familyMetrics.reduce((n,r)=>n+r.coverage,0)/familyMetrics.length}
 const checks={precision:aggregate.precision>=REWARD_GATE.precision,coverage:aggregate.coverage>=REWARD_GATE.coverage,unsupported:aggregate.unsupportedRate!==null&&aggregate.unsupportedRate<=REWARD_GATE.unsupportedMax,
  qualityPoints:aggregate.qualityPoints>=REWARD_GATE.minQualityPoints,families:familyMetrics.length>=REWARD_GATE.minMixedFamilies,macroPrecision:macro.precision>=REWARD_GATE.precision,macroCoverage:macro.coverage>=REWARD_GATE.coverage}
 // An actual precision/coverage task metric, not artistic approval. Clicking
 // many points incurs a small explicit cost only after meeting the hard gate.
 const rewardPoints=Object.values(checks).every(Boolean)?Math.max(0,Math.round((aggregate.qualityPoints-(strategy.clicks-1)*1.5)*10)/10):0
 return {strategy,...aggregate,macro,familyMetrics,checks,rewardPoints,status:rewardPoints>0?'eligible-research-recipe':'exclude-from-recipe-library'}
}
const rank=(a,b)=>b.rewardPoints-a.rewardPoints||b.qualityPoints-a.qualityPoints||a.strategy.clicks-b.strategy.clicks||a.strategy.id.localeCompare(b.strategy.id)
export function sweep(rows){
 const train=rows.filter(r=>r.item.split==='train'),val=rows.filter(r=>r.item.split==='validation')
 assert.ok(train.length>=REWARD_GATE.minMixedFamilies&&val.length>=REWARD_GATE.minMixedFamilies)
 // Objective/gate frozen in source, train informs research ranking, validation
 // selects the policy. An exposed test is entirely excluded from this run.
 const trainResults=strategies.map(s=>evaluate(train,s)).sort(rank)
 const validationResults=strategies.map(s=>evaluate(val,s)).sort(rank)
 const passing=validationResults.filter(x=>x.rewardPoints>0&&trainResults.find(t=>t.strategy.id===x.strategy.id).rewardPoints>0)
 const best=passing[0]??validationResults[0]
 const baseline=validationResults.find(r=>r.strategy.id==='click-2-open')
 return {status:passing.length?'research-recipe-selected-not-deployed':'no-qualified-recipe',
  gate:REWARD_GATE,method:'simulated explicit reviewed clicks; fixed union of all possible click pixels excluded from score; no V3 test reads; train and validation known pixels only',
  trainFamilyCount:new Set(train.map(r=>r.item.group)).size,validationFamilyCount:new Set(val.map(r=>r.item.group)).size,
  trainResults,validationResults,baseline,selectedResearchRecipe:passing.length?best.strategy:null,bestDiagnostic:best}
}
export function engineReplay(row,strategy){
 const e=new Engine(':memory:')
 try{
  const expected=infer(row,strategy),image=png({w:row.w,h:row.h,data:row.data}).toString('base64')
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const imported=call('image.import',{name:'Reviewed diagnostic only',png:image}),asset=imported.result.asset
  const sourceBefore=call('render.preview',{assetId:asset.id}).result.data
  const rendered=decode(Buffer.from(sourceBefore,'base64'));assert.equal(rendered.w,row.w);assert.equal(rendered.h,row.h)
  let hiddenRgbCanonicalized=0
  for(let i=0;i<row.data.length;i+=4){
    assert.equal(rendered.data[i+3],row.data[i+3])
    if(row.data[i+3])assert.deepEqual(rendered.data.subarray(i,i+4),row.data.subarray(i,i+4))
    else if(!rendered.data.subarray(i,i+3).equals(row.data.subarray(i,i+3)))hiddenRgbCanonicalized++
  }
  const version=imported.version,parts=row.labels.map((c,k)=>({
    name:c===UNSUPPORTED?'Unsupported residual':CLASSES[c],seeds:expected.seeds[k].map(i=>({x:i%row.w,y:Math.floor(i/row.w)})),
    ...(expected.allowedColors?{allowedColors:[...expected.allowedColors[k]].map(x=>'#'+x.toString(16).padStart(6,'0'))}:{})
  }))
  const r=call('reference_segmentation.preview',{assetId:asset.id,layerId:asset.layers[0].id,expectedVersion:version,parts})
  assert.equal(r.version,version)
  assert.deepEqual(r.result.parts.map(x=>x.pixels),row.labels.map((_,k)=>expected.result.reduce((n,v)=>n+(v===k),0)))
  assert.equal(call('render.preview',{assetId:asset.id}).result.data,sourceBefore)
  return {family:row.item.group,strategy:strategy.id,parts:r.result.parts.map(x=>({name:x.name,pixels:x.pixels})),status:r.result.status,canApply:r.result.canApply,sourceUnchanged:true,versionUnchanged:true,...(hiddenRgbCanonicalized?{hiddenRgbCanonicalized}:{})}
 }finally{e.store.db.close()}
}
export function replayExternalDiagnostic(manifestPath, frozenPath, out){
 const manifest=JSON.parse(readFileSync(manifestPath)),frozen=JSON.parse(readFileSync(frozenPath))
 assert.ok(frozen.selectedResearchRecipe,'A locked validation-qualified recipe is required')
 assert.ok(!existsSync(out),'Choose a new report path')
 assert.deepEqual(manifest.labels,[...CLASSES,'out-of-scope'])
 const map=new Map(manifest.labelColorsRgb.map((rgb,k)=>[rgb.join(','),k===6?UNSUPPORTED:k]))
 const results=[]
 // A second frozen validation-qualified alternative is a post-hoc diagnostic
 // on these already-exposed external objects, not a reselected holdout winner.
 const alternative=frozen.validationResults.find(x=>x.strategy.id==='click-6-rgb-32'&&x.rewardPoints>0)?.strategy
 assert.ok(alternative,'Frozen alternative validation recipe required')
 mkdirSync(dirname(out),{recursive:true})
 for(const item of manifest.examples){
   assert.equal(item.role,'diagnostic-only-excluded-from-all-ML-splits');assert.equal(item.license,'CC0-1.0')
   const source=readFileSync(item.image),maskBytes=readFileSync(item.reviewMask)
   assert.equal(sha(source),item.pngSha256);assert.equal(sha(maskBytes),item.maskSha256)
   const im=decode(source),mask=decode(maskBytes);assert.equal(sha(im.data),item.rgbaSha256);assert.equal(im.w,mask.w);assert.equal(im.h,mask.h)
   const {w,h,data}=im,gt=Buffer.alloc(w*h,UNKNOWN)
   for(let i=0;i<gt.length;i++)if(mask.data[i*4+3]){
      assert.equal(mask.data[i*4+3],255);assert.equal(data[i*4+3],255)
      const color=Array.from(mask.data.subarray(i*4,i*4+3)).join(',');assert.ok(map.has(color));gt[i]=map.get(color)
   }
   const eligible=Uint8Array.from(gt,(_,i)=>data[i*4+3]===255?1:0)
   const labels=[...CLASSES.keys(),UNSUPPORTED].filter(c=>gt.includes(c));assert.ok(labels.length>=2&&labels.length<=6)
   const seedSets=labels.map(c=>seedOrder(gt,c,w,h)),allClicks=new Set(seedSets.flat())
   const row={item:{group:item.id},w,h,data,gt,eligible,labels,seedSets,allClicks}
   const baseline=strategies.find(x=>x.id==='click-2-open'),chosen=frozen.selectedResearchRecipe
   const b=infer(row,baseline),c=infer(row,chosen),alt=infer(row,alternative)
   const visualize=p=>{
    const bmp=bitmap(w,h)
    for(let i=0;i<gt.length;i++)if(gt[i]!==UNKNOWN&&p[i]!==UNKNOWN){
      const col=manifest.labelColorsRgb[p[i]===UNSUPPORTED?6:p[i]]
      if(col)bmp.data.set([...col,255],i*4)
    }
    return bmp
   }
   const sheet=bitmap(w*5+16,h)
   ;[im,mask,visualize(b.pred),visualize(c.pred),visualize(alt.pred)].forEach((cell,k)=>blit(sheet,cell,k*(w+4),0))
   const artifact=join(dirname(out),item.id+'-source-mask-baseline-recipe-conservative.png')
   assert.ok(!existsSync(artifact));writeFileSync(artifact,png(sheet))
   const replay=engineReplay(row,chosen),alternativeReplay=engineReplay(row,alternative)
   results.push({id:item.id,author:item.author,sourceSha256:item.pngSha256,maskSha256:item.maskSha256,
    knownScoringExcludesAllPotentialClicks:true,baseline:metrics(b.counts),selected:metrics(c.counts),conservativePostHoc:metrics(alt.counts),baselineStrategy:baseline,selectedStrategy:chosen,conservativeStrategy:alternative,
    nativeSheet:artifact,nativeSheetSha256:sha(readFileSync(artifact)),engineReplay:replay,alternativeReplay})
 }
 const report={status:'external-diagnostic-only-no-retuning-or-deployment',frozenReportSha256:sha(readFileSync(frozenPath)),sourceManifestSha256:sha(readFileSync(manifestPath)),
   limitation:'Two mixed objects, simulated user clicks; no known unsupported truth, unknown accepted not counted correct. Not an independent production release gate.',results,
   baseline:metrics(sum(results.map(r=>r.baseline))),selected:metrics(sum(results.map(r=>r.selected))),conservativePostHoc:metrics(sum(results.map(r=>r.conservativePostHoc)))}
 writeFileSync(out,JSON.stringify(report,null,2)+'\n')
 return report
}
export function isDirectInvocation(moduleUrl,entry,windows=process.platform==='win32'){
 return Boolean(entry)&&pathToFileURL(entry,{windows}).href===moduleUrl
}
if(isDirectInvocation(import.meta.url,process.argv[1])){
 if(process.argv[2]==='--external-diagnostic'){
   const report=replayExternalDiagnostic(...process.argv.slice(3));console.log(JSON.stringify({baseline:report.baseline,selected:report.selected,limitation:report.limitation},null,2))
 }else{
 const [root,out]=process.argv.slice(2);assert.ok(root&&out);assert.ok(!existsSync(out),'Choose a new report path')
 const rows=loadDataset(root),result=sweep(rows),strategy=result.selectedResearchRecipe??result.bestDiagnostic.strategy
 const replay=engineReplay(rows.find(r=>r.item.split==='validation'&&r.item.group==='bellows'),strategy)
 const baseline=engineReplay(rows.find(r=>r.item.split==='validation'&&r.item.group==='bellows'),strategies.find(x=>x.id==='click-2-open'))
 const report={...result,replays:[replay,baseline]}
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({status:report.status,trainFamilies:report.trainFamilyCount,validationFamilies:report.validationFamilyCount,best:report.bestDiagnostic.strategy,bestPrecision:report.bestDiagnostic.precision,bestCoverage:report.bestDiagnostic.coverage,bestUnsupported:report.bestDiagnostic.unsupportedRate,bestReward:report.bestDiagnostic.rewardPoints,baselinePrecision:report.baseline.precision,baselineCoverage:report.baseline.coverage,baselineReward:report.baseline.rewardPoints,replay},null,2))
 }
}
