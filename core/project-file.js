import {normalizeVariantDistribution} from './quiet-variant-distribution.js'
import { inflateRawSync } from 'node:zlib'
import { register, z, id, label, size, clipFields, attachmentFields, ikTarget } from './registry.js'
import { uid, digest } from './store.js'
import { check } from './raster.js'
import { validateVectorSvg } from './safe-vector-svg.js'
import { validateClips } from './clip-edit.js'
import { validateAttachments } from './layer-placement.js'
import { orderedIkChains } from './skeleton.js'
import { layerMeshSchema, validateLayerMesh } from './layer-mesh-schema.js'
import { poseLibrarySchema, rotationLimitsSchema } from './rig-pose-schema.js'
import { gameFrameSchema, gameSocketsSchema, validateGameMetadata } from './game-metadata.js'
import { frameSfxSchema } from './frame-sfx.js'
import { validateFamilyState, familyPalettes, familyFinishes, familyRecipeNames } from './style-family-schema.js'

import { brushPresetsSchema, validateBrushPresets } from './prop-brush-preset-schema.js'
import { materialBrushPresetsSchema, validateMaterialBrushPresets } from './material-brush-preset-schema.js'
import { materialMasksSchema,validateMaterialMask } from './material-masks.js'
import { protectedRegionsSchema } from './protected-regions.js'
import {variantOverridesSchema,normalizeVariantOverrides} from './tile-variant-overrides.js'
import { savedTerrainPathSchema } from './continuous-path-schema.js'
import { validateSavedTerrainPath } from './continuous-path-materials.js'
import { validateScenePathOverlay } from './scene-path-overlay.js'
import { sceneSchema, sceneStageSchema, prepareSceneStage } from './scene-stage.js'
import {validateGraphSceneBudget} from './scene-world-stage.js'
import { nativeFieldDirections } from './scene-field.js'
import { buildingConstructionSchema,validateBuildingConstruction } from './building-constructor-schema.js'
import { modularComponentSchema,normalizeModularComponent } from './modular-component-schema.js'

import {nativeContourSchema} from './native-contour.js'
import { selectProjectAssets } from './project-selection.js'
import { legacyProjectRawLimit,legacyProjectFileLimit,projectRawLimit,projectFileLimit,projectBase64Limit,projectVectorLimit,projectSizeHelp } from './project-file-limits.js'
import { validateImportedProjectMetadata } from './metadata-budget.js'
import { validateProjectDependencies } from './project-dependencies.js'

const hash = z.string().regex(/^[a-f0-9]{64}$/)
const offset = z.tuple([z.number(), z.number()])
const skeleton = z.object({
  mirrorX: z.boolean().optional(),
  bones: z.array(z.object({ id, parentId: id.optional(), offset, rotationLimits: rotationLimitsSchema.optional() })).min(1).max(128),
  chains: z.array(z.object({ id, upperId: id, lowerId: id, endId: id, bend: z.union([z.literal(-1), z.literal(1)]) })).max(64),
  bindings: z.array(z.object({ layerId: id, boneId: id, pivot: offset, mesh: layerMeshSchema.optional() })).max(256),
})
const layer = z
  .object({
    id,
    name: label,
    pixels: hash,
    mask: hash.optional(),
    nativeContour:nativeContourSchema.optional(),
    x: z.number().int(),
    y: z.number().int(),
    visible: z.boolean(),
    locked: z.boolean(),
    opacity: z.number().min(0).max(1),
    blend: z.enum(['normal', 'multiply', 'screen', 'add']),
    attachment: z.object(attachmentFields).optional(),
    vector: z.object({ blob: hash, original: hash }).passthrough().optional(),
  })
  .passthrough()
const frame = z
  .object({
    duration: z.number().int().min(10).max(60000),
    tag: z.string().max(96),
    overrides: z.record(id, z.object({ pixels: hash.optional() }).passthrough()),
    layerOrder: z.array(id).max(256).optional(),
    bonePose: z.record(id, z.object({ x: z.number().optional(), y: z.number().optional(), degrees: z.number().optional() })).optional(),
    ikTargets: z.record(id, ikTarget).optional(),
    gameplay: gameFrameSchema.optional(),
    sfx: frameSfxSchema.optional(),
  })
  .passthrough()
const asset = z
  .object({
    id,
    name: label,
    projectId: id,
    width: size,
    height: size,
    layers: z.array(layer).min(1).max(256),
    frames: z.array(frame).min(1).max(240),
    clips: z.array(z.object(clipFields)).max(240).optional(),
    skeleton: skeleton.optional(),
    poseLibrary: poseLibrarySchema.optional(),
    gameSockets: gameSocketsSchema.optional(),
    selection: hash.optional(),
    protectedRegions: protectedRegionsSchema.optional(),
    materialMasks: materialMasksSchema.optional(),
    terrainPath: savedTerrainPathSchema.optional(),
    modularComponent: modularComponentSchema.optional(),
    buildingConstruction: buildingConstructionSchema.optional(),
    variantOverrides:variantOverridesSchema.optional(),
    references: z.array(id),
    category: label,
  })
  .passthrough()
const project = z
  .object({
    id,
    name: label,
    categories: z.array(label).max(500),
    style: z
      .object({
        palette: z
          .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
          .min(1)
          .max(256),
        locked: z.boolean(),
        references: z.array(id),
        masters: z.array(id),
      })
      .passthrough(),
    assets: z.record(id, asset),
    styleFamilyPalettes: familyPalettes.optional(),
    styleFamilyFinishes: familyFinishes.optional(),
    styleFamilyRecipeNames: familyRecipeNames.optional(),
    propBrushPresets:brushPresetsSchema.optional(),
    materialBrushPresets:materialBrushPresetsSchema.optional(),
  })
  .passthrough()

function references(p) {
  validateProjectDependencies(p)
  validateBrushPresets(p.propBrushPresets)
  validateMaterialBrushPresets(p.materialBrushPresets)
  const found = new Map()
  function add(key, length) {
    if (!key) return
    if (found.has(key) && found.get(key) !== length) check(false, 'Blob is used with incompatible dimensions')
    found.set(key, length)
  }
  for (const [key, a] of Object.entries(p.assets)) {
    check(a.id === key && a.projectId === p.id, 'Invalid project asset identity')
    const ids = new Set(a.layers.map((l) => l.id))
    check(ids.size === a.layers.length, 'Duplicate layer ID')
    validateClips(a)
    validateAttachments(a.layers)
    validateSkeleton(a, ids)
    validateGameMetadata(a)
    validateFamilyState(a)
    if(a.terrainPath)validateSavedTerrainPath(a.terrainPath)
    if(a.modularComponent)normalizeModularComponent(a.modularComponent,a.width,a.height)
    if(a.buildingConstruction)validateBuildingConstruction(a.buildingConstruction)
    // Every saved scene uses the same strict supported scene contract, not
    // only those opting into native carry or field actions. No metadata rewrite.
    if(a.sceneStage!==undefined)sceneStageSchema.parse(a.sceneStage)
    if(a.sceneStage?.player?.carry!==undefined){
      const scene=sceneSchema.parse(a.sceneStage),player=scene.player,carry=player.carry,prop=scene.props[carry.propIndex]
      check(player.directionMode==='eight'&&player.anchorMode==='authored'&&Number.isFinite(player.walkSpeed)&&Number.isFinite(player.walkProjectionY)&&carry.carrySpeed<=player.walkSpeed, 'Invalid saved native carry player configuration')
      check(prop&&prop.anchor&&!prop.style&&!prop.collision&&!prop.collisionFootprints&&!p.assets[prop.assetId]?.styleFamily&&p.assets[prop.assetId]?.frames.length===1, 'Invalid saved native carry prop')
      const actor=p.assets[player.assetId],views=actor?.directionSet?.members
      check(views&&Object.keys(views).length===8&&Object.values(views).every(id=>p.assets[id]&&a.references.includes(id))&&a.references.includes(prop.assetId), 'Missing saved native carry asset references')
      if(carry.mode==='three')for(const direction of ['down','left','right']){
        const view=p.assets[views[direction]]
        check(view?.layers.filter(l=>l.name==='Wooden floor crate').length===1&&['floor-pickup','floor-putdown','carry-idle','carry-walk'].every(tag=>view.clips?.some(c=>c.tag===tag&&c.direction===direction)), 'Missing saved directional carry clips or object layer')
      }
    }
    if(a.sceneStage?.player?.field!==undefined){
      const scene=sceneSchema.parse(a.sceneStage),player=scene.player,field=player.field
      const map=p.assets[scene.mapId],atlas=p.assets[map?.atlasId]
      check(!player.carry&&player.directionMode==='eight'&&player.anchorMode==='authored'&&Number.isFinite(player.walkSpeed)&&Number.isFinite(player.walkProjectionY), 'Invalid saved native field player configuration')
      check(map?.grid?.length&&map.tileSize===32&&atlas?.tileset?.tileSize===32&&map.width===a.width&&map.height===a.height&&a.references.includes(map.id), 'Invalid saved native field map')
      check(new Set(field.cells.map(cell=>cell.join(','))).size===field.cells.length&&field.cells.every(([x,y])=>x>=0&&y>=0&&x<map.grid[0].length&&y<map.grid.length&&!scene.blocked.some(([u,v])=>u===x&&v===y)), 'Invalid saved native field cells')
      check(field.dugAssetId!==field.wetAssetId&&[field.dugAssetId,field.wetAssetId].every(id=>{
        const tile=p.assets[id]
        return a.references.includes(id)&&tile?.width===32&&tile?.height===32&&tile.frames.length===1&&!tile.atlasId&&!tile.tileset&&!tile.sceneStage&&!tile.styleFamily
      }), 'Missing or invalid saved native field tile references')
      const views=p.assets[player.assetId]?.directionSet?.members
      check(views&&Object.keys(views).length===8&&Object.values(views).every(id=>p.assets[id]&&a.references.includes(id)), 'Missing saved native field actor references')
      if(field.cultivation){
        const c=field.cultivation
        check(field.mode==='down-left-right'&&new Set(c.ripeCells.map(cell=>cell.join(','))).size===c.ripeCells.length&&c.ripeCells.every(([x,y])=>field.cells.some(([u,v])=>u===x&&v===y)), 'Invalid saved cultivation cells or mode')
        check(new Set([field.dugAssetId,field.wetAssetId,c.seedAssetId,c.cropAssetId]).size===4&&[c.seedAssetId,c.cropAssetId].every(id=>{
          const tile=p.assets[id];return a.references.includes(id)&&tile?.width===32&&tile?.height===32&&tile.frames.length===1&&!tile.atlasId&&!tile.tileset&&!tile.sceneStage&&!tile.styleFamily
        }), 'Missing or invalid saved cultivation overlay references')
        check(['plant','harvest'].every(tag=>p.assets[views.down]?.clips?.some(clip=>clip.tag===tag&&clip.direction==='down'&&!clip.loop)), 'Missing saved cultivation action clips')
      }
      for(const direction of nativeFieldDirections(field.mode)){
        const view=p.assets[views[direction]]
        check(['dig','water'].every(tag=>view.clips?.some(c=>c.tag===tag&&c.direction===direction&&!c.loop)), 'Missing saved native field action clips')
      }
    }
    if(a.sceneStage?.pathOverlay){
      const map=p.assets[a.sceneStage.mapId]
      check(map?.atlasId && map.width===a.width && map.height===a.height,'Path overlay scene map dimensions do not match')
      validateScenePathOverlay(p,a.sceneStage,a.width,a.height)
      check(a.references.includes(a.sceneStage.pathOverlay.assetId),'Missing scene path overlay reference')
    }
    check(
      a.references.every((ref) => Object.hasOwn(p.assets, ref)),
      'Missing asset reference',
    )
    const authored=a.tileset?.authored
    if(authored?.distribution==='quiet'||authored?.variantWeights!==undefined){
      check(a.tileset.rendererRevision===4&&a.tileset.system==='blob47'&&Array.isArray(authored.variants),'Invalid quiet authored atlas')
      const normalized=normalizeVariantDistribution(authored.distribution,authored.variantWeights,
        1+authored.variants.filter(v=>v.mask===255).length,1+authored.variants.filter(v=>v.mask===null).length)
      check(JSON.stringify(normalized)===JSON.stringify(authored.variantWeights),'Saved quiet variant weights are not canonical')
    }
    if (a.atlasId) check(Object.hasOwn(p.assets, a.atlasId), 'Missing tile atlas')
    if(a.variantOverrides!==undefined){
      check(a.variantOverrides.length>0&&a.tileSize===32&&a.width===a.grid?.[0]?.length*32&&a.height===a.grid?.length*32,'Invalid saved manual variant map')
      const normalized=normalizeVariantOverrides(a.variantOverrides,a.grid,p.assets[a.atlasId]?.tileset)
      check(JSON.stringify(normalized)===JSON.stringify(a.variantOverrides),'Saved manual variant ordering is not canonical')
    }
    const length = a.width * a.height * 4
    add(a.selection, length)
    check(!a.protectedRegions?.length || (a.width<=256&&a.height<=256), 'Protected regions exceed canvas limits')
    for (const r of a.protectedRegions??[]) add(r.mask, length)
    check(!a.materialMasks?.length || (a.width<=256&&a.height<=256), 'Named material masks exceed canvas limits')
    for (const r of a.materialMasks??[]) add(r.mask, length)
    for (const l of a.layers) {
      add(l.pixels, length)
      add(l.mask, length)
      if (l.vector) {
        add(l.vector.blob, 0)
        add(l.vector.original, length)
      }
    }
    for (const f of a.frames) {
      if (f.layerOrder) {
        check(
          new Set(f.layerOrder).size === f.layerOrder.length && f.layerOrder.every((id) => ids.has(id)),
          'Invalid frame layer order',
        )
      }
      for (const [layerId, over] of Object.entries(f.overrides)) {
        check(ids.has(layerId), 'Frame refers to a missing layer')
        add(over.pixels, length)
      }
    }
  }
  check(
    p.style.references.every((ref) => Object.hasOwn(p.assets, ref)) &&
      p.style.masters.every((ref) => Object.hasOwn(p.assets, ref)),
    'Missing style reference',
  )
  return found
}

function validateSkeleton(asset, layerIds) {
  if (!asset.skeleton) {
    check(!asset.poseLibrary?.length, 'Saved poses require a skeleton')
    check(asset.frames.every(frame => !Object.keys(frame.bonePose ?? {}).length && !Object.keys(frame.ikTargets ?? {}).length),
      'Frame skeletal channels require a skeleton')
    return
  }
  const { bones, chains, bindings } = asset.skeleton
  const parents = new Map(), byId = new Map()
  for (const bone of bones) {
    // The authoring API creates one root, then children of existing bones.
    // Preserve that same invariant for portable input; parent order also
    // rules out cycles without an unbounded traversal.
    check(!parents.has(bone.id) &&
      (parents.size ? !!bone.parentId && parents.has(bone.parentId) : bone.parentId === undefined),
      'Invalid skeleton hierarchy: exactly one root and parents before children are required')
    parents.set(bone.id, bone.parentId)
    byId.set(bone.id, bone)
  }
  const chainIds = new Set(), driven = new Set()
  for (const chain of chains) {
    check(
      !chainIds.has(chain.id) && parents.get(chain.lowerId) === chain.upperId && parents.get(chain.endId) === chain.lowerId,
      'Invalid skeleton IK chain',
    )
    // Match skeleton.add_chain: each rotationally driven joint has a
    // single IK owner, and the two rest links must have measurable length.
    // End-effectors can be roots of other chains; only upper/lower joints
    // are driven by this chain.
    check([chain.upperId, chain.lowerId].every(id => !driven.has(id)),
      'A joint can be driven by only one IK chain')
    check([chain.lowerId, chain.endId].every(id => {
      const length = Math.hypot(...byId.get(id).offset)
      return Number.isFinite(length) && length > 0
    }), 'IK bones need nonzero finite rest lengths')
    chainIds.add(chain.id)
    driven.add(chain.upperId)
    driven.add(chain.lowerId)
  }
  const boundLayers = new Set()
  for (const binding of bindings) {
    const { layerId, boneId, mesh } = binding
    check(layerIds.has(layerId) && parents.has(boneId) && !boundLayers.has(layerId), 'Invalid skeleton layer binding')
    if (mesh) validateLayerMesh(asset, binding, mesh)
    boundLayers.add(layerId)
  }
  const poses = asset.poseLibrary ?? []
  check(new Set(poses.map(({ name }) => name)).size === poses.length, 'Duplicate saved pose name')
  for (const frame of [...asset.frames, ...poses]) {
    check(Object.keys(frame.bonePose ?? {}).every((id) => parents.has(id)), 'Frame refers to a missing bone')
    check(Object.keys(frame.ikTargets ?? {}).every((id) => chainIds.has(id)), 'Frame refers to a missing IK chain')
    orderedIkChains(asset.skeleton, frame.ikTargets)
  }
}

function protectedMaskKeys(p) {
  return new Set(Object.values(p.assets).flatMap(a=>(a.protectedRegions??[]).map(r=>r.mask)))
}
function materialMaskKeys(p) {
  return new Set(Object.values(p.assets).flatMap(a=>(a.materialMasks??[]).map(r=>r.mask)))
}
function validateProtectedMask(data) {
  let nonempty=false
  for(let i=0;i<data.length;i+=4){
    const value=data.readUInt32BE(i)
    check(value===0||value===0xffffffff, 'Invalid protected region mask')
    if(value)nonempty=true
  }
  check(nonempty,'Empty protected region mask')
}

// Bound output before allocating the decompressed buffer. Reject extra
// bytes after the DEFLATE stream as well as invalid length/content hashes.
function inflateProjectBlob(encoded,length,remaining) {
  const limit = Math.min(length || projectVectorLimit,remaining)
  check(limit>0&&(!length||length<=remaining),'Project file exceeds 48 MiB of decoded content. '+projectSizeHelp)
  let inflated
  try {
    inflated=inflateRawSync(encoded,{maxOutputLength:limit,info:true})
  } catch {
    check(false,'Invalid or oversized compressed project blob')
  }
  check(inflated.engine.bytesWritten===encoded.length,'Trailing compressed project blob data')
  return inflated.buffer
}
const base64Length=n=>Math.ceil(n/3)*4
function decodeProjectBase64(encoded,limit,message) {
  check(typeof encoded==='string'&&encoded.length<=base64Length(limit)&&encoded.length%4===0,message)
  const data=Buffer.from(encoded,'base64')
  check(data.length<=limit&&data.toString('base64')===encoded,message)
  return data
}
export function exportProjectFile(p, db, selection) {
  const required = references(project.parse(p)), protectedKeys=protectedMaskKeys(p), materialKeys=materialMaskKeys(p)
  // The historical v1 path remains deterministic and byte-for-byte identical.
  // Keep v1 raw strings only while it can still fit; v2 uses the existing
  // bounded, verified native DEFLATE content rather than re-encoding pixels.
  const legacy={},compressed={}
  let total=0,legacyPossible=true,compressedBytes=0
  const metadataBytes=Buffer.byteLength(JSON.stringify(p))
  check(metadataBytes<projectFileLimit,'Project metadata exceeds the portable archive budget. '+projectSizeHelp)
  const knownBytes=[...required.values()].reduce((sum,length)=>sum+length,0)
  check(knownBytes<=projectRawLimit,'Project file exceeds 48 MiB of decoded content. '+projectSizeHelp)
  for(const [key,length] of required){
    const row=db.prepare('SELECT data FROM blobs WHERE id=? AND length(data)<=?').get(key,projectFileLimit)
    check(row,'Missing or oversized project blob')
    const data=inflateProjectBlob(row.data,length,projectRawLimit-total)
    check((!length||data.length===length)&&digest(data)===key,'Invalid project blob')
    if(!length)validateVectorSvg(data)
    if(protectedKeys.has(key))validateProtectedMask(data)
    if(materialKeys.has(key))validateMaterialMask(data)
    total+=data.length
    check(total<=projectRawLimit,'Project file exceeds 48 MiB of decoded content. '+projectSizeHelp)
    if(total>legacyProjectRawLimit&&legacyPossible){
      legacyPossible=false
      for(const key of Object.keys(legacy))delete legacy[key]
    }
    if(legacyPossible)legacy[key]=data.toString('base64')
    // An exact upper bound on the serialized entry's bytes: ASCII hash,
    // quoted key/value, separators and optional comma. Metadata added once.
    compressedBytes+=base64Length(row.data.length)+key.length+6
    check(metadataBytes+compressedBytes<projectFileLimit,'Project file exceeds 24 MiB portable archive budget. '+projectSizeHelp)
    compressed[key]=Buffer.from(row.data).toString('base64')
  }
  let data=legacyPossible?Buffer.from(JSON.stringify({format:'spriteforge-project',version:1,project:p,blobs:legacy})):null
  if(!data||data.length>legacyProjectFileLimit){
    validateImportedProjectMetadata(p,{legacy:false})
    data=Buffer.from(JSON.stringify({format:'spriteforge-project',version:2,encoding:'deflate-raw',project:p,blobs:compressed}))
  }
  check(data.length<=projectFileLimit,'Project file exceeds 24 MiB portable archive budget. '+projectSizeHelp)
  return {data:data.toString('base64'),mimeType:'application/json',fileName:p.id+(selection?'-selection':'')+'.spriteforge',
    ...(selection?{selection:{...selection,rawBytes:total,portableBytes:data.length}}:{})}
}

function validateSceneReplay(ctx,a) {
  const stage=prepareSceneStage(ctx,{assetId:a.id})
  if(stage.graph)check(ctx.store.render(a).data.equals(stage.preview.data),
    'Saved graph scene preview is stale or edited. Reopen and review the scene before export.')
}
register(
  'project.export_file',
  'Export the current editable project as a portable Spriteforge file.',
  { assetIds: z.array(id).min(1).max(64).optional() },
  {},
  ({ p, store }, {assetIds}) => {
    if(assetIds===undefined){
      validateGraphSceneBudget(p)
      for(const a of Object.values(p.assets))if(a.sceneStage?.worldGraph!==undefined||a.sceneStage?.terrainCollision!==undefined||a.sceneStage?.player?.field?.cultivation||a.sceneStage?.props?.some(prop=>prop.animation!==undefined))validateSceneReplay({p,store},a)
      return exportProjectFile(p,store.db)
    }
    const {copy,selection}=selectProjectAssets(p,assetIds,store)
    return exportProjectFile(copy,store.db,selection)
  },
  'read',
)

register(
  'project.import_file',
  'Import an editable project file as a separate project.',
  { data: z.string().max(projectBase64Limit), name: label.optional() },
  {},
  (c, o) => {
    const file=decodeProjectBase64(o.data,projectFileLimit,'Invalid or oversized project file encoding')
    let archive
    try {
      archive=JSON.parse(file.toString('utf8'))
    } catch {
      check(false,'Invalid project file')
    }
    check(archive?.format==='spriteforge-project'&&(archive.version===1||archive.version===2),'Unsupported project file')
    const v2=archive.version===2
    check(v2?archive.encoding==='deflate-raw':file.length<=legacyProjectFileLimit,'Invalid project format or archive size')

    const metadataWarning=validateImportedProjectMetadata(archive.project,{legacy:!v2})
    const p = project.parse(archive.project),
      required = references(p), protectedKeys=protectedMaskKeys(p), materialKeys=materialMaskKeys(p)
    check(archive.blobs&&typeof archive.blobs==='object'&&!Array.isArray(archive.blobs),'Missing project blobs')
    if(v2)check(Object.keys(archive.blobs).length===required.size&&Object.keys(archive.blobs).every(key=>required.has(key)),'Unexpected or missing compressed project blob')
    const budget=v2?projectRawLimit:legacyProjectRawLimit
    validateGraphSceneBudget(p)
    check([...required.values()].reduce((sum,length)=>sum+length,0)<=budget,'Project file exceeds decoded content budget. '+projectSizeHelp)
    let total=0
    for(const [key,length] of required){
      const encoded=archive.blobs[key]
      const raw=decodeProjectBase64(encoded,v2?projectFileLimit:legacyProjectRawLimit,'Invalid project blob encoding')
      const data=v2?inflateProjectBlob(raw,length,budget-total):raw
      total+=data.length
      check(total<=budget&&(!length||data.length===length)&&(length||data.length<=projectVectorLimit)&&digest(data)===key,'Invalid project blob')
      if(!length)validateVectorSvg(data)
      if(protectedKeys.has(key))validateProtectedMask(data)
      if(materialKeys.has(key))validateMaterialMask(data)
      c.store.put({data})
    }
    p.id = uid()
    if (o.name) p.name = o.name
    for (const a of Object.values(p.assets)) a.projectId = p.id
    // Field scenes opt into a runtime state contract backed by exact raster and
    // animation contact geometry. Recheck imported blobs before the new
    // project is saved; legacy files avoid this additional rendering.
    for(const a of Object.values(p.assets))if(a.sceneStage?.worldGraph!==undefined||a.sceneStage?.terrainCollision!==undefined||a.sceneStage?.player?.field!==undefined||a.sceneStage?.props?.some(prop=>prop.animation!==undefined))
      validateSceneReplay({p,store:c.store},a)
    c.store.save(p, null, 'Import project file',{legacyMetadata:archive.version===1})
    c.p = p
    return { id: p.id, name: p.name, ...(metadataWarning?{metadataWarning}:{}) }
  },
  'control',
)
