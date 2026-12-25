// Source-only refinement pilot. Technical isolated-pixel count is not art quality.
import {createHash} from 'node:crypto'
import {get, set, hex, color} from '../../core/raster.js'

export const CRITIC_LIMITS=Object.freeze({maxSide:512,maxPixels:512*512,maxIterations:5,maxEditsPerAttempt:32,maxPalette:256})
const OFFSET=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]
const RGB=/^#[0-9a-f]{6}$/
const SHA=/^[0-9a-f]{64}$/
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const copy=b=>({w:b.w,h:b.h,data:Buffer.from(b.data)})
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
function requireInput(condition,message){if(!condition)throw new TypeError(message)}
function dataRecord(o,fields){
 if(!o||typeof o!=='object'||Object.getPrototypeOf(o)!==Object.prototype)return false
 const d=Object.getOwnPropertyDescriptors(o)
 return Reflect.ownKeys(d).length===fields.length&&fields.every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value'))
}
function dataArray(a,min,max){
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||!integer(a.length,min,max))return false
 const d=Object.getOwnPropertyDescriptors(a)
 return Reflect.ownKeys(d).length===a.length+1&&Array.from({length:a.length},(_,i)=>Object.hasOwn(d,String(i))&&Object.hasOwn(d[String(i)],'value')).every(Boolean)
}
function binaryMask(m,size,name){
 requireInput(m instanceof Uint8Array&&m.length===size,name+' must contain exactly width*height bytes')
 requireInput(m.every(v=>v===0||v===1),name+' must be binary 0/1')
 return Uint8Array.from(m)
}
function inRaster(r,x,y){return x>0&&x<r.w-1&&y>0&&y<r.h-1}
function pixelCandidate(r,x,y,reviewed,protectedMask,palette,minConsensus){
 if(!inRaster(r,x,y))return null
 const offset=y*r.w+x
 if(reviewed[offset]!==1||protectedMask[offset])return null
 const center=get(r,x,y)
 if(center[3]!==255)return null
 const from=hex(center)
 if(!palette.has(from))return null
 const counts=new Map()
 for(const [dx,dy] of OFFSET){
  const j=(y+dy)*r.w+x+dx
  if(reviewed[j]!==1||protectedMask[j])return null
  const c=get(r,x+dx,y+dy)
  if(c[3]!==255)return null
  const k=hex(c)
  // A connected color component or a protected/rim/detail neighborhood is not an orphan.
  if(k===from||!palette.has(k))return null
  counts.set(k,(counts.get(k)||0)+1)
 }
 const winner=[...counts.entries()].find(([,n])=>n>=minConsensus)
 return winner?{x,y,from,to:winner[0]}:null
}
function eligibleEdits(r,reviewed,protectedMask,palette,minConsensus,limit=Infinity){
 const found=[]
 for(let y=1;y<r.h-1;y++)for(let x=1;x<r.w-1;x++){
  const v=pixelCandidate(r,x,y,reviewed,protectedMask,palette,minConsensus)
  if(v)found.push(v)
  if(found.length>=limit)return found
 }
 return found
}
function countEligible(r,reviewed,protectedMask,palette,minConsensus){
 let n=0
 for(let y=1;y<r.h-1;y++)for(let x=1;x<r.w-1;x++)if(pixelCandidate(r,x,y,reviewed,protectedMask,palette,minConsensus))n++
 return n
}

/**
 * The trusted caller supplies native raster, reviewed material mask, project/material
 * palette and optional protected mask. Every edited centre and its 8 neighbours must
 * have reviewedMask=1, protectedMask=0, opaque alpha=255 and colors in the palette.
 * The centre's RGB occurs zero times in its eight neighbours, and replacement must
 * already occur in at least 7 of 8 (8 optional) neighbours. A single reviewed mask
 * is one material region, not a confidence or segmentation inference.
 * SHA256 is over exact raw RGBA bytes and over exact 0/1 reviewed-mask bytes.
 * No free text, paths, arbitrary drawing, AI scores, upload or project mutation.
 * Each malformed or rejected attempt consumes the budget; best is only changed on
 * a strict decrease in eligible isolated pixels. Snapshot buffers are detached.
 */
export function createCriticSession(source,{palette,reviewedMask,protectedMask,maxIterations=5,maxEditsPerAttempt=32,minConsensus=7}={}){
 requireInput(source&&integer(source.w,1,CRITIC_LIMITS.maxSide)&&integer(source.h,1,CRITIC_LIMITS.maxSide)&&source.w*source.h<=CRITIC_LIMITS.maxPixels,'Invalid source dimensions')
 const pixels=source.w*source.h
 requireInput(source.data instanceof Uint8Array&&source.data.length===pixels*4,'Source must be exact native RGBA bytes')
 requireInput(Array.isArray(palette)&&palette.length>=1&&palette.length<=CRITIC_LIMITS.maxPalette&&palette.every(c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)),'Invalid approved RGB palette')
 const colors=new Set(palette.map(c=>c.toLowerCase()))
 requireInput(colors.size===palette.length,'Approved palette contains duplicate colors')
 requireInput(integer(maxIterations,1,CRITIC_LIMITS.maxIterations),'maxIterations must be 1..5')
 requireInput(integer(maxEditsPerAttempt,1,CRITIC_LIMITS.maxEditsPerAttempt),'maxEditsPerAttempt must be 1..32')
 requireInput(minConsensus===7||minConsensus===8,'minConsensus must be 7 or 8')
 const reviewed=binaryMask(reviewedMask,pixels,'reviewedMask')
 const guarded=protectedMask===undefined?new Uint8Array(pixels):binaryMask(protectedMask,pixels,'protectedMask')
 const reviewMaskSha256=hash(reviewed)
 const protectedMaskSha256=hash(guarded)
 const baselineSha256=hash(source.data)
 let best=copy(source),sourceSha256=baselineSha256
 let objective=countEligible(best,reviewed,guarded,colors,minConsensus),attempts=0,accepted=0
 const initialObjective=objective
 const stopReason=()=>attempts>=maxIterations?'iteration-budget':objective===0?'no-eligible-isolated-pixels':null
 function snapshot(){
  return {raster:copy(best),baselineSha256,sourceSha256,reviewMaskSha256,protectedMaskSha256,
   objective,initialObjective,attempts,accepted,stopped:!!stopReason(),stopReason:stopReason(),
   objectiveName:'eligible-isolated-pixel-count-lower-is-better',artisticScore:null,reward:null}
 }
 function propose(limit=maxEditsPerAttempt){
  requireInput(integer(limit,1,maxEditsPerAttempt),'Proposal limit exceeds per-attempt budget')
  if(stopReason())return null
  const edits=eligibleEdits(best,reviewed,guarded,colors,minConsensus,limit)
  if(!edits.length)return null
  return {version:1,operation:'recolor-isolated-pixel',source:{sha256:sourceSha256,width:best.w,height:best.h},reviewMaskSha256,edits}
 }
 function attempt(command){
  const previousObjective=objective
  function result(reason,appliedEdits=[]){
   return {accepted:reason==='accepted',reason,previousObjective,objective,attempts,appliedEdits,
    sourceSha256,stopped:!!stopReason(),stopReason:stopReason(),artisticScore:null,reward:null}
  }
  const stopped=stopReason()
  if(stopped)return result(stopped)
  attempts++
  if(!dataRecord(command,['version','operation','source','reviewMaskSha256','edits'])||command.version!==1)return result('invalid-command')
  if(command.operation!=='recolor-isolated-pixel')return result('unsupported-operation')
  if(!dataRecord(command.source,['sha256','width','height'])||typeof command.source.sha256!=='string'||!SHA.test(command.source.sha256))return result('invalid-source')
  if(command.source.sha256!==sourceSha256||command.source.width!==best.w||command.source.height!==best.h)return result('stale-source')
  if(typeof command.reviewMaskSha256!=='string'||command.reviewMaskSha256!==reviewMaskSha256)return result('stale-review-mask')
  if(!dataArray(command.edits,1,maxEditsPerAttempt))return result('invalid-edit-budget')
  const acceptedEdits=[],seen=new Set()
  for(const e of command.edits){
   if(!dataRecord(e,['x','y','from','to'])||typeof e.from!=='string'||typeof e.to!=='string'||!RGB.test(e.from)||!RGB.test(e.to))return result('invalid-edit')
   if(!integer(e.x,0,best.w-1)||!integer(e.y,0,best.h-1)||!inRaster(best,e.x,e.y))return result('edge-or-out-of-bounds')
   const offset=e.y*best.w+e.x
   if(seen.has(offset))return result('duplicate-edit')
   seen.add(offset)
   if(!colors.has(e.from)||!colors.has(e.to))return result('palette-violation')
   if(e.from===e.to)return result('no-op')
   const center=get(best,e.x,e.y)
   if(center[3]!==255)return result('alpha-protected')
   if(hex(center)!==e.from)return result('stale-pixel')
   if(reviewed[offset]!==1||guarded[offset])return result('unreviewed-or-protected')
   const eligible=pixelCandidate(best,e.x,e.y,reviewed,guarded,colors,minConsensus)
   if(!eligible||eligible.to!==e.to)return result('unsafe-neighborhood')
   // Own detached plain data; external proposal and its arrays cannot mutate the session.
   acceptedEdits.push({x:e.x,y:e.y,from:e.from,to:e.to})
  }
  const trial=copy(best)
  for(const e of acceptedEdits)set(trial,e.x,e.y,color(e.to))
  const nextObjective=countEligible(trial,reviewed,guarded,colors,minConsensus)
  if(nextObjective>=previousObjective)return result('no-strict-improvement')
  best=trial;objective=nextObjective;sourceSha256=hash(best.data);accepted++
  return result('accepted',acceptedEdits)
 }
 return Object.freeze({snapshot,propose,attempt})
}
