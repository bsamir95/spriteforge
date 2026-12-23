import {z} from 'zod'
import {check} from './raster.js'

const assetId=z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).refine(v=>v!=='__proto__','Reserved ID')
const basePng=z.string().min(4).max(87_384)
const hash=z.string().regex(/^[a-f0-9]{64}$/)
const node=z.strictObject({x:z.int().min(0).max(1023),y:z.int().min(0).max(1023),width:z.int().min(6).max(64)})
export const continuousPathRecipeSchema=z.strictObject({
  width:z.int().min(32).max(1024),
  height:z.int().min(32).max(1024),
  seed:z.int().min(0).max(2147483647).default(97),
  edgeStrength:z.int().min(0).max(2).default(1),
  paths:z.array(z.array(node).min(2).max(32)).min(1).max(16),
  contact:z.strictObject({color:z.string().regex(/^#[\da-fA-F]{6}$/)}).optional(),
})
export const pathSnapshotSchema=z.strictObject({
  foregroundPng:basePng,backgroundPng:basePng,
  foregroundVariantPngs:z.array(basePng).max(3).optional(),
  backgroundVariantPngs:z.array(basePng).max(3).optional(),
})
export const pathBaseTilesSchema=z.union([
  pathSnapshotSchema,
  z.strictObject({foregroundAssetId:assetId,backgroundAssetId:assetId,
    foregroundVariantAssetIds:z.array(assetId).max(3).optional(),
    backgroundVariantAssetIds:z.array(assetId).max(3).optional()}),
])
export const sourceHashesSchema=z.strictObject({
  foreground:z.array(hash).min(1).max(4),
  background:z.array(hash).min(1).max(4),
})
export const savedTerrainPathSchema=z.strictObject({
  schemaVersion:z.literal(1),recipe:continuousPathRecipeSchema,
  baseTiles:pathSnapshotSchema,sourceHashes:sourceHashesSchema,
})
export function normalizePathRecipe(input){
  const recipe=continuousPathRecipeSchema.parse(input)
  let count=0
  for(const path of recipe.paths){
    count+=path.length
    for(const [i,p] of path.entries()){
      check(p.x<recipe.width&&p.y<recipe.height,'Control point must lie within the canvas')
      check(i===0||p.x!==path[i-1].x||p.y!==path[i-1].y,'Consecutive control points must differ')
    }
  }
  check(count<=128,'Use at most 128 control points across the complete path network')
  if(recipe.contact)recipe.contact.color=recipe.contact.color.toLowerCase()
  return recipe
}
