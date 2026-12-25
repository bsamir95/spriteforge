// Research-only bridge: optional Python critic -> bounded command validator -> actual SDK overlay.
// No external vision provider, no automatic art score, no production mutation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../core/raster.js'
import {createCriticSession} from './loop.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const data=s=>Buffer.from(s,'base64')
const repo=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const root=join(repo,'sample/native-quality')
const configs=[
 {name:'tree',file:'old-oak.png',archive:'old-oak.sfasset.zip',prefix:'layer-',layer:3,above:[4],
  colors:['#58804d','#79a15a'],complaints:['shape','facet'],baselineScoreTenths:81,control:[30,13]},
 {name:'rock',file:'rock.png',archive:'candidate.sfasset.zip',prefix:'rock-layer-',layer:2,above:[3,4,5],
  colors:['#8a8580','#ada49a'],complaints:['facet'],baselineScoreTenths:75,control:[17,13]}
]
const crossCategoryConfigs=[
 {name:'copper',dir:join(repo,'sample/asset-production-pro/pilot16-drawing'),file:'copper-watering-can.png',archive:'copper-watering-can.sfasset.zip',layer:3,above:[],colors:['#a75a42','#c77950'],complaints:[],baselineScoreTenths:null,control:[28,19]},
 {name:'linen',dir:join(repo,'sample/asset-production-pro/pilot16-drawing'),file:'linen-trader-banner.png',archive:'linen-trader-banner.sfasset.zip',layer:2,above:[],colors:['#897889','#b69a98'],complaints:[],baselineScoreTenths:null,control:[18,14]}
]
const color=(r,i)=>'#'+r.data.subarray(i*4,i*4+3).toString('hex')
function reviewedRegion(im,dir,c,layerImages){
 const owned=layerImages?layerImages[c.layer]:decode(readFileSync(join(dir,c.prefix+c.layer+'.png')))
 const high=c.above.map(n=>layerImages?layerImages[n]:decode(readFileSync(join(dir,c.prefix+n+'.png'))))
 assert.equal(owned.w,im.w);assert.equal(owned.h,im.h)
 const reviewed=new Uint8Array(im.w*im.h),protectedMask=new Uint8Array(im.w*im.h)
 for(let i=0;i<reviewed.length;i++){
   // Restrict to a manually chosen known material layer and two middle tones.
   // All higher highlight/edge/moss layers, trunk, outline, etc. are protected.
   const ok=owned.data[i*4+3]===255&&high.every(x=>x.data[i*4+3]===0)&&im.data[i*4+3]===255&&c.colors.includes(color(im,i))
   reviewed[i]=+ok;protectedMask[i]=+!ok
 }
 return {reviewed,protectedMask}
}
function feedback(im,mask,protectedMask,palette,complaints,python) {
 const req={version:1,source:{sha256:sha(im.data),width:im.w,height:im.h},rgbaBase64:im.data.toString('base64'),
  reviewMaskBase64:Buffer.from(mask).toString('base64'),protectedMaskBase64:Buffer.from(protectedMask).toString('base64'),palette,complaints}
 const r=spawnSync(python,['-I','-B',join(repo,'scripts/critic-refinement/critic_detector.py')],{input:JSON.stringify(req),encoding:'utf8',timeout:5000,maxBuffer:65536})
 assert.equal(r.status,0,r.stderr||String(r.error))
 const response=JSON.parse(r.stdout);assert.deepEqual(response.source,req.source)
 return response
}
async function overlay(go,assetId,name,edits){
 assert.ok(edits.length>0&&edits.length<=32)
 const {layerId}=await go('layer.create',{assetId,name})
 await go('workflow.batch',{steps:edits.map(e=>({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[e.x,e.y]],color:e.to}}))})
 return layerId
}
async function native(go,assetId){return data((await go('render.preview',{assetId})).data)}
function createProof(before,dirty,after){
 const result=bitmap(before.w*3+16,before.h)
 blit(result,before,0,0);blit(result,dirty,before.w+8,0);blit(result,after,2*before.w+16,0)
 return png(resize(result,result.w*4,result.h*4))
}
export async function runPilot(out,python=process.env.SPRITEFORGE_TEST_PYTHON??'python3',mode='native'){
 assert.ok(['native','cross-category'].includes(mode))
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),results=[]
 try{
  for(const c of (mode==='native'?configs:crossCategoryConfigs)){
   const dir=c.dir??join(root,c.name),original=readFileSync(join(dir,c.file)),im=decode(original)
   let palette=c.dir?null:JSON.parse(readFileSync(join(dir,'recipe.json'))).palette.map(x=>x.toLowerCase())
   const projectId=(await app.call('project.create',{name:'Critic native '+c.name})).result.id
   const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
   // Source archive has exact, editable, layered native artwork.
   if(palette)await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
   const archive=readFileSync(join(dir,c.archive)).toString('base64')
   const pre=await run('editable_asset.preview',{data:archive}),restored=await go('editable_asset.restore',{data:archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
   const assetId=restored.assetId
   assert.deepEqual(await native(go,assetId),original)
   let layerImages
   if(c.dir){
     const asset=(await go('asset.inspect',{assetId})).asset
     layerImages=[]
     for(const layer of asset.layers)layerImages.push(decode(data((await go('render.preview',{assetId,layerId:layer.id})).data)))
     const p=new Set()
     for(const l of layerImages)for(let i=0;i<l.data.length/4;i++)if(l.data[i*4+3])p.add(color(l,i))
     palette=[...p].sort();assert.ok(palette.length<=256)
     await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
     assert.deepEqual(await native(go,assetId),original)
   }
   const {reviewed,protectedMask}=reviewedRegion(im,dir,c,layerImages)
   const input={w:im.w,h:im.h,data:Buffer.from(im.data)}
   const opts={palette:c.colors,reviewedMask:reviewed,protectedMask,maxIterations:5,maxEditsPerAttempt:8,minConsensus:7}
   const natural=createCriticSession(input,opts)
   const naturalFeedback=feedback(input,reviewed,protectedMask,c.colors,['isolated-color',...c.complaints],python)
   const actualAttempts=[]
   if(naturalFeedback.command){
     // Uncontrolled real artwork must not be altered solely to increase a proxy score.
     // The candidate is a separately validated proposal, not a production apply.
     const result=natural.attempt(naturalFeedback.command);actualAttempts.push(result)
   }
   const naturalBest=natural.snapshot()
   assert.equal(sha(await native(go,assetId)),sha(original))
   const [x,y]=c.control,i=y*im.w+x
   assert.ok(reviewed[i]&&!protectedMask[i])
   const old=color(im,i),replacement=c.colors.find(k=>k!==old);assert.ok(replacement)
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)assert.ok(reviewed[i+dy*im.w+dx]&&color(im,i+dy*im.w+dx)===old)
   // Exact known fault in a duplicate of actual art. It is NOT a naturally occurring art defect.
   const fork=(await go('asset.duplicate',{assetId,name:'Critic controlled fault '+c.name})).assetId
   await overlay(go,fork,'QA control · deliberately injected pixel',[{x,y,to:replacement}])
   const dirtyBytes=await native(go,fork),dirty=decode(dirtyBytes)
   assert.equal(color(dirty,i),replacement)
   const loop=createCriticSession(dirty,opts),iterations=[]
   let finalEdits=[]
   for(let step=0;step<5;step++){
    const snap=loop.snapshot(),critic=feedback(snap.raster,reviewed,protectedMask,c.colors,['isolated-color',...c.complaints],python)
    if(!critic.command){iterations.push({sourceSha256:critic.source.sha256,decision:'abstain',evidence:critic.evidence,abstentions:critic.abstentions});break}
    const r=loop.attempt(critic.command);iterations.push({sourceSha256:critic.source.sha256,command:critic.command,decision:r,evidence:critic.evidence,abstentions:critic.abstentions})
    if(!r.accepted)break
    finalEdits.push(...r.appliedEdits)
   }
   assert.equal(finalEdits.length,1);assert.deepEqual(finalEdits[0],{x,y,from:replacement,to:old})
   const best=loop.snapshot()
   assert.deepEqual(best.raster.data,im.data,'controlled fault restored exactly')
   const repair=await overlay(go,fork,'Critic correction · reversible',[...finalEdits])
   const corrected=await native(go,fork)
   assert.deepEqual(decode(corrected).data,im.data,'actual SDK correction restores every native pixel')
   const a=(await go('asset.inspect',{assetId})).asset,b=(await go('asset.inspect',{assetId:fork})).asset
   for(const prop of ['anchor','pivot','collision','tileSize','pixelScale','worldScale'])assert.deepEqual(b[prop],a[prop])
   await go('layer.update',{assetId:fork,layerId:repair,patch:{visible:false}})
   assert.deepEqual(await native(go,fork),dirtyBytes)
   await go('history.undo');assert.deepEqual(await native(go,fork),corrected)
   const port=(await go('project.export_file')).data
   const reopened=(await app.call('project.import_file',{data:port})).result.id
   assert.deepEqual(data((await app.call('render.preview',{projectId:reopened,assetId:fork})).result.data),corrected)
   assert.deepEqual(await native(go,assetId),original)
   const maskImage=bitmap(im.w,im.h)
   for(let k=0;k<reviewed.length;k++)if(reviewed[k]){maskImage.data[k*4]=0;maskImage.data[k*4+1]=200;maskImage.data[k*4+2]=180;maskImage.data[k*4+3]=255}
   writeFileSync(join(out,c.name+'-reviewed-region.png'),png(maskImage))
   writeFileSync(join(out,c.name+'-control-fault.png'),dirtyBytes)
   writeFileSync(join(out,c.name+'-control-restored.png'),corrected)
   writeFileSync(join(out,c.name+'-control-comparison-4x.png'),createProof(im,dirty,decode(corrected)))
   writeFileSync(join(out,c.name+'-controlled.spriteforge'),data(port))
   if(actualAttempts.some(r=>r.accepted))writeFileSync(join(out,c.name+'-unreviewed-proposal.png'),png(naturalBest.raster))
   results.push({name:c.name,sourcePngSha256:sha(original),sourceRgbaSha256:sha(im.data),reviewMaskSha256:sha(reviewed),reviewedPixels:reviewed.reduce((a,b)=>a+b,0),
     actualNative:{technicalScanEvidence:naturalFeedback.evidence,abstentions:naturalFeedback.abstentions,attempts:actualAttempts,sourcePreserved:true,priorArtScoreTenths:c.baselineScoreTenths,newArtScore:null,rewardUnits:0,notAppliedToProduction:true},
     control:{injected:{x,y,old,to:replacement},dirtyPngSha256:sha(dirtyBytes),restoredPngSha256:sha(corrected),restoredRgbaSha256:sha(decode(corrected).data),iterations,exactRecovery:true,sourcePreserved:true,hideCorrectionRevealsFault:true,undoExact:true,portableExact:true,rewardUnits:0}})
  }
  const report={schemaVersion:1,kind:'bounded-technical-critic-pilot',...(mode==='cross-category'?{scope:'Independent cross-category technical controls on existing native copper and linen assets; not blind ML holdout or visual quality improvement.'}:{}),automaticArtScore:false,automaticTraining:false,productionDefaultChanged:false,results}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await runPilot(resolve(process.argv[2]??'sample/critic-refinement/native'),process.env.SPRITEFORGE_TEST_PYTHON??'python3',process.argv[3]??'native')
