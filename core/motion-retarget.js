// Explicit, proportion-only or opt-in local rest-basis FK transfer between independently authored rigs.
// This does not resize artwork, infer semantic joints, change facing, or lock
// world contacts. All mappings are declared and verified before any write.
import { id, z } from './registry.js'
import { check } from './raster.js'
import { orderedIkChains, skeletonContacts, solveSkeleton } from './skeleton.js'

const bonePair=z.strictObject({sourceBoneId:id,targetBoneId:id})
const chainPair=z.strictObject({sourceChainId:id,targetChainId:id})
export const motionRetargetSchema=z.strictObject({
  boneMap:z.array(bonePair).min(1).max(128),
  chainMap:z.array(chainPair).max(64).default([]),
  rootScale:z.number().min(.125).max(8).default(1),
  restBasis:z.literal('link').optional(),
}).optional()

const EPS=1e-8
const scaled=(v,s)=>v.map(x=>x*s)
const near=(a,b)=>Math.abs(a-b)<= EPS*Math.max(1,Math.abs(a),Math.abs(b))
const limitsAllow=(bone,degrees)=>!bone.rotationLimits||
  (degrees>=bone.rotationLimits.min&&degrees<=bone.rotationLimits.max)
const finitePoint=v=>v.length===2&&v.every(Number.isFinite)
const boundedPoint=v=>finitePoint(v)&&v.every(x=>Math.abs(x)<=4096)
const difference=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]]
const xy=j=>[j.x,j.y]
// A hand attached to an oriented bone can hit its requested position while
// its own angular limits prevent alignment. Position residual alone is not proof.
function alignmentError(skeleton,frame,joints) {
  const aligned=skeleton.chains.filter(c=>{const target=Object.hasOwn(frame.ikTargets??{},c.id)?frame.ikTargets[c.id]:null;return target&&!Array.isArray(target)&&target.align})
  if(!aligned.length)return 0
  joints??=solveSkeleton(skeleton,frame)
  return Math.max(...aligned.map(c=>{
    const delta=joints.get(c.endId).angle-joints.get(frame.ikTargets[c.id].boneId).angle
    return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))*180/Math.PI
  }))
}
const sortedPairs=(pairs,key)=>[...pairs].sort((a,b)=>a[key].localeCompare(b[key]))
function uniqueMap(pairs,sourceKey,targetKey,source,target,what) {
  const mapping=new Map(pairs.map(p=>[p[sourceKey],p[targetKey]]))
  check(mapping.size===pairs.length&&new Set(mapping.values()).size===pairs.length,
    `Retarget ${what} mapping must be one-to-one`)
  check(pairs.every(p=>source.has(p[sourceKey])&&target.has(p[targetKey])),
    `Retarget ${what} mapping refers to a missing ID`)
  return mapping
}

export function prepareMotionRetarget(source,target,config) {
  const s=source.skeleton,t=target.skeleton
  check(!!s.mirrorX===!!t.mirrorX,'Retarget requires the same skeleton mirror orientation')
  const sb=new Map(s.bones.map(b=>[b.id,b])),tb=new Map(t.bones.map(b=>[b.id,b]))
  const sc=new Map(s.chains.map(c=>[c.id,c])),tc=new Map(t.chains.map(c=>[c.id,c]))
  const boneMap=uniqueMap(config.boneMap,'sourceBoneId','targetBoneId',sb,tb,'bone')
  check(boneMap.size===sb.size&&boneMap.size===tb.size,'Retarget requires a complete bone mapping of both rigs')
  const chainMap=uniqueMap(config.chainMap,'sourceChainId','targetChainId',sc,tc,'IK chain')
  const boneScale=new Map(), basis=new Map(), linkBasis=config.restBasis==='link'
  for(const [sid,tid] of boneMap) {
    const a=sb.get(sid),b=tb.get(tid)
    check(a.parentId?boneMap.get(a.parentId)===b.parentId:!b.parentId,
      `Retarget hierarchy differs at bone ${sid}`)
    check(limitsAllow(a,0)&&limitsAllow(b,0),`Retarget neutral rotation outside limits at bone ${sid}`)
    if(!a.parentId){boneScale.set(sid,config.rootScale);continue}
    const lengthA=Math.hypot(...a.offset),lengthB=Math.hypot(...b.offset)
    if(!lengthA&&!lengthB){boneScale.set(sid,config.rootScale);continue}
    check(lengthA>0&&lengthB>0,`Retarget zero-length rest link differs at bone ${sid}`)
    const scale=lengthB/lengthA
    // Cross-products or the normalized vectors could also compare direction;
    // comparing the target to the exact positive scaled source avoids angles.
    check(scale>=.125&&scale<=8&&(linkBasis||a.offset.every((v,i)=>near(v*scale,b.offset[i]))),
      `Retarget rest direction or scale differs at bone ${sid}; re-author the rig direction first`)
    boneScale.set(sid,scale)
    if(linkBasis){
      // Similarity in the respective parent coordinate system, not world
      // space. Native artwork stays untouched and rotations remain local.
      const [ax,ay]=a.offset.map(v=>v/lengthA),[bx,by]=b.offset.map(v=>v/lengthB)
      const cos=ax*bx+ay*by,sin=ax*by-ay*bx
      check(cos>=-EPS,`Retarget rest link turns more than 90 degrees at bone ${sid}; re-author the pose`)
      basis.set(sid,{cos,sin,rotationDegrees:Math.atan2(sin,cos)*180/Math.PI})
    }
  }
  for(const [sid,tid] of chainMap) {
    const a=sc.get(sid),b=tc.get(tid)
    check(a.bend===b.bend&&['upperId','lowerId','endId'].every(k=>boneMap.get(a[k])===b[k]),
      `Retarget IK chain topology or bend differs at ${sid}`)
  }
  const summary={method:linkBasis?'link-basis-fk-v1':'proportion-only-v1',rootScale:config.rootScale,
    boneMap:sortedPairs(config.boneMap,'sourceBoneId'),chainMap:sortedPairs(config.chainMap,'sourceChainId'),
    boneScales:sortedPairs(config.boneMap.map(p=>({...p,scale:boneScale.get(p.sourceBoneId)})),'sourceBoneId'),
    ...(linkBasis?{linkRotations:sortedPairs(config.boneMap.map(p=>({...p,degrees:basis.get(p.sourceBoneId)?.rotationDegrees??0})),'sourceBoneId')}:{}),
    policy:linkBasis?'FK deltas rotate and scale in each native parent-local rest-link basis; angles stay local and root/zero links use rootScale. Active IK is not supported in this mode.':'FK deltas follow the mapped native rest-link length; zero/root links use rootScale. Angles remain local. Uniform IK chain targets preserve relative reach, not a world-space lock.'}
  function transform(frame) {
    check(!linkBasis||!Object.keys(frame.ikTargets??{}).length,
      'Retarget link basis supports FK-only clips; active IK requires the original proportion-only mode or manual authoring')
    const out={}
    if(frame.bonePose!==undefined)out.bonePose=Object.fromEntries(Object.entries(frame.bonePose).map(([sid,pose])=>{
      const tid=boneMap.get(sid),a=sb.get(sid),b=tb.get(tid),scale=boneScale.get(sid)
      check(tid&&limitsAllow(a,pose.degrees??0)&&limitsAllow(b,pose.degrees??0),
        `Retarget authored FK angle exceeds rotation limits at bone ${sid}`)
      const mapped={...pose}
      for(const k of ['x','y'])if(pose[k]!==undefined)mapped[k]=pose[k]*scale
      const basisLink=basis.get(sid)
      if(basisLink&&(pose.x!==undefined||pose.y!==undefined)&&Math.abs(basisLink.sin)>EPS){
        const x=pose.x??0,y=pose.y??0,{cos,sin}=basisLink
        mapped.x=(cos*x-sin*y)*scale
        mapped.y=(sin*x+cos*y)*scale
      }
      check(boundedPoint([mapped.x??0,mapped.y??0]),`Retarget FK displacement exceeds bounds at bone ${sid}`)
      const pa=add(a.offset,[pose.x??0,pose.y??0]),pb=add(b.offset,[mapped.x??0,mapped.y??0])
      check(finitePoint(pa)&&finitePoint(pb),`Retarget nonfinite posed link at bone ${sid}`)
      return [tid,mapped]
    }))
    if(frame.ikTargets===undefined)return out
    out.ikTargets={}
    if(!Object.keys(frame.ikTargets).length)return out
    const fromJoints=solveSkeleton(s,frame)
    check(skeletonContacts(s,frame,fromJoints).every(c=>Number.isFinite(c.error)&&c.error<=.01),
      'Retarget source contains an unreachable IK target')
    check(alignmentError(s,frame,fromJoints)<=.01,'Retarget source IK attachment alignment exceeds rotation limits')
    for(const sourceChain of orderedIkChains(s,frame.ikTargets)) {
      const sid=sourceChain.id,tid=chainMap.get(sid),targetChain=tc.get(tid)
      check(targetChain,`Retarget requires an explicit mapping for active IK chain ${sid}`)
      const value=frame.ikTargets[sid]
      const [lowerScale,endScale]=[sourceChain.lowerId,sourceChain.endId].map(b=>boneScale.get(b))
      // Equal scale preserves the entire two-link reach annulus, including
      // the minimum reach. An arbitrary average of unequal lengths cannot.
      check(near(lowerScale,endScale),`Retarget active IK chain ${sid} has unequal segment scales; edit its motion manually`)
      for(const b of [sourceChain.lowerId,sourceChain.endId]) {
        const p=Object.hasOwn(frame.bonePose??{},b)?frame.bonePose[b]:{}
        check(Math.hypot(...add(sb.get(b).offset,[p.x??0,p.y??0]))>EPS,
          `Retarget active IK chain ${sid} has a collapsed posed segment`)
      }
      let mapped
      if(Array.isArray(value)){
        // Earlier dependent chains are solved first. The chain's own IK only
        // rotates its upper bone, not the upper joint position.
        const sourceUpper=xy(fromJoints.get(sourceChain.upperId))
        const targetUpper=xy(solveSkeleton(t,out).get(targetChain.upperId))
        mapped=add(targetUpper,scaled(difference(value,sourceUpper),lowerScale))
        check(boundedPoint(mapped),`Retarget IK position exceeds bounds at ${sid}`)
      }else{
        const boneId=boneMap.get(value.boneId),scale=boneScale.get(value.boneId)
        check(boneId,`Retarget missing IK attachment bone at ${sid}`)
        const offset=scaled(value.offset,scale)
        check(boundedPoint(offset),`Retarget IK attachment offset exceeds bounds at ${sid}`)
        mapped={...value,boneId,offset}
      }
      Object.defineProperty(out.ikTargets,tid,{value:mapped,enumerable:true,writable:true,configurable:true})
    }
    // Preserve dependency ordering and refuse invalid/cyclic target maps.
    orderedIkChains(t,out.ikTargets)
    return out
  }
  return {summary,transform,alignmentError:frame=>alignmentError(t,frame)}
}
