// This module is registered only through explicit startup configuration.
// No Python executable is launched at import time. No network, path or
// command arguments are accepted from clients. Native assets remain read-only.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { z, id, int } from '../../core/registry.js'
import { digest, findAsset } from '../../core/store.js'
import { check } from '../../core/raster.js'
import { anatomyOptions, anatomyResultSchema, prepareAnatomy, validateAnatomy } from './anatomy.js'

const worker = fileURLToPath(new URL('./worker.py', import.meta.url))
const maxPixels=1024*1024, maxSide=512, maxFrames=8, maxInput=6*1024*1024
const version=z.string().max(64).regex(/^[0-9A-Za-z.+-]+$/)
const healthSchema=z.strictObject({protocol:z.literal(1),backend:z.literal('opencv'),python:version,opencv:version,numpy:version})
const n=z.number().int().min(0).max(maxPixels*4)
const point=z.tuple([z.number().min(-maxSide).max(maxSide),z.number().min(-maxSide).max(maxSide)])
const rect=z.tuple([n,n,n,n])
const ratio=z.number().min(0).max(1).nullable()
const frameSchema=z.strictObject({index:int(0,239),rgbaSha256:z.string().regex(/^[0-9a-f]{64}$/),
  visible:n,opaque:n,partialAlpha:n,transparent:n,silhouettePixels:n,bounds:rect.nullable(),centroid:point.nullable(),baselineY:n.nullable(),
  components8:n,holes4:n,perimeterEdges:n,largestComponents:z.array(z.strictObject({bounds:rect,area:n,centroid:point})).max(12),
  leftRightSymmetryIoU:ratio,paletteColors:n,dominantColors:z.array(z.strictObject({color:z.string().regex(/^#[0-9a-f]{6}$/),pixels:n})).max(16)})
const reportSchema=z.strictObject({protocol:z.literal(1),backend:z.literal('opencv'),width:int(1,maxSide),height:int(1,maxSide),threshold:int(1,255),
  frames:z.array(frameSchema).min(1).max(maxFrames),comparisons:z.array(z.strictObject({from:int(0,239),to:int(0,239),silhouetteIoU:ratio,
    changedSilhouettePixels:n,centroidDelta:point.nullable(),baselineDelta:z.number().int().min(-maxSide).max(maxSide).nullable()})).max(maxFrames-1)})
const rgbTuple=z.tuple([int(0,255),int(0,255),int(0,255)])
const frameIndices=z.array(int(0,239)).min(1).max(maxFrames)
const phaseLabel=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/)
const contactTrack=z.strictObject({
  name:z.string().min(1).max(64),tolerance:z.number().min(0).max(64),colors:z.array(rgbTuple).min(1).max(16),
  samples:z.array(z.strictObject({index:int(0,239),sole:z.tuple([int(0,511),int(0,511)]).nullable(),
    world:z.tuple([z.number().min(-4096).max(4096),z.number().min(-4096).max(4096)]),anchor:point})).min(2).max(8),
})
const reviewOptions=z.discriminatedUnion('mode',[
  z.strictObject({mode:z.literal('grid'),scale:int(2,16),phaseX:int(0,15).default(0),phaseY:int(0,15).default(0)}),
  z.strictObject({mode:z.literal('palette'),approvedPalette:z.array(rgbTuple).min(1).max(256),loop:z.boolean().default(false)}),
  z.strictObject({mode:z.literal('motion'),loop:z.boolean().default(false),binaryAlpha:z.boolean().default(false),maxArtifactPixels:int(1,4).default(2),
    pivots:z.array(point.nullable()).min(1).max(8).optional(),contactTracks:z.array(contactTrack).max(4).optional(),
    phases:z.array(phaseLabel).min(2).max(8).optional()}),
  z.strictObject({mode:z.literal('terrain'),tileSize:int(8,128)}),
  anatomyOptions,
])
const reviewResult=z.strictObject({protocol:z.literal(1),backend:z.literal('opencv'),mode:z.enum(['grid','palette','motion','terrain']),
  width:int(1,maxSide),height:int(1,maxSide),
  sources:z.array(z.strictObject({index:int(0,239),rgbaSha256:z.string().regex(/^[0-9a-f]{64}$/)})).min(1).max(maxFrames),
  report:z.record(z.string(),z.json()),
})
const hex=z.string().regex(/^#[0-9a-f]{6}$/)
const pixel=z.tuple([int(0,511),int(0,511)])
const ordinal=int(0,7)
const sha=z.string().regex(/^[0-9a-f]{64}$/)
const gridStatus=z.enum(['exact-compatible','repair-review','abstain'])
const boundsSize=z.strictObject({x:n,y:n,width:n,height:n})
const gridReport=z.strictObject({
  status:gridStatus,scale:int(2,16),phaseX:int(0,15),phaseY:int(0,15),crop:boundsSize,nativeWidth:int(3,256),nativeHeight:int(3,256),
  informativeExactAnchorFrames:z.array(ordinal).max(8),latticeInference:z.literal(false),harmonicAmbiguityResolved:z.literal(false),
  frames:z.array(z.strictObject({index:ordinal,status:gridStatus,reasons:z.array(z.string().max(64)).max(4),visibleOutsideCrop:n,
    informativeExactAnchor:z.boolean(),nonUniformBlocks:n,unresolvedBlocks:n,changedPixelsAgainstCandidate:n.nullable(),alphaChangedPixelsAgainstCandidate:n.nullable(),
    visibleUnionPixels:n.nullable(),changedVisibleFraction:ratio,nativeRgbaSha256:sha.nullable(),
    blockExamples:z.array(z.strictObject({cell:pixel,majorityVotes:int(0,256),unresolved:z.boolean()})).max(8)})).min(1).max(8)
})
const paletteReport=z.strictObject({
  frames:z.array(z.strictObject({index:ordinal,visiblePixels:n,outOfPalettePixels:n,outOfPaletteColors:n,examples:z.array(z.strictObject({color:hex,pixels:n})).max(8)})).min(3).max(8),
  triples:z.array(z.strictObject({frames:z.tuple([ordinal,ordinal,ordinal]),opaqueColorExcursions:n,isolatedExcursions:n,isolatedSubtleOutOfPaletteCandidates:n,
    reviewExamples:z.array(z.strictObject({x:n,y:n,from:hex,middle:hex})).max(12)})).max(8),
  loop:z.boolean(),approvedPaletteColors:int(1,256),automaticCorrection:z.literal(false),interpretation:z.string().max(200),
})
const transition={from:int(0,239),to:int(0,239),coveredPixels:n,changedPixels:n,changedFraction:ratio}
const motionReport=z.strictObject({
  width:int(1,512),height:int(1,512),loop:z.boolean(),binaryAlphaPolicy:z.boolean(),
  frames:z.array(z.strictObject({index:int(0,239),visible:n,partialAlpha:n})).min(1).max(8),
  transitions:z.array(z.strictObject(transition)).max(7),
  boundary:z.strictObject({...transition,interiorMedian:ratio,interiorMAD:ratio,reviewThreshold:z.number().min(0).max(4).nullable(),outlierCandidate:z.boolean().nullable(),
    phaseComparison:z.strictObject({fromPhase:phaseLabel,toPhase:phaseLabel,status:z.enum(['measured','abstain']),
      samples:z.array(z.strictObject(transition)).max(3),
      reason:z.enum(['insufficient-independent-pair','empty-boundary']).nullable()}).optional()}).nullable(),
  temporal:z.strictObject({maxArtifactPixels:int(1,4),candidateCount:n,truncated:z.boolean(),
    frames:z.array(z.strictObject({index:int(0,239),candidateCount:n,examinedSmallChanges:int(0,256),eligibleSmallChanges:n,truncated:z.boolean(),
      examples:z.array(z.strictObject({index:int(0,239),kind:z.enum(['transient-addition','transient-removal','transient-partial-alpha']),pixels:int(1,4),bounds:rect,
        coordinates:z.array(pixel).min(1).max(4),stableRingPixels:n})).max(12)})).max(8)}),
  pivot:z.strictObject({reference:point.nullable(),changedCount:int(0,8),unknownCount:int(0,8),samples:z.array(z.strictObject({index:int(0,239),pivot:point.nullable(),
    delta:z.tuple([z.number().min(-1024).max(1024),z.number().min(-1024).max(1024)]).nullable()})).max(8)}).nullable(),
  contacts:z.array(z.strictObject({name:z.string().min(1).max(64),tolerance:z.number().min(0).max(64),observed:int(0,8),unknown:int(0,8),
    status:z.enum(['unknown','partial','measured']),maxWorldDrift:z.number().min(0).max(15000).nullable(),worstIndex:int(0,239).nullable(),exceedsTolerance:z.boolean().nullable(),
    samples:z.array(z.strictObject({index:int(0,239),sole:pixel.nullable(),worldSole:z.tuple([z.number().min(-5120).max(5120),z.number().min(-5120).max(5120)]).nullable(),
      reason:z.string().max(80).nullable()})).min(2).max(8)})).max(4),
  visualReview:z.literal('Human Review Required')
})
const terrainReport=z.strictObject({width:int(1,512),height:int(1,512),tileSize:int(8,128),cols:int(2,64),rows:int(2,64),scope:z.string().max(120),
  repetition:z.strictObject({opaqueCells:n,informativeCells:n,lowContrastCells:n,offsets:z.array(z.strictObject({offsetTiles:z.tuple([int(0,4),int(0,4)]),opaquePairs:n,
    informativePairs:n,exactPairs:n,informativeExactPairs:n,exactFraction:ratio,patternPairs:n,patternFraction:ratio,patternFractionOfOpaquePairs:ratio,nearNonExactPairs:n})).max(6)}),
  gridEdgeCandidates:z.strictObject({segmentsChecked:n,segmentsSkipped:n,candidateSegments:n,examples:z.array(z.strictObject({axis:z.enum(['vertical','horizontal']),cell:pixel,
    gridPixel:n,alongPixel:n,sampledPixels:n,excessFraction:ratio,meanJump:z.number().min(0).max(255),localMeanJump:z.number().min(0).max(255),
    meanExcess:z.number().min(-255).max(255)})).max(12)})
})
const reportForMode={grid:gridReport,palette:paletteReport,motion:motionReport,terrain:terrainReport}
function validateReview(report,options,frames,width,height){
  const value=reportForMode[options.mode].safeParse(report)
  check(value.success,'Python worker returned an invalid review report','PYTHON_ERROR')
  const r=value.data
  if(options.mode==='grid'){
    check(r.scale===options.scale&&r.phaseX===options.phaseX&&r.phaseY===options.phaseY&&r.nativeWidth===Math.floor((width-options.phaseX)/options.scale)&&r.nativeHeight===Math.floor((height-options.phaseY)/options.scale)&&r.frames.length===frames.length&&r.frames.every((x,i)=>x.index===i)&&r.informativeExactAnchorFrames.every(i=>i<frames.length),'Invalid grid review identity','PYTHON_ERROR')
  }else if(options.mode==='palette'){
    check(r.loop===options.loop&&r.approvedPaletteColors===options.approvedPalette.length&&r.frames.length===frames.length&&r.frames.every((x,i)=>x.index===i&&x.visiblePixels<=width*height&&x.outOfPalettePixels<=x.visiblePixels)&&r.triples.every(x=>x.frames.every(i=>i<frames.length)),'Invalid palette review identity','PYTHON_ERROR')
  }else if(options.mode==='motion'){
    const known=new Set(frames.map(f=>f.index))
    if(options.phases){
      const p=r.boundary?.phaseComparison, phases=options.phases
      const expected=[], used=new Set([0,frames.length-1])
      for(let i=1;i<frames.length-2;i++){
        if(phases[i]!==phases.at(-1)||phases[i+1]!==phases[0]||used.has(i)||used.has(i+1)||
          !r.frames[i]?.visible||!r.frames[i+1]?.visible||!r.transitions[i])continue
        expected.push(r.transitions[i]);used.add(i);used.add(i+1)
      }
      const reason=r.boundary?.changedFraction===null?'empty-boundary':expected.length?'null':'insufficient-independent-pair'
      check(p&&r.transitions.length===frames.length-1&&r.transitions.every((t,i)=>t.from===frames[i].index&&t.to===frames[i+1].index)&&
        r.boundary.from===frames.at(-1).index&&r.boundary.to===frames[0].index&&p.reason===(reason==='null'?null:reason)&&
        p.fromPhase===phases.at(-1)&&p.toPhase===phases[0]&&
        JSON.stringify(p.samples)===JSON.stringify(expected)&&
        (p.status==='measured'?(p.reason===null&&p.samples.length>0&&r.boundary.interiorMedian!==null&&r.boundary.outlierCandidate!==null)
          :(p.reason!==null&&['interiorMedian','interiorMAD','reviewThreshold','outlierCandidate'].every(k=>r.boundary[k]===null))),
        'Invalid phase comparison identity','PYTHON_ERROR')
    }else check(!r.boundary?.phaseComparison,'Unexpected phase comparison','PYTHON_ERROR')
    check(r.width===width&&r.height===height&&r.loop===options.loop&&r.binaryAlphaPolicy===options.binaryAlpha&&r.frames.length===frames.length&&r.frames.every((x,i)=>x.index===frames[i].index&&x.visible<=width*height&&x.partialAlpha<=x.visible)&&r.temporal.frames.every(x=>known.has(x.index)&&x.examples.every(ex=>ex.index===x.index&&ex.coordinates.every(([x,y])=>x<width&&y<height)))&&r.contacts.length===(options.contactTracks?.length??0),'Invalid motion review identity','PYTHON_ERROR')
  }else check(r.width===width&&r.height===height&&r.tileSize===options.tileSize&&r.cols===width/options.tileSize&&r.rows===height/options.tileSize,'Invalid terrain review identity','PYTHON_ERROR')
  return r
}
function sourceFrames(c,a,indices,layerId){
  check(a.width<=maxSide&&a.height<=maxSide&&a.width*a.height*indices.length<=maxPixels,'Choose at most 8 frames, 512 pixels per side, and 1 megapixel total')
  check(new Set(indices).size===indices.length&&indices.every(i=>i<a.frames.length),'Choose distinct existing frame indices')
  // An explicit layer is rendered in native frame coordinates, including
  // transforms and its mask, isolated from other layers. The standard
  // renderer intentionally ignores layer visibility/opacity for isolation.
  if(layerId!==undefined)check(a.layers.some(l=>l.id===layerId),'Choose an existing analysis layer')
  return indices.map(index=>{const b=c.store.render(a,index,layerId);return {index,rgba:b.data.toString('base64'),sha256:digest(b.data)}})
}
function environment(){
  const out={}
  for(const [key,value] of Object.entries(process.env))if(['PATH','SYSTEMROOT','WINDIR','TEMP','TMP','LANG','LC_ALL'].includes(key.toUpperCase()))out[key]=value
  // Bound native library parallelism; avoid inheriting model/provider secrets.
  return {...out,OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1',MKL_NUM_THREADS:'1'}
}
function invoke(request,schema){
  const input=Buffer.from(JSON.stringify(request))
  check(input.length<=maxInput,'Python analysis input budget exceeded')
  const executable=process.env.SPRITEFORGE_PYTHON_EXECUTABLE || (process.platform==='win32'?'python':'python3')
  const result=spawnSync(executable,['-I','-B','-u',worker],{input,env:environment(),encoding:'utf8',timeout:5000,maxBuffer:request.command==='anatomy'?262144:65536,windowsHide:true,shell:false,killSignal:'SIGKILL'})
  if(result.error?.code==='ENOENT'||result.status===3)
    check(false,'Optional Python interpreter or OpenCV dependencies are missing. Follow docs/PYTHON-ANALYSIS.az.md.','PYTHON_UNAVAILABLE')
  if(result.error?.code==='ETIMEDOUT')check(false,'Python analysis exceeded the 5-second budget. Use fewer/smaller frames.','PYTHON_TIMEOUT')
  check(!result.error&&result.status===0,'Optional Python analysis failed safely. Check the configured interpreter and dependencies.','PYTHON_ERROR')
  let parsed
  try{parsed=JSON.parse(result.stdout)}catch{check(false,'Python worker returned an invalid response','PYTHON_ERROR')}
  const valid=schema.safeParse(parsed)
  check(valid.success,'Python worker returned an invalid response','PYTHON_ERROR')
  return valid.data
}
export default function registerPythonAnalysis({register}){
  register('python_analysis.health','Check optional local Python/OpenCV interpreter and dependencies. Does not install software or send data.',{}, {},()=>{
    try{return {available:true,...invoke({command:'health'},healthSchema),limits:{maxSide,maxFrames,maxPixels,timeoutMs:5000}}}
    catch(error){return {available:false,code:error.code||'PYTHON_ERROR',message:error.message}}
  },'read')
  register('python_analysis.inspect','Inspect selected native asset frames locally with Python/OpenCV: contour components, holes, exact colors, silhouette symmetry and relative frame drift. Optional layerId isolates a native layer with frame placement and mask; visibility/opacity are ignored in this scope. Read-only; no automatic artistic approval.',{
    assetId:id,layerId:id.optional(),frames:z.array(int(0,239)).min(1).max(maxFrames).default([0]),alphaThreshold:int(1,255).default(128),
  },{assetId:'cottage',frames:[0]},(c,o)=>{
    const a=findAsset(c.p,o.assetId)
    const frames=sourceFrames(c,a,o.frames,o.layerId)
    const report=invoke({command:'inspect',width:a.width,height:a.height,threshold:o.alphaThreshold,frames},reportSchema)
    check(report.width===a.width&&report.height===a.height&&report.threshold===o.alphaThreshold&&report.frames.length===frames.length&&
      report.frames.every((frame,i)=>frame.index===frames[i].index&&frame.rgbaSha256===frames[i].sha256&&frame.visible+frame.transparent===a.width*a.height&&frame.opaque+frame.partialAlpha===frame.visible)&&
      report.comparisons.length===frames.length-1&&report.comparisons.every((pair,i)=>pair.from===frames[0].index&&pair.to===frames[i+1].index),'Python report does not match native source','PYTHON_ERROR')
    return {assetId:a.id,assetVersion:a.version,...(o.layerId?{layerId:o.layerId,scope:'isolated-layer'}:{}),analysis:report,visualReview:'Human Review Required',
      note:'Pixel evidence only. Frame shifts can be intentional; this is not semantic segmentation or automatic animation repair.'}
  },'read')
  register('python_analysis.review','Optional local raster evidence: review a declared shared pixel lattice, palette excursions, temporal contour and contact candidates, aligned terrain repetition, or authored skeleton/native anatomy evidence. Optional layerId isolates a native layer with frame placement and mask; visibility/opacity are ignored in this scope. Read-only; never applies corrections.',{
    assetId:id,layerId:id.optional(),frames:frameIndices.default([0]),options:reviewOptions,
  },{assetId:'cottage',frames:[0],options:{mode:'motion'}},(c,o)=>{
    const a=findAsset(c.p,o.assetId), opts=o.options
    if(opts.mode==='anatomy'){
      const {request,selection}=prepareAnatomy(c,a,o)
      const analysis=validateAnatomy(invoke(request,anatomyResultSchema),request)
      return {assetId:a.id,assetVersion:a.version,scope:request.scope,...(selection?{clip:selection}:{}),analysis,
        visualReview:'Human Review Required',
        note:'Declared skeletal and isolated pixel evidence only. Candidate distances are not artistic defects; occlusion and blend ambiguity remain unknown. IK target residual is not inferred ground contact. No changes applied.'}
    }
    if(opts.mode==='grid')check(opts.phaseX<opts.scale&&opts.phaseY<opts.scale&&Math.floor((a.width-opts.phaseX)/opts.scale)>=3&&Math.floor((a.height-opts.phaseY)/opts.scale)>=3,'Grid phase and complete cell dimensions are invalid')
    if(opts.mode==='terrain')check(o.frames.length===1&&a.width%opts.tileSize===0&&a.height%opts.tileSize===0&&Math.min(a.width,a.height)>=2*opts.tileSize,'Terrain requires one raster with at least two complete aligned cells per side')
    if(opts.mode==='palette')check(o.frames.length>=3&&new Set(opts.approvedPalette.map(x=>x.join(','))).size===opts.approvedPalette.length,'Palette review requires at least three ordered frames and a unique approved palette')
    if(opts.mode==='motion'&&opts.phases)check(opts.loop&&opts.phases.length===o.frames.length,'Phase comparison needs one phase per frame of a complete looping clip')
    if(opts.mode==='motion'&&opts.pivots)check(opts.pivots.length===o.frames.length,'One pivot per chosen frame is required')
    const frames=sourceFrames(c,a,o.frames,o.layerId)
    const analysis=invoke({command:'review',width:a.width,height:a.height,frames,options:opts},reviewResult)
    check(analysis.mode===opts.mode&&analysis.width===a.width&&analysis.height===a.height&&analysis.sources.length===frames.length&&analysis.sources.every((f,i)=>f.index===frames[i].index&&f.rgbaSha256===frames[i].sha256),'Python report does not match native source','PYTHON_ERROR')
    analysis.report=validateReview(analysis.report,opts,frames,a.width,a.height)
    return {assetId:a.id,assetVersion:a.version,...(o.layerId?{layerId:o.layerId,scope:'isolated-layer'}:{}),analysis,visualReview:'Human Review Required',note:'Review evidence only; no artwork, pixel, or project changes. Frame ordinals in grid/palette reports map to sources in order.'}
  },'read')
}
