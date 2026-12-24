// Byte-based metadata limits shared by every write surface. Portable v1
// legacy metadata may be read and repaired, but never silently truncated.
import { z } from 'zod'
import { isDeepStrictEqual } from 'node:util'
import { check } from './raster.js'

export const metadataLimits=Object.freeze({
  description:8192,license:256,provenance:16384,notes:8192,secondary:512,
  rulesBytes:65536,rulesDepth:16,rulesNodes:4096,rulesEntries:256,rulesKeyBytes:128,
  projectBytes:4*1024*1024,
})
const bytes=value=>Buffer.byteLength(value,'utf8')
const own=(value,key)=>value!=null&&Object.hasOwn(value,key)
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const reserved=new Set(['__proto__','prototype','constructor'])
const byteLimit=(name,limit)=>name+' exceeds '+limit+' UTF-8 bytes'

export function metadataText(name){
  const limit=metadataLimits[name]
  return z.string().max(limit).refine(v=>bytes(v)<=limit,byteLimit(name,limit))
}
function textProblem(value,name,legacy=false){
  if(typeof value!=='string')return name+' must be a string'
  if(!legacy&&bytes(value)>metadataLimits[name])return byteLimit(name,metadataLimits[name])
  return null
}

// Validate before Zod's record parser or JSON.stringify can discard reserved
// keys, non-JSON values, or recurse into arbitrarily nested input. Repeated
// noncyclic references are permitted (JSON serializes them as repeated values).
function ruleProblem(value,{legacy=false}={}){
  if(!plain(value))return 'Style rules must be a JSON object'
  const active=new Set()
  let nodes=0
  // Legacy v1 is already bounded by the historical ~18MB archive limit.
  // Structural hard depth/node limits prevent stack/resource exhaustion,
  // without deleting ordinary older rule values which exceed new soft limits.
  const maxDepth=legacy?64:metadataLimits.rulesDepth,maxNodes=legacy?1000000:metadataLimits.rulesNodes
  function walk(v,depth){
    if(++nodes>maxNodes)return 'Style rules contain too many values'
    if(depth>maxDepth)return 'Style rules are nested too deeply'
    if(v===null||typeof v==='boolean')return null
    if(typeof v==='string')return !legacy&&bytes(v)>metadataLimits.rulesBytes?'Style rules string is too large':null
    if(typeof v==='number')return Number.isFinite(v)?null:'Style rules must contain finite JSON numbers'
    if(!Array.isArray(v)&&!plain(v))return 'Style rules must contain only JSON values'
    if(active.has(v))return 'Style rules cannot contain cycles'
    active.add(v)
    const descriptors=Object.getOwnPropertyDescriptors(v)
    const keys=Reflect.ownKeys(descriptors)
    if(!legacy&&keys.length>metadataLimits.rulesEntries+(Array.isArray(v)?1:0))
      return 'Style rules contain too many entries'
    if(Array.isArray(v)&&keys.length!==v.length+1)return 'Style rules arrays must be dense JSON arrays'
    for(const key of keys){
      if(Array.isArray(v)&&key==='length')continue
      const desc=descriptors[key]
      if(typeof key!=='string'||!desc.enumerable||!Object.hasOwn(desc,'value'))return 'Style rules must contain only enumerable JSON entries'
      if(reserved.has(key))return 'Style rules contain a reserved key'
      if(Array.isArray(v)&&(!/^(0|[1-9]\d*)$/.test(key)||Number(key)>=v.length))return 'Style rules arrays must be dense JSON arrays'
      if(!legacy&&bytes(key)>metadataLimits.rulesKeyBytes)return 'Style rules key is too long'
      const issue=walk(desc.value,depth+1);if(issue)return issue
    }
    active.delete(v)
    return null
  }
  const issue=walk(value,0);if(issue)return issue
  if(!legacy&&bytes(JSON.stringify(value))>metadataLimits.rulesBytes)return byteLimit('Style rules',metadataLimits.rulesBytes)
  return null
}
// Unknown+refinement retains original JSON object and keys (record parsing
// silently drops __proto__). The published schema remains an object.
export const metadataRules=z.unknown().superRefine((v,ctx)=>{
  const issue=ruleProblem(v);if(issue)ctx.addIssue({code:'custom',message:issue})
}).meta({type:'object',additionalProperties:true})

const targets=p=>[
  ...Object.entries(p.assets??{}).flatMap(([id,a])=>['description','license','provenance'].filter(k=>own(a,k)).map(name=>({container:a,path:'asset '+id+' '+name,name,assetId:id}))),
  ...['secondary','notes','rules'].filter(k=>own(p.style,k)).map(name=>({container:p.style,path:'style '+name,name}))
]
function problem(value,name,legacy=false){
  return name==='rules'?ruleProblem(value,{legacy}):textProblem(value,name,legacy)
}
function safeDoc(p){
  let doc
  try{doc=JSON.stringify(p)}catch{check(false,'Project metadata is not serializable JSON','METADATA_LIMIT')}
  check(typeof doc==='string','Invalid project metadata','METADATA_LIMIT')
  return doc
}

// Raw import preflight runs before schema parse, blob insertion, rendering,
// or normalization. Historic v1 size cap already bounds legacy metadata.
export function validateImportedProjectMetadata(p,{legacy=false}={}){
  check(plain(p),'Invalid project metadata','METADATA_LIMIT')
  // Reject excessive nesting before recursive validation/JSON serialization.
  // The iterative stack grows with depth, not the number of child entries.
  const stack=[{values:[p],at:0}],ancestors=new Set()
  while(stack.length){
    const top=stack.at(-1)
    if(top.at===top.values.length){if(top.object)ancestors.delete(top.object);stack.pop();continue}
    const value=top.values[top.at++]
    if(typeof value==='number')check(Number.isFinite(value),'Project metadata must use finite JSON numbers','METADATA_LIMIT')
    if(value===null||typeof value!=='object')continue
    check(!Object.hasOwn(value,'__proto__'),'Project metadata contains a reserved key','METADATA_LIMIT')
    check(stack.length<=64&&!ancestors.has(value),'Project metadata is nested too deeply','METADATA_LIMIT')
    ancestors.add(value);stack.push({values:Object.values(value),at:0,object:value})
  }
  const warnings=[]
  let warningCount=0
  const addWarning=message=>{warningCount++;if(warnings.length<8)warnings.push(message)}
  for(const field of targets(p)){
    const v=field.container[field.name],hard=problem(v,field.name,true)
    check(!hard,field.path+': '+hard,'METADATA_LIMIT')
    const soft=problem(v,field.name)
    if(soft){check(legacy,field.path+': '+soft,'METADATA_LIMIT');addWarning(field.path+': '+soft)}
  }
  const doc=safeDoc(p),count=bytes(doc)
  if(count>metadataLimits.projectBytes){
    check(legacy,'Project metadata exceeds '+metadataLimits.projectBytes+' UTF-8 bytes','METADATA_LIMIT')
    addWarning('Project metadata exceeds '+metadataLimits.projectBytes+' UTF-8 bytes; reduce metadata before growing this project.')
  }
  // Never permit a v1 document beyond the historical serialized file ceiling,
  // even if called directly on an already-decoded document.
  check(!legacy||count<=18000000,'Legacy project metadata exceeds the 18 MB file limit','METADATA_LIMIT')
  return warningCount?{count:warningCount,messages:warnings,metadataBytes:count,limitBytes:metadataLimits.projectBytes}:undefined
}

// Final write preflight against actual document bytes. Prior document is read
// lazily only for a legacy violation, so ordinary editing adds no extra DB
// read or project parse. Existing invalid/unbounded fields may be unchanged;
// correction below cap is always allowed, and new violations are not.
export function serializeProjectMetadata(p,{previousDoc,legacyMetadata=false}={}){
  if(legacyMetadata){
    validateImportedProjectMetadata(p,{legacy:true})
    return safeDoc(p)
  }
  let priorDoc,prior
  function previous(){
    if(prior===undefined){priorDoc=previousDoc?.();prior=priorDoc?JSON.parse(priorDoc):null}
    return prior
  }
  for(const field of targets(p)){
    const value=field.container[field.name],issue=problem(value,field.name)
    if(!issue)continue
    const old=previous(),container=field.assetId===undefined?old?.style:old?.assets?.[field.assetId]
    check(own(container,field.name)&&isDeepStrictEqual(container[field.name],value),field.path+': '+issue,'METADATA_LIMIT')
  }
  const doc=safeDoc(p),size=bytes(doc)
  if(size>metadataLimits.projectBytes){
    previous()
    check(priorDoc&&size<=bytes(priorDoc),'Project metadata exceeds '+metadataLimits.projectBytes+' UTF-8 bytes. Reduce metadata before adding more.','METADATA_LIMIT')
  }
  return doc
}
