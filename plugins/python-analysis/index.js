// This module is registered only through explicit startup configuration.
// No Python executable is launched at import time. No network, path or
// command arguments are accepted from clients. Native assets remain read-only.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { z, id, int } from '../../core/registry.js'
import { digest, findAsset } from '../../core/store.js'
import { check } from '../../core/raster.js'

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
  const result=spawnSync(executable,['-I','-B','-u',worker],{input,env:environment(),encoding:'utf8',timeout:5000,maxBuffer:65536,windowsHide:true,shell:false,killSignal:'SIGKILL'})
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
  register('python_analysis.inspect','Inspect selected native asset frames locally with Python/OpenCV: contour components, holes, exact colors, silhouette symmetry and relative frame drift. Read-only; no automatic artistic approval.',{
    assetId:id,frames:z.array(int(0,239)).min(1).max(maxFrames).default([0]),alphaThreshold:int(1,255).default(128),
  },{assetId:'cottage',frames:[0]},(c,o)=>{
    const a=findAsset(c.p,o.assetId)
    check(a.width<=maxSide&&a.height<=maxSide&&a.width*a.height*o.frames.length<=maxPixels,'Choose at most 8 frames, 512 pixels per side, and 1 megapixel total')
    check(new Set(o.frames).size===o.frames.length&&o.frames.every(i=>i<a.frames.length),'Choose distinct existing frame indices')
    const frames=o.frames.map(index=>{const b=c.store.render(a,index);return {index,rgba:b.data.toString('base64'),sha256:digest(b.data)}})
    const report=invoke({command:'inspect',width:a.width,height:a.height,threshold:o.alphaThreshold,frames},reportSchema)
    check(report.width===a.width&&report.height===a.height&&report.threshold===o.alphaThreshold&&report.frames.length===frames.length&&
      report.frames.every((frame,i)=>frame.index===frames[i].index&&frame.rgbaSha256===frames[i].sha256&&frame.visible+frame.transparent===a.width*a.height&&frame.opaque+frame.partialAlpha===frame.visible)&&
      report.comparisons.length===frames.length-1&&report.comparisons.every((pair,i)=>pair.from===frames[0].index&&pair.to===frames[i+1].index),'Python report does not match native source','PYTHON_ERROR')
    return {assetId:a.id,assetVersion:a.version,analysis:report,visualReview:'Human Review Required',
      note:'Pixel evidence only. Frame shifts can be intentional; this is not semantic segmentation or automatic animation repair.'}
  },'read')
}
