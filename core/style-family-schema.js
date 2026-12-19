import { z, id, label, rgb } from './registry.js'
import { check } from './raster.js'

export const familyStyles = Object.freeze([
  { id: 'flat', label: 'Flat' },
  { id: 'cartoon', label: 'Cartoon' },
  { id: 'wash', label: 'Color Wash' },
  { id: 'ink', label: 'Ink' },
  { id: 'neon', label: 'Neon' },
])
export const styleId = z.enum(familyStyles.map((s) => s.id))
export const roleNames = ['base', 'light', 'shade', 'accent', 'glass', 'ink', 'detail',
  'foliage', 'foliageLight', 'foliageShade', 'stone', 'stoneLight', 'stoneShade']
export const roleId = z.enum(roleNames)
export const familyColors = z.partialRecord(roleId,rgb)
export const familyPalettes = z.partialRecord(styleId,familyColors)
export const paletteRecipe = z.strictObject({
  schema:z.literal('spriteforge.linked-palettes.v1'),
  palettes:familyPalettes,
})

const fraction = z.number().min(0).max(1)
const gradientCoordinate = z.number().min(-8).max(8)
const gradientStop = z.strictObject({ offset:fraction, opacity:fraction, role:roleId })
const matrixPart=z.number().min(-32).max(32)
const gradientBase = {
  transform:z.tuple([matrixPart,matrixPart,matrixPart,matrixPart,matrixPart,matrixPart])
    .refine(([a,b,c,d])=>Math.abs(a*d-b*c)>1e-10).optional(),
  stops:z.array(gradientStop).min(2).max(12).refine(stops=>stops.every((s,i)=>i===0||s.offset>=stops[i-1].offset)),
}
const familyGradient = z.discriminatedUnion('kind',[
  z.strictObject({...gradientBase,kind:z.literal('linear'),
    coords:z.tuple([gradientCoordinate,gradientCoordinate,gradientCoordinate,gradientCoordinate])}),
  z.strictObject({...gradientBase,kind:z.literal('radial'),
    coords:z.tuple([gradientCoordinate,gradientCoordinate,z.number().gt(0).max(8),gradientCoordinate,gradientCoordinate])}),
])
const coordinates = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 }
const token = /[MLHVQCZ]|-?(?:\d+(?:\.\d+)?|\.\d+)/g

export function validFamilyPath(d) {
  const parts = d.match(token) ?? []
  if (parts.length > 525 || parts[0] !== 'M' || d.replace(token, '').replace(/[\s,]/g, '') !== '') return false
  let drawing = false
  for (let i = 0; i < parts.length;) {
    const cmd = parts[i++]
    const length = coordinates[cmd]
    if (length === undefined || i + length > parts.length) return false
    if (cmd === 'M') drawing = true
    else if (!drawing) return false
    if (cmd === 'Z') drawing = false
    for (let j = 0; j < length; j++) {
      const n = Number(parts[i++])
      if (!Number.isFinite(n) || Math.abs(n) > 2048) return false
    }
  }
  return true
}
export const familyPath = z.string().min(5).max(2048).refine(validFamilyPath, 'Use explicit absolute M, L, H, V, Q, C and Z commands')
const regionPath=z.strictObject({
  d:familyPath,rule:z.literal('evenodd').optional(), color:rgb.optional(),opacity:fraction.optional(),
})
const regionUnits=z.enum(['userSpaceOnUse','objectBoundingBox'])
const plainRegion={
  units:regionUnits, paths:z.array(regionPath).min(1).max(8),
}
const regionBox=z.tuple([z.number().min(-4).max(4),z.number().min(-4).max(4),z.number().gt(0).max(8),z.number().gt(0).max(8)])
const familyEffects=z.strictObject({
  clip:z.strictObject(plainRegion).optional(),
  mask:z.strictObject({...plainRegion,mode:z.enum(['alpha','luminance']), region:regionBox.optional()}).optional(),
  blur:z.number().gt(0).max(16).optional(),
  shadow:z.strictObject({dx:z.number().min(-64).max(64),dy:z.number().min(-64).max(64),
    softness:z.number().min(0).max(16),color:rgb,opacity:fraction}).optional(),
  filterRegion:regionBox.optional(),
}).refine(e=>!(e.blur&&e.shadow)&&(!e.filterRegion||e.blur||e.shadow),'Use one filter and its optional region')
export const familyLayers = z.array(z.strictObject({
  name: label,
  effects: familyEffects.optional(),
  paths: z.array(z.strictObject({ id, d: familyPath, role: roleId, fillRule: z.literal('evenodd').optional(), gradient: familyGradient.optional(), effects: familyEffects.optional(), lettering:z.literal(true).optional() })).min(1).max(48),
})).min(1).max(12).refine((layers) => {
  const ids = layers.flatMap(({ paths }) => paths.map(({ id }) => id))
  return ids.length <= 96 && ids.length === new Set(ids).size
}, 'Use 1–96 unique shape IDs per family').refine(layers=>{
  const effects=layers.flatMap(l=>[l.effects,...l.paths.map(p=>p.effects)]).filter(Boolean)
  const regions=effects.flatMap(e=>[...(e.clip?.paths??[]),...(e.mask?.paths??[])])
  return regions.length<=160&&regions.reduce((total,p)=>total+p.d.length,0)<=120_000
}, 'Simplify SVG masks and clips: up to 160 contours and 120 KB of geometry')
export const familyFinish = z.strictObject({
  outline:z.number().min(0).max(3).optional(),
  shadow:z.number().min(0).max(.5).optional(),
  texture:z.number().min(0).max(1).optional(),
})
export const familyFinishes = z.partialRecord(styleId,familyFinish)
export const familyRecipeNames = z.partialRecord(styleId,label)
export const finishRecipe = z.strictObject({
  schema:z.literal('spriteforge.linked-style-recipe.v1'),name:label,style:styleId,
  colors:familyColors,finish:familyFinish,
})
export const styleFamily = z.strictObject({
  revision:z.union([z.literal(1),z.literal(2)]),activeStyle:styleId,layers:familyLayers,finishes:familyFinishes.optional(),
})
export function validateFamilyState(a) {
  if (!a.styleFamily) return
  const family = styleFamily.parse(a.styleFamily)
  check(a.width <= 512 && a.height <= 512 && a.frames.length === 1 && !a.skeleton && !a.rigs?.length &&
    !Object.keys(a.frames[0].overrides).length && !a.frames[0].layerOrder &&
    a.layers.length === family.layers.length && a.layers.every((l, i) =>
      l.name === family.layers[i].name && l.vector && l.vector.original === l.pixels &&
      !l.mask && !l.x && !l.y && !l.attachment && l.visible && !l.locked && l.opacity === 1 && l.blend === 'normal'),
    'Invalid linked style family state')
}
