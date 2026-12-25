// Authored setup-relative keys are independent of raster cels, clip timing,
// events, draw order and animation metadata. Scope is explicit: missing
// source keys mean rest, not "keep stale destination animation".
import { id, z } from './registry.js'
import { check } from './raster.js'
import { orderedIkChains, radians, skeletonContacts, solveSkeleton } from './skeleton.js'

const ids = max => z.array(id).min(1).max(max).optional()
const fk = ['x', 'y', 'degrees']
export const poseScopeSchema = z.strictObject({
  boneIds: ids(128),
  channels: z.array(z.enum(fk)).min(1).max(3).optional(),
  chainIds: ids(64),
  rigIds: ids(128),
}).optional()

function resolveScope(a, scope) {
  const bones = a.skeleton?.bones ?? [], chains = a.skeleton?.chains ?? [], rigs = a.rigs ?? []
  check(bones.length || rigs.length,'Choose a rigged asset')
  if (scope === undefined) return {
    boneIds: bones.map(b => b.id), channels: bones.length ? fk.slice() : [],
    chainIds: chains.map(c => c.id), rigIds: rigs.map(r => r.id),
  }
  const { boneIds = [], chainIds = [], rigIds = [] } = scope
  check(boneIds.length || chainIds.length || rigIds.length,'Choose at least one explicit pose channel or joint')
  check(!scope.channels || boneIds.length,'FK channels require selected bones')
  const channels = boneIds.length ? (scope.channels ?? fk.slice()) : []
  for (const [selected, available, kind] of [[boneIds,bones,'bone'],[chainIds,chains,'IK chain'],[rigIds,rigs,'rotation group']]) {
    const allowed = new Set(available.map(value => value.id))
    check(new Set(selected).size === selected.length && selected.every(value => allowed.has(value)),
      'Choose valid '+kind+' IDs without duplicates')
  }
  check(new Set(channels).size === channels.length,'Choose FK channels without duplicates')
  return { boneIds, channels, chainIds, rigIds }
}
const own = (map,key) => Object.hasOwn(map ?? {},key)
const set = (map,key,value) => Object.defineProperty(map,key,{value,enumerable:true,writable:true,configurable:true})
function setField(frame, key, map) {
  if (Object.keys(map).length) frame[key] = map
  else delete frame[key]
}
function copyEntries(frame, source, field, keys) {
  if (!keys.length) return
  const dest = { ...frame[field] }
  let changed = false
  for (const key of keys) {
    if (own(source[field],key)) { set(dest,key,structuredClone(source[field][key])); changed = true }
    else if (own(dest,key)) { delete dest[key]; changed = true }
  }
  if (changed) setField(frame,field,dest)
}
function scopeKeys(frame, source, affected) {
  const {boneIds,channels,chainIds,rigIds} = affected
  const bones = {...frame.bonePose}
  let changed = false
  for (const id of boneIds) {
    const values = own(bones,id) ? {...bones[id]} : {}
    let write = false
    for (const channel of channels) {
      const src = own(source.bonePose,id) ? source.bonePose[id] : {}
      if (own(src,channel)) { values[channel] = src[channel]; write = true }
      else if (own(values,channel)) { delete values[channel]; write = true }
    }
    if (write) {
      changed = true
      if (Object.keys(values).length) set(bones,id,values)
      else delete bones[id]
    }
  }
  if (changed) setField(frame,'bonePose',bones)
  copyEntries(frame,source,'ikTargets',chainIds)
  copyEntries(frame,source,'rigAngles',rigIds)
}
function contactMetrics(skeleton,frame) {
  const joints = solveSkeleton(skeleton,frame)
  const contacts = skeletonContacts(skeleton,frame,joints)
  return new Map(contacts.map(c => {
    const target = frame.ikTargets[c.chainId]
    let alignmentError = 0
    if (!Array.isArray(target) && target.align) {
      const chain = skeleton.chains.find(value => value.id === c.chainId)
      const delta = joints.get(chain.endId).angle - joints.get(target.boneId).angle
      alignmentError = Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))) / radians
    }
    return [c.chainId,{error:c.error,alignmentError}]
  }))
}
const tolerance = .01
// Protect existing world/bone-relative contacts from a partial merge. Prior
// unreachable unselected joints can already exist in authored research rigs;
// leave them diagnosable instead of blocking unrelated edits to e.g. a hat.
function reviewFrame(skeleton, previous, frame, index, affected, review) {
  const before = contactMetrics(skeleton,previous), after = contactMetrics(skeleton,frame)
  for (const [chainId,current] of after) {
    const old = before.get(chainId)
    const targetChanged = JSON.stringify(previous.ikTargets?.[chainId]) !== JSON.stringify(frame.ikTargets?.[chainId])
    for (const [metric,name] of [['error','position'],['alignmentError','alignment']]) {
      const value = current[metric], prior = old?.[metric] ?? 0
      check(Number.isFinite(value) && (value <= tolerance || (!targetChanged && Number.isFinite(prior) && value <= prior + 1e-8)),
        'Selected pose would break IK '+name+' on frame '+(index+1)+': '+chainId)
    }
    review.maxContactError = Math.max(review.maxContactError,current.error)
    review.maxAlignmentError = Math.max(review.maxAlignmentError,current.alignmentError)
  }
  const controlled = new Set(), chainIds = []
  if (affected.channels.includes('degrees')) {
    const selected = new Set(affected.boneIds)
    for (const chain of orderedIkChains(skeleton,frame.ikTargets)) {
      const target = frame.ikTargets[chain.id]
      const ids = [chain.upperId,chain.lowerId,...(!Array.isArray(target) && target.align ? [chain.endId] : [])]
      ids.forEach(id => controlled.add(id))
      if (ids.some(id => selected.has(id))) chainIds.push(chain.id)
    }
    if (chainIds.length) review.ikControlled.push({index,chainIds})
    const clamped = skeleton.bones.filter(bone => {
      if (!selected.has(bone.id) || controlled.has(bone.id) || !bone.rotationLimits) return false
      const value = own(frame.bonePose,bone.id) ? frame.bonePose[bone.id].degrees ?? 0 : 0
      return value < bone.rotationLimits.min || value > bone.rotationLimits.max
    }).map(bone => bone.id)
    if (clamped.length) review.constrainedRotations.push({index,boneIds:clamped})
  }
}
export function editSelectedPose(a,indices,{operation,source,poseScope}) {
  const affected = resolveScope(a,poseScope)
  check(operation !== 'reset-pose' || source === undefined,'Reset pose does not use a source frame')
  const reset = operation === 'reset-pose'
  check(reset || a.frames[source], 'Choose a source frame')
  // Capture independently even when the source is also selected.
  const original = reset ? {} : structuredClone(a.frames[source])
  const review = {checkedFrames:indices.length,maxContactError:0,maxAlignmentError:0,ikControlled:[],constrainedRotations:[],affected}
  for (const index of indices) {
    const frame = a.frames[index]
    const previous = structuredClone(frame)
    if (reset && poseScope === undefined) {
      for (const field of ['bonePose','ikTargets','rigAngles']) delete frame[field]
    } else scopeKeys(frame,original,affected)
    if (a.skeleton) reviewFrame(a.skeleton,previous,frame,index,affected,review)
  }
  return review
}
