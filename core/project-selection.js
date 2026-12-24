// Explicit, read-only portable copy. Never infer that a dependency may be
// dropped merely because the rendered preview already contains its pixels.
import { check } from './raster.js'
import { id, z } from './registry.js'
import { sceneSchema, prepareSceneStage } from './scene-stage.js'
import { characterDirections, eightCharacterDirections, directionSetMembers } from './direction-set.js'
import { brushPresetsSchema, validateBrushPresets } from './prop-brush-preset-schema.js'
import { materialBrushPresetsSchema, validateMaterialBrushPresets } from './material-brush-preset-schema.js'

const keys = value => Object.keys(value)
const known = (value, allowed, label) => {
  check(value && typeof value === 'object' && !Array.isArray(value), 'Invalid '+label)
  check(keys(value).every(k => allowed.has(k)), 'Unsupported '+label+' metadata in selection export')
}
const fields = words => new Set(words.split(/\s+/))
const projectFields = fields('id name assets categories style styleFamilyPalettes styleFamilyFinishes styleFamilyRecipeNames propBrushPresets materialBrushPresets')
const styleFields = fields('id name version primary secondary atmosphere perspective palette locked tileSize pixelScale worldScale lighting shadow outline outlineColor shading references masters constraints forbidden materials notes renderer rules')
const assetFields = fields('id name category width height description tags favorite projectId styleId styleVersion pixelScale tileSize worldScale perspective created modified version source license provenance references anchor pivot frames layers status approved selection protectedRegions materialMasks terrainPath modularComponent buildingConstruction variantOverrides clips skeleton poseLibrary gameSockets secondaryMotion directionSet editableAssetOrigin atlasId grid tileset sceneStage seed generator collision nineSlice styleFamily rigs rigProportions validation materialExamples renderProfile generatedPixelHash renderer artVersion')
const layerFields = fields('id name pixels mask nativeContour x y visible locked opacity blend attachment vector nativeMaterial')
const frameFields = fields('duration tag overrides layerOrder bonePose ikTargets gameplay sfx event rigAngles')
const groupSchema = z.strictObject({id,members:z.record(id,id)})
const originSchema = z.strictObject({assetId:id,projectId:id,source:z.string().max(256),provenance:z.string().max(4096),references:z.array(id).max(96)})
const linkedKey = /(?:assetids?|atlasid|references|masters)$/i
// Nested extension fields in otherwise known metadata must not smuggle in
// live cross-asset references. These two historical provenance fields are
// deliberately NOT dependencies: their original project may no longer exist.
function suspiciousMetadata(value) {
  if (value===null||typeof value!=='object') return
  const stack=[[value,0]],seen=new WeakSet()
  let visited=0
  while(stack.length){
    const [node,depth]=stack.pop()
    check(depth<=64&&!seen.has(node)&&++visited<=1000000,'Selection export metadata exceeds safe traversal limits')
    seen.add(node)
    for(const [key,child] of Object.entries(node)){
      if(!Array.isArray(node))check(!linkedKey.test(key),'Unsupported nested asset reference metadata in selection export')
      if(child!==null&&typeof child==='object')stack.push([child,depth+1])
    }
  }
}
export function selectProjectAssets(p, requested, store) {
  known(p,projectFields,'project')
  known(p.style,styleFields,'project style')
  check(p.assets&&typeof p.assets==='object'&&!Array.isArray(p.assets),'Invalid project assets')
  if(p.propBrushPresets!==undefined)validateBrushPresets(brushPresetsSchema.parse(p.propBrushPresets))
  if(p.materialBrushPresets!==undefined)validateMaterialBrushPresets(materialBrushPresetsSchema.parse(p.materialBrushPresets))
  for (const [key,value] of Object.entries(p.style)) if(!['references','masters'].includes(key)) suspiciousMetadata(value)
  const roots=z.array(id).min(1).max(64).parse(requested)
  check(new Set(roots).size===roots.length,'Choose distinct asset IDs for selection export')
  const selected = new Set()
  const queue = []
  const include = assetId => {
    check(typeof assetId==='string' && Object.hasOwn(p.assets,assetId),'Missing selected asset dependency: '+assetId)
    if (!selected.has(assetId)) {selected.add(assetId);queue.push(assetId)}
  }
  const assetIds = [...roots].sort()
  assetIds.forEach(include)
  check(Array.isArray(p.style.references)&&Array.isArray(p.style.masters),'Invalid style references')
  p.style.references.forEach(include)
  p.style.masters.forEach(include)
  for(let i=0;i<queue.length;i++){
    const a=p.assets[queue[i]]
    known(a,assetFields,'asset')
    for(const layer of a.layers) known(layer,layerFields,'layer')
    for(const frame of a.frames) known(frame,frameFields,'frame')
    for (const [key,value] of Object.entries(a))
      if(!['references','atlasId','directionSet','sceneStage','editableAssetOrigin'].includes(key)) suspiciousMetadata(value)
    check(Array.isArray(a.references),'Invalid asset references')
    if(a.editableAssetOrigin!==undefined)originSchema.parse(a.editableAssetOrigin)
    a.references.forEach(include)
    if(a.atlasId!==undefined) include(a.atlasId)
    if(a.tileset?.authoredSourceLayer!==undefined)
      check(a.layers.some(l=>l.id===a.tileset.authoredSourceLayer),'Missing authored tileset source layer')
    if(a.directionSet!==undefined){
      const group=groupSchema.parse(a.directionSet), members=Object.values(group.members)
      const directions=keys(group.members).length===4 ? characterDirections : eightCharacterDirections
      check(keys(group.members).length===directions.length&&directions.every(d=>Object.hasOwn(group.members,d))&&new Set(members).size===directions.length,'Invalid saved direction set mapping')
      members.forEach(include)
      // Ordinary duplicate operations historically copy a linked actor's
      // direction metadata. They are detached single-view assets; allow
      // these only if their explicit lineage reaches an actual group member.
      if(!members.includes(a.id)){
        const visited=new Set(), lineage=[a]
        let linked=false
        while(lineage.length&&!linked){
          const candidate=lineage.pop()
          if(!candidate||visited.has(candidate.id))continue
          visited.add(candidate.id)
          if(members.includes(candidate.id)){linked=true;break}
          if(candidate.source==='Duplicate'&&Array.isArray(candidate.references))
            for(const ref of candidate.references)if(Object.hasOwn(p.assets,ref))lineage.push(p.assets[ref])
        }
        check(linked,'Detached direction set has no duplicate member lineage')
      }
      const {assets} = directionSetMembers(p,members[0])
      for(const [index,direction] of directions.entries()){
        const member=assets[index]
        check(member.directionSet.id===group.id&&member.id===group.members[direction]&&
          (member.clips??[]).every(clip=>!clip.direction||clip.direction===direction),'Invalid reciprocal direction set')
      }
    }
    if(a.sceneStage!==undefined){
      const scene=sceneSchema.parse(a.sceneStage)
      include(scene.mapId)
      for(const prop of scene.props)include(prop.assetId)
      if(scene.pathOverlay)include(scene.pathOverlay.assetId)
      if(scene.player){
        include(scene.player.assetId)
        if(scene.player.field){
          include(scene.player.field.dugAssetId);include(scene.player.field.wetAssetId)
          if(scene.player.field.cultivation){include(scene.player.field.cultivation.seedAssetId);include(scene.player.field.cultivation.cropAssetId)}
        }
      }
    }
  }
  const assets=Object.fromEntries(Object.entries(p.assets).filter(([assetId])=>selected.has(assetId)))
  const copy={...p,assets}
  // A preset is a project-level convenience rather than an asset's native
  // input. Keep exactly the presets usable for this selected library; never
  // widen the roots for unrelated presets, repair pins, or touch the source.
  if(p.propBrushPresets!==undefined)copy.propBrushPresets=p.propBrushPresets.filter(row=>row.members.every(member=>selected.has(member.assetId)))
  if(p.materialBrushPresets!==undefined)copy.materialBrushPresets=p.materialBrushPresets.filter(row=>selected.has(row.sourceAssetId))
  // Confirm the actual retained project is executable with only the copied
  // dependencies, including native carry/field contracts and scene styles.
  for(const a of Object.values(assets)) if(a.sceneStage)prepareSceneStage({p:copy,store},{assetId:a.id})
  const omittedPropBrushPresetCount=(p.propBrushPresets?.length??0)-(copy.propBrushPresets?.length??0)
  const omittedMaterialBrushPresetCount=(p.materialBrushPresets?.length??0)-(copy.materialBrushPresets?.length??0)
  const retainedAssetIds=[...selected].sort()
  return {copy,selection:{assetIds,retainedAssetIds,selectedCount:assetIds.length,retainedCount:retainedAssetIds.length,omittedCount:keys(p.assets).length-retainedAssetIds.length,
    ...(omittedPropBrushPresetCount?{omittedPropBrushPresetCount}:{}),
    ...(omittedMaterialBrushPresetCount?{omittedMaterialBrushPresetCount}:{})}}
}
