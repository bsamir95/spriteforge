import { int, label, rgb, z } from './registry.js'
import { check } from './raster.js'
import { BUILDING_ROOF_COVERS, BUILDING_WINDOW_STYLES, BUILDING_DOOR_STYLES, BUILDING_ORNAMENTS, BUILDING_GABLE_DETAILS,doorClearanceGeometry } from './building-architecture.js'
import { normalizeBuildingPlan,buildingPlanSchema } from './building-footprint.js'
export { buildingPlanSchema }
const names=['outline','woodD','wood','woodL','plasterD','plaster','plasterL','stoneD','stone','stoneL','roofD','roof','roofL','glassD','glass','glassL','shade','woodH','plasterSide','roofShade','roofMid','brass']
const palette=z.strictObject(Object.fromEntries(names.map(k=>[k,rgb.transform(s=>s.toLowerCase()).optional()])))
export const buildingAppearanceSchema=z.strictObject({
  seed:int(0,2147483647).default(0),cellSize:z.union([z.literal(16),z.literal(24)]).default(24),
  roofPitch:int(4,12).default(8),facade:z.enum(['timber','plaster','stone']).default('plaster'),
  roofCover:z.enum(BUILDING_ROOF_COVERS).optional(),windowStyle:z.enum(BUILDING_WINDOW_STYLES).optional(),
  doorStyle:z.enum(BUILDING_DOOR_STYLES).optional(),ornament:z.enum(BUILDING_ORNAMENTS).optional(),
  gableDetail:z.enum(BUILDING_GABLE_DETAILS).optional(),chimney:z.literal('none').optional(),entrance:z.strictObject({x:int(0,7),y:int(0,7),side:z.enum(['s','e'])}).optional(),
  doorClearance:z.strictObject({width:int(3,64),height:int(3,64),margin:int(0,4).default(1)}).optional(),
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
  const norm=normalizeBuildingPlan(m.recipe.plan)
  const entrance=m.recipe.appearance.entrance
  if(entrance){
    const owner=norm.cells.find(c=>c.x===entrance.x&&c.y===entrance.y)
    const neighbor=norm.cells.find(c=>c.x===entrance.x+(entrance.side==='e'?1:0)&&c.y===entrance.y+(entrance.side==='s'?1:0))
    check(owner?.kind==='room'&&neighbor?.kind!=='room','Entrance must be on a visible exterior room wall')
    if(m.recipe.appearance.doorClearance)doorClearanceGeometry(m.recipe.appearance.doorStyle??'double',m.recipe.appearance.doorClearance,m.recipe.appearance.cellSize,owner.wallHeight)
  }
  check(m.originalPivot[0]<=m.originalWidth&&m.originalPivot[1]<=m.originalHeight,'Building provenance pivot outside original canvas')
  for(let i=0;i<m.collisionRects.length;i++){
    const a=m.collisionRects[i]
    check(a.x+a.width<=m.originalWidth&&a.y+a.height<=m.originalHeight,'Building footprint outside original canvas')
    for(const b of m.collisionRects.slice(0,i))
      check(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'Building collision rectangles overlap')
  }
  return m
}
