// Additive read-only evidence. The engine is the authority for authored joints,
// placement, masks and draw order; Python measures the resulting native pixels.
// No body type, bone meaning or visibility is inferred from the part's name.
import { z, id, int } from '../../core/registry.js'
import { clipOrder, clipSettings } from '../../core/clips.js'
import { framePlacements } from '../../core/layer-placement.js'
import { solveSkeleton, skeletonContacts } from '../../core/skeleton.js'
import { digest } from '../../core/store.js'
import { check } from '../../core/raster.js'

const coord = z.number().min(-1000000).max(1000000)
const xy = z.tuple([coord, coord])
const distance = z.number().min(0).max(3000000)
const quantity = int(0, 8388608)
const hash = z.string().regex(/^[a-f0-9]{64}$/)
const role = z.string().trim().min(1).max(64)
const partInput = z.strictObject({
  boneId: id.optional(), layerIds: z.array(id).min(1).max(8).optional(),
  role: role.optional(), minPixels: int(1, 262144).default(1),
  jointTolerance: z.number().min(0).max(16).default(2),
})
const proportionCheck = z.strictObject({
  name:role,numerator:z.tuple([id,id]),denominator:z.tuple([id,id]),
  min:z.number().min(0).max(1000),max:z.number().min(0).max(1000),
})
export const anatomyOptions = z.strictObject({
  mode: z.literal('anatomy'),
  clip: z.strictObject({tag:z.string().trim().min(1).max(96),start:int(0,239).default(0),count:int(1,8).default(8)}).optional(),
  parts: z.array(partInput).min(1).max(32).optional(),
  lengthTolerance: z.number().min(0).max(1).default(.25),
  connectionTolerance: z.number().min(0).max(16).default(2),
  contactTolerance: z.number().min(0).max(16).default(1.5),
  proportionProfile:role.optional(),
  proportions:z.array(proportionCheck).min(1).max(16).optional(),
})
const source = z.strictObject({index:int(0,239),rgbaSha256:hash})
const bone = z.strictObject({boneId:id,parentId:id.nullable(),point:xy,
  restLength:distance.nullable(),posedLength:distance.nullable(),relativeDelta:z.number().min(0).max(1e16).nullable(),candidate:z.boolean()})
const evidence = z.strictObject({layerId:id,rgbaSha256:hash})
const partState = z.enum(['visible','partly-occluded','occluded','hidden','empty-source','placed-empty','ambiguous-visibility'])
const part = z.strictObject({
  role,boneId:id.nullable(),layers:z.array(evidence).min(1).max(8),alphaSha256:hash,
  sourcePixels:quantity,placedPixels:quantity,visiblePixels:quantity.nullable(),
  state:partState,components8:quantity,nearestJointDistance:distance.nullable(),
  issues:z.array(z.enum(['empty-source','placed-empty','below-minimum','joint-detached-candidate'])).max(4),
})
const connection = z.strictObject({child:role,parent:role,distance:distance.nullable(),
  candidate:z.boolean().nullable()})
const contact = z.strictObject({chainId:id,endBoneId:id,target:xy,actual:xy,error:distance,
  candidate:z.boolean(),endPartDistance:distance.nullable()})
const proportionResult=z.strictObject({
  name:role,checks:z.array(proportionCheck.extend({
    numeratorLength:distance,denominatorLength:distance,
    ratio:z.number().min(0).max(1e16).nullable(),
    status:z.enum(['within-range','outside-range','unknown']),candidate:z.boolean().nullable()
  })).min(1).max(16),candidateCount:int(0,16),
})
export const anatomyResultSchema = z.strictObject({
  protocol:z.literal(1),backend:z.literal('opencv'),mode:z.literal('anatomy'),
  width:int(1,512),height:int(1,512),sources:z.array(source).min(1).max(8),
  report:z.strictObject({
    scope:z.enum(['skeletal-pixel','declared-pixel-parts']),
    frames:z.array(z.strictObject({
      index:int(0,239),position:int(0,239),durationMs:int(1,60000),
      bones:z.array(bone).max(128),parts:z.array(part).min(1).max(32),
      connections:z.array(connection).max(32),contacts:z.array(contact).max(64),
      candidateCount:quantity,
    })).min(1).max(8),
    candidateCount:quantity,
    visualReview:z.literal('Human Review Required'),
    semanticRecognition:z.literal(false),
    groundContactInferred:z.literal(false),
    proportionProfile:proportionResult.optional(),
  }),
})
function visibleCount(image) {
  let n=0
  for(let i=3;i<image.data.length;i+=4)if(image.data[i])n++
  return n
}
function selectParts(a, options) {
  const bones=new Set(a.skeleton?.bones.map(b=>b.id)??[])
  const bindings=a.skeleton?.bindings??[]
  const defaults=[...new Set(bindings.map(b=>b.boneId))].map(boneId=>({boneId,minPixels:1,jointTolerance:2}))
  const selected=options.parts??defaults
  check(selected.length>0&&selected.length<=32,'Choose explicit anatomy part layers or an asset with bound skeleton layers (at most 32 parts)')
  const allLayers=new Set(a.layers.map(l=>l.id)), roles=new Set(), usedBones=new Set(), usedLayers=new Set()
  return selected.map(p=>{
    const name=p.role??p.boneId
    check(name&&!roles.has(name),'Choose a unique name for each anatomy role')
    roles.add(name)
    if(p.boneId) {
      check(bones.has(p.boneId)&&!usedBones.has(p.boneId),'Choose distinct existing anatomy bones')
      usedBones.add(p.boneId)
    } else check(p.role&&p.layerIds,'An anatomy part without a bone needs an explicit role and layer IDs')
    const layers=p.layerIds??bindings.filter(b=>b.boneId===p.boneId).map(b=>b.layerId)
    check(layers.length>0&&layers.length<=8,'Choose 1–8 existing layers per anatomy role')
    for(const layerId of layers){
      check(allLayers.has(layerId)&&!usedLayers.has(layerId),'Each anatomy layer must exist and belong to only one role')
      usedLayers.add(layerId)
      if(p.boneId)check(bindings.some(b=>b.layerId===layerId&&b.boneId===p.boneId),'A skeletal part layer must be bound to its declared bone')
    }
    return {role:name,boneId:p.boneId??null,layerIds:layers,minPixels:p.minPixels,jointTolerance:p.jointTolerance}
  })
}
function measureFrame(store, a, index, position, definitions, rest, spend) {
  const f=a.frames[index], pixels=a.width*a.height
  const placements=framePlacements(a,f)
  const wanted=new Set(definitions.flatMap(p=>p.layerIds))
  const composite=store.render(a,index)
  const owner=new Int32Array(pixels).fill(-1)
  const found=new Map()
  let exact=true
  // Only ordinary fully opaque normal layers have unambiguous topmost ownership.
  // Preserve isolated native masks even when visibility is ambiguous.
  for(let j=placements.length-1;j>=0;j--){
    const {layer,over}=placements[j], active=layer.visible&&layer.opacity*(over.opacity??1)>0
    if(!active&&!wanted.has(layer.id))continue
    spend(pixels)
    const image=store.render(a,index,layer.id)
    if(active&&(layer.opacity*(over.opacity??1)!==1||layer.blend!=='normal'))exact=false
    for(let i=0;i<pixels;i++){
      const alpha=image.data[i*4+3]
      if(!active||!alpha)continue
      if(alpha!==255)exact=false
      if(owner[i]===-1){
        owner[i]=j
        if(image.data.readUInt32LE(i*4)!==composite.data.readUInt32LE(i*4))exact=false
      }
    }
    if(wanted.has(layer.id))found.set(layer.id,{j,active,image,sourcePixels:visibleCount(store.layerPixels(a,layer,over))})
  }
  for(let i=0;i<pixels;i++)if((owner[i]>=0?255:0)!==composite.data[4*i+3])exact=false
  const parts=definitions.map(p=>{
    const layers=p.layerIds.map(layerId=>({layerId,...found.get(layerId)}))
    const owners=new Set(layers.map(l=>l.j))
    const mask=Buffer.alloc(pixels)
    let visible=0
    for(let i=0;i<pixels;i++){
      if(layers.some(l=>l.image.data[4*i+3]))mask[i]=1
      if(owners.has(owner[i]))visible++
    }
    return {role:p.role,boneId:p.boneId,minPixels:p.minPixels,jointTolerance:p.jointTolerance,
      layers:layers.map(l=>({layerId:l.layerId,rgbaSha256:digest(l.image.data)})),
      alpha:mask.toString('base64'),alphaSha256:digest(mask),
      sourcePixels:layers.reduce((n,l)=>n+l.sourcePixels,0),activeLayers:layers.filter(l=>l.active).length,
      visiblePixels:exact?visible:null}
  })
  const joints=a.skeleton?solveSkeleton(a.skeleton,f):new Map()
  const point=id=>[joints.get(id).x,joints.get(id).y]
  const bones=(a.skeleton?.bones??[]).map(b=>({boneId:b.id,parentId:b.parentId??null,point:point(b.id),
    restLength:b.parentId?Math.hypot(rest.get(b.id).x-rest.get(b.parentId).x,rest.get(b.id).y-rest.get(b.parentId).y):null}))
  const contacts=a.skeleton?skeletonContacts(a.skeleton,f,joints).map(({chainId,target,actual})=>({
    chainId,target,actual,endBoneId:a.skeleton.chains.find(x=>x.id===chainId).endId
  })):[]
  return {index,position,durationMs:f.duration,rgba:composite.data.toString('base64'),sha256:digest(composite.data),bones,parts,contacts}
}
export function prepareAnatomy(c,a,o){
  const opts=o.options
  check(o.layerId===undefined,'Choose anatomy part layers instead of a single isolated layer')
  let indices=o.frames, offset=0, selection=null
  if(opts.clip){
    check(indices.length===1&&indices[0]===0,'Use either raw frames or an anatomy clip selection')
    const {tag,start,count}=opts.clip, order=clipOrder(a,tag), settings=clipSettings(a,tag)
    check(order.length>start,'Choose an existing animation clip and playback position')
    indices=order.slice(start,start+count); offset=start
    selection={tag,direction:settings?.direction??'none',loop:settings?.loop??true,offset:start,total:order.length,
      occurrences:indices.map((index,i)=>({index,position:start+i,durationMs:a.frames[index].duration}))}
  }else check(new Set(indices).size===indices.length,'Choose distinct raw frame indices')
  check(indices.every(i=>a.frames[i]),'Choose existing anatomy frames')
  check(a.width<=512&&a.height<=512&&a.width*a.height*indices.length<=1048576,'Choose at most 8 frames, 512 pixels per side, and 1 megapixel total')
  const parts=selectParts(a,opts)
  check((a.skeleton?.bones.length??0)*indices.length<=192&&parts.length*indices.length<=128&&(a.skeleton?.chains.length??0)*indices.length<=128,
    'Anatomy inspection is too large; choose a smaller frame window')
  check(a.width*a.height*indices.length*parts.length<=2097152,'Anatomy part pixel budget exceeded; choose fewer/smaller frames or parts')
  let budget=0
  const spend=pixels=>{budget+=pixels;check(budget<=8388608,'Anatomy layer work budget exceeded')}
  const rest=a.skeleton?solveSkeleton(a.skeleton,{}):new Map()
  check(Boolean(opts.proportionProfile)===Boolean(opts.proportions),'Name the explicit proportion profile and supply its checks together')
  let proportionProfile
  if(opts.proportions){
    check(rest.size>0,'Rest proportions require an authored skeleton')
    check(new Set(opts.proportions.map(p=>p.name)).size===opts.proportions.length&&opts.proportions.every(p=>p.min<=p.max&&
      [...p.numerator,...p.denominator].every(boneId=>rest.has(boneId))),'Use unique proportion names, existing rest joints and ordered ranges')
    proportionProfile={name:opts.proportionProfile,checks:opts.proportions,restJoints:[...rest].map(([boneId,p])=>({boneId,point:[p.x,p.y]}))}
  }
  const frames=indices.map((index,i)=>measureFrame(c.store,a,index,offset+i,parts,rest,spend))
  const scope=a.skeleton?'skeletal-pixel':'declared-pixel-parts'
  return {selection,request:{command:'anatomy',width:a.width,height:a.height,scope,frames,...(proportionProfile?{proportionProfile}:{}),
    options:{lengthTolerance:opts.lengthTolerance,connectionTolerance:opts.connectionTolerance,contactTolerance:opts.contactTolerance}}}
}
export function validateAnatomy(analysis,request){
  const {frames,width,height,scope}=request
  check(analysis.width===width&&analysis.height===height&&analysis.report.scope===scope&&analysis.sources.length===frames.length&&analysis.report.frames.length===frames.length,
    'Python anatomy report does not match native source','PYTHON_ERROR')
  check(analysis.report.frames.every((f,i)=>{
    const native=frames[i],s=analysis.sources[i]
    return s.index===native.index&&s.rgbaSha256===native.sha256&&f.index===native.index&&f.position===native.position&&f.durationMs===native.durationMs&&
      f.bones.length===native.bones.length&&f.bones.every((b,j)=>b.boneId===native.bones[j].boneId&&b.parentId===native.bones[j].parentId)&&
      f.parts.length===native.parts.length&&f.parts.every((p,j)=>{
        const x=native.parts[j]
        return p.role===x.role&&p.boneId===x.boneId&&p.alphaSha256===x.alphaSha256&&p.sourcePixels===x.sourcePixels&&p.visiblePixels===x.visiblePixels&&
          p.placedPixels<=width*height&&p.components8<=p.placedPixels&&(p.visiblePixels===null||p.visiblePixels<=p.placedPixels)&&
          p.layers.length===x.layers.length&&p.layers.every((l,k)=>l.layerId===x.layers[k].layerId&&l.rgbaSha256===x.layers[k].rgbaSha256)
      })&&f.contacts.length===native.contacts.length&&f.contacts.every((c,j)=>c.chainId===native.contacts[j].chainId&&c.endBoneId===native.contacts[j].endBoneId)
  }),'Python anatomy report does not match native frame identity','PYTHON_ERROR')
  const profile=request.proportionProfile,result=analysis.report.proportionProfile
  check(Boolean(profile)===Boolean(result),'Invalid proportion profile response','PYTHON_ERROR')
  if(profile){
    check(result.name===profile.name&&result.checks.length===profile.checks.length&&result.checks.every((p,i)=>{
      const x=profile.checks[i],same=(a,b)=>a[0]===b[0]&&a[1]===b[1]
      return p.name===x.name&&same(p.numerator,x.numerator)&&same(p.denominator,x.denominator)&&p.min===x.min&&p.max===x.max&&
        (p.status==='unknown'?(p.ratio===null&&p.candidate===null):(p.ratio!==null&&p.candidate===(p.status==='outside-range')))
    })&&result.candidateCount===result.checks.filter(p=>p.candidate===true).length,
      'Invalid proportion profile identity','PYTHON_ERROR')
  }
  const correctCounts=analysis.report.frames.every(f=>f.candidateCount===f.bones.filter(b=>b.candidate).length+
    f.parts.reduce((n,p)=>n+p.issues.length,0)+f.connections.filter(c=>c.candidate===true).length+f.contacts.filter(c=>c.candidate).length)
  check(correctCounts&&analysis.report.candidateCount===analysis.report.frames.reduce((n,f)=>n+f.candidateCount,0),
    'Invalid anatomy candidate count','PYTHON_ERROR')
  return analysis
}
