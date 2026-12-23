import {asset,id,register,tools,z} from './registry.js'
import {uid} from './store.js'
import {check,decode} from './raster.js'
import {visionCapabilities,invokeVision} from './vision-provider-adapters.js'

// Reuse the exact existing local review contract for model proposals. Provider
// output is never interpreted as a tool call or dispatched to any other tool.
const localParts=tools.get('reference_vision.review').schema.shape.parts
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const providerShape={...asset,layerId:id,mode:z.enum(['auto','connected','color-family']).default('color-family'),
 packetFingerprint:stamp,provider:z.enum(['openai','openai-compatible']),model:z.string().min(1).max(128),
 destinationHost:z.string().min(1).max(255),confirm:z.literal(true),
 omitProtected:z.boolean().default(false),refineContours:z.boolean().default(false)}
const proposalBase={packetFingerprint:stamp,parts:localParts}
const initialProposal=z.strictObject(proposalBase)
const correctionProposal=z.strictObject({...proposalBase,reviewFingerprint:stamp})
const sample={assetId:'reference',layerId:'artwork',packetFingerprint:'0'.repeat(64),provider:'openai',model:'configured-model',
 destinationHost:'api.openai.com',confirm:true}
const exampleParts=tools.get('reference_vision.review').info.inputSchema.examples[0].parts
const initialPrompt='Review this one sprite evidence packet. Identify only clearly supported visible component candidates; leave uncertain artwork unassigned. Use only packet region IDs and/or ordered native rectangular or polygon geometry add/subtract operations. Rectangles use native pixel-edge x,y,width,height, half-open; polygons test pixel centers with 3–32 vertices. Never include marked protected, overlapping, partial-alpha or obscured pixels; no invented pixels. Propose 2–6 disjoint named parts, each nonempty, preserving an unassigned remainder. Material hints are uncertain; use unknown unless clearly supported. Return exactly one JSON object {"packetFingerprint":"<same packetFingerprint>","parts":[{"name":"part name","materialHint":"unknown","regionIds":["region-id"],"geometry":[{"shape":"rect","op":"add","x":0,"y":0,"width":1,"height":1}]}]} with only relevant regionIds and/or geometry fields. No prose, markdown, tool calls, external actions or approval. Caller validates locally before saving.'

register('reference_vision.provider_list',
 'Show the startup-configured vision analysis provider, destination host, model and request limits. No request or credential disclosure.',
 {},{},()=>{
  const cap=visionCapabilities()
  return {providers:cap.provider?[cap]:[],enabled:cap.enabled,...(cap.reason?{reason:cap.reason}:{})}
 },'read')
function asyncOnly(){check(false,'Requires the asynchronous execute entry point','INVALID_ARGUMENT')}
register('reference_vision.suggest',
 'Explicit one-time external vision proposal request: confirm:true, current version, exact packet fingerprint and configured provider/model/destination host required. Sends only current evidence PNG and bounded coordinate metadata. Locally validates the reply; never applies, trains or writes project state.',
 providerShape,sample,asyncOnly,'external-read')
register('reference_vision.revise',
 'Explicit one-time external correction request for an exact previous local review. Confirm:true and current version/packet/review fingerprint/provider/model/destination required. Sends only current correction evidence PNG and bounded review metadata. One request, no automatic follow-up or apply.',
 {...providerShape,parts:localParts,reviewFingerprint:stamp},
 {...sample,parts:exampleParts,reviewFingerprint:'0'.repeat(64)},asyncOnly,'external-read')

const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
const regionMeta=r=>pick(r,['number','id','pixels','bounds','protectedPixels'])
const packetMetadata=p=>({
 ...pick(p,['packetFingerprint','width','height','layout','allowedMaterials','unsafePixels','regionOmittedPixels','guardMeaning','coordinateMeaning']),
 regions:p.regions.map(regionMeta),
})
function correctionMetadata(p){
 return {...packetMetadata(p),...pick(p,['reviewFingerprint','diagnosis','legend','omitProtected','refineContours','refinement']),
  proposal:p.proposal,parts:p.parts.map(part=>pick(part,['name','pixels','bounds','materialHint','omittedTransparentPixels','omittedProtectedPixels','contourAddedPixels']))}
}
function packetArgs(o){return pick(o,['projectId','expectedVersion','assetId','layerId','mode'])}
function reviewArgs(o,parts){return {...packetArgs(o),packetFingerprint:o.packetFingerprint,omitProtected:o.omitProtected,refineContours:o.refineContours,parts}}
const localError=r=>Object.assign(new Error(r.error?.message||'Local evidence validation failed'),{code:r.error?.code||'INVALID_ARGUMENT'})
// Only locally produced validation messages (e.g. overlap coordinates) are
// returned. Provider exceptions are adapter-sanitized or replaced with a
// constant message. Nothing is recorded to the project audit for this effect.
const safeDiagnostic=e=>({code:typeof e.code==='string'?e.code:'INVALID_ARGUMENT',
 message:String(e.message||'Local proposal validation failed').replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,6000)})
const allowedProviderErrors=new Set(['UNAVAILABLE','INVALID_ARGUMENT','PROVIDER_ERROR','PROVIDER_TIMEOUT','PROVIDER_INCOMPLETE','PROVIDER_REFUSAL','PROVIDER_INVALID_JSON'])
const providerMessage={
 UNAVAILABLE:'Vision provider or model is not configured',INVALID_ARGUMENT:'Vision evidence or request exceeds supported limits',
 PROVIDER_ERROR:'Vision provider request failed',PROVIDER_TIMEOUT:'Vision provider request timed out',
 PROVIDER_INCOMPLETE:'Vision provider did not complete the response',PROVIDER_REFUSAL:'Vision provider refused the request',
 PROVIDER_INVALID_JSON:'Vision provider returned invalid proposal JSON'}
// Compare exact native part coverage, not inferred semantic correctness.
// The previous correction packet exposes binary mask cells; the new local
// review exposes isolated opaque part cells of the same canvas size.
export function visionRevisionDelta(previous,next,priorParts,nextParts){
 const {width:w,height:h}=previous
 const owner=(packet,kind)=>{
  const image=decode(Buffer.from(packet.data,'base64'),2048),labels=new Int16Array(w*h).fill(-1)
  const cells=packet.layout.cells.filter(cell=>cell.kind===kind)
  check(cells.length===priorParts.length,'Revision evidence part count changed')
  for(const [index,cell] of cells.entries()){
   check(cell.name===priorParts[index].name&&cell.width===w&&cell.height===h&&cell.x>=0&&cell.y>=0&&
    cell.x+w<=image.w&&cell.y+h<=image.h,'Revision evidence cell is not a matching native part')
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=image.data[((cell.y+y)*image.w+cell.x+x)*4+3]
    check(a===0||a===255,'Revision evidence mask is not binary')
    if(a){const i=y*w+x;check(labels[i]<0,'Revision evidence overlaps');labels[i]=index}
   }
  }
  return labels
 }
 const before=owner(previous,'mask'),after=owner(next,'part')
 const delta={addedPixels:0,removedPixels:0,reassignedPixels:0,unchangedSelectedPixels:0,
  materialHintChanges:priorParts.filter((p,i)=>(p.materialHint??'unknown')!==(nextParts[i].materialHint??'unknown')).length,
  parts:priorParts.map(p=>({name:p.name,addedPixels:0,removedPixels:0}))}
 for(let i=0;i<before.length;i++){
  const a=before[i],b=after[i]
  if(a===b){if(a>=0)delta.unchangedSelectedPixels++;continue}
  if(a>=0)delta.parts[a].removedPixels++
  if(b>=0)delta.parts[b].addedPixels++
  if(a<0)delta.addedPixels++
  else if(b<0)delta.removedPixels++
  else delta.reassignedPixels++
 }
 return delta
}
export async function executeVisionProvider(engine,name,args,actor='cli'){
 let response={ok:false,operationId:uid(),projectId:typeof args?.projectId==='string'?args.projectId:'woodland',tool:name}
 let stage='local'
 try{
  const tool=tools.get(name),parsed=tool.schema.safeParse(args)
  check(parsed.success,'Invalid vision provider request arguments','VALIDATION')
  const o=parsed.data;response.projectId=o.projectId
  check(o.expectedVersion!==undefined,'Refresh the project and confirm the current evidence before sending','CONFLICT')
  const cap=visionCapabilities()
  check(cap.enabled&&cap.provider===o.provider&&cap.model===o.model&&cap.destinationHost===o.destinationHost,
   'Vision provider, model or destination no longer matches startup configuration','UNAVAILABLE')
  const revise=name==='reference_vision.revise'
  check(revise||name==='reference_vision.suggest','Unknown asynchronous vision provider action')
  // Engine.call performs a bounded local read transaction that is fully closed
  // before we await the provider. No transaction or lock spans network I/O.
  const local=revise?engine.call('reference_vision.correction_packet',{...reviewArgs(o,o.parts),fingerprint:o.reviewFingerprint},actor):
   engine.call('reference_vision.packet',packetArgs(o),actor)
  if(!local.ok)throw localError(local)
  const packet=local.result
  check(packet.packetFingerprint===o.packetFingerprint,'The vision packet changed; generate a new packet','CONFLICT')
  if(revise)check(packet.reviewFingerprint===o.reviewFingerprint,'The prior review changed; review again','CONFLICT')
  const metadata=revise?correctionMetadata(packet):packetMetadata(packet)
  stage='provider'
  const remote=await invokeVision({kind:revise?'correction':'initial',provider:o.provider,model:o.model,
   pngBase64:packet.data,prompt:revise?packet.prompt:initialPrompt,metadata})
  stage='local'
  // Discard stale responses even when provider returned valid JSON. Never
  // retry or replay a remote request after an intervening local change.
  check(engine.store.row(o.projectId).version===o.expectedVersion,'Project changed while waiting for vision response; response discarded','CONFLICT')
  const proposal=(revise?correctionProposal:initialProposal).safeParse(remote.proposal)
  check(proposal.success,'Vision provider returned invalid proposal JSON','PROVIDER_INVALID_JSON')
  check(proposal.data.packetFingerprint===o.packetFingerprint&&(!revise||proposal.data.reviewFingerprint===o.reviewFingerprint),
   'Vision proposal does not match the reviewed evidence','PROVIDER_INVALID_JSON')
  const resultBase={provider:o.provider,model:o.model,destinationHost:o.destinationHost,proposal:proposal.data,
   ...(remote.usage?{usage:remote.usage}:{})}
  if(revise&&(proposal.data.parts.length!==o.parts.length||o.parts.some((p,i)=>p.name!==proposal.data.parts[i].name))){
   return {...response,ok:true,version:o.expectedVersion,result:{...resultBase,status:'invalid',validated:false,
    diagnostic:{code:'INVALID_ARGUMENT',message:'Revision must preserve the exact named part list and order; no rename, addition or deletion.'},
    reviewedVersion:o.expectedVersion,packetFingerprint:o.packetFingerprint}}
  }
  const checked=engine.call('reference_vision.review',reviewArgs(o,proposal.data.parts),actor)
  if(!checked.ok){
   if(checked.error?.code==='CONFLICT')throw localError(checked)
   return {...response,ok:true,version:o.expectedVersion,result:{...resultBase,status:'invalid',validated:false,
    diagnostic:safeDiagnostic(localError(checked)),reviewedVersion:o.expectedVersion,packetFingerprint:o.packetFingerprint}}
  }
  const revisionDelta=revise?visionRevisionDelta(packet,checked.result,o.parts,proposal.data.parts):null
  return {...response,ok:true,version:checked.version,result:{...resultBase,status:'ready',validated:true,...checked.result,...(revisionDelta?{revisionDelta}:{})}}
 }catch(error){
  const code=stage==='provider'?(allowedProviderErrors.has(error?.code)?error.code:'PROVIDER_ERROR'):error?.code||'INVALID_ARGUMENT'
  const message=stage==='provider'?providerMessage[code]:safeDiagnostic(error).message
  return {...response,error:{code,message}}
 }
}
