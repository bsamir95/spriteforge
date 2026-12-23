import { id, int, label, rgb, z } from './registry.js'
import { check } from './raster.js'
import { normalizeBuildingPlan } from './building-footprint.js'

const roof = z.enum(['gable-x','gable-y','hip','shed','flat'])
const room = z.strictObject({
  id,x:int(0,7),y:int(0,7),width:int(1,8),height:int(1,8),roof,
  kind:z.enum(['room','porch','terrace']).default('room'),
  wallHeight:int(12,48).default(24),
})
export const buildingPlanSchema=z.strictObject({width:int(1,8),height:int(1,8),rooms:z.array(room).min(1).max(64)})
const names=['outline','woodD','wood','woodL','plasterD','plaster','plasterL','stoneD','stone','stoneL','roofD','roof','roofL','glassD','glass','glassL','shade']
const palette=z.strictObject(Object.fromEntries(names.map(k=>[k,rgb.transform(s=>s.toLowerCase()).optional()])))
export const buildingAppearanceSchema=z.strictObject({
  seed:int(0,2147483647).default(0),cellSize:z.union([z.literal(16),z.literal(24)]).default(24),
  roofPitch:int(4,12).default(8),facade:z.enum(['timber','plaster','stone']).default('plaster'),
  palette:palette.optional(),
})
export const buildingRecipeSchema=z.strictObject({
  name:label,plan:buildingPlanSchema,appearance:buildingAppearanceSchema.default({seed:0,cellSize:24,roofPitch:8,facade:'plaster'}),
})
const hash=z.string().regex(/^[a-f0-9]{64}$/)
const px=int(0,256)
const footprint=z.strictObject({x:px,y:px,width:int(1,256),height:int(1,256)})
const point=z.tuple([px,px])
export const buildingConstructionSchema=z.strictObject({
  schemaVersion:z.literal(1),recipe:buildingRecipeSchema,
  originalWidth:int(1,256),originalHeight:int(1,256),originalPivot:point,
  collisionRects:z.array(footprint).max(64),
  originalPixelSha256:hash,
  style:z.strictObject({perspective:z.literal('Three-quarter'),pixelScale:z.literal(1),worldScale:int(1,2048),
    lighting:z.literal('Upper left'),shadow:z.literal('Lower right'),locked:z.boolean(),palette:z.array(rgb).max(256),
    materialPalette:palette.optional()}),
})
export function validateBuildingConstruction(meta){
  const m=buildingConstructionSchema.parse(meta)
  normalizeBuildingPlan(m.recipe.plan)
  check(m.originalPivot[0]<=m.originalWidth&&m.originalPivot[1]<=m.originalHeight,'Building provenance pivot outside original canvas')
  for(let i=0;i<m.collisionRects.length;i++){
    const a=m.collisionRects[i]
    check(a.x+a.width<=m.originalWidth&&a.y+a.height<=m.originalHeight,'Building footprint outside original canvas')
    for(const b of m.collisionRects.slice(0,i))
      check(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'Building collision rectangles overlap')
  }
  return m
}
