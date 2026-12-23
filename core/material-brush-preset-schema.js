// Project metadata contains only a bounded, explicitly named source-crop pin
// and brush settings. The native pixels remain in the editable source asset.
import { id, int, label, rgb, z } from './registry.js'
import { check } from './raster.js'

export const materialBrushSourceRectSchema=z.strictObject({x:int(0,255),y:int(0,255),width:int(1,32),height:int(1,32)})
export const materialBrushSettingsSchema=z.strictObject({baseColors:z.array(rgb).min(1).max(16),
  spacing:int(1,64).default(6),
  rotation:z.union([z.literal(0),z.literal(90),z.literal(180),z.literal(270)]).default(0),
  variation:z.enum(['fixed','mirror-x','mirror-xy']).default('fixed'),
  seed:int(0,2147483647).default(0),margin:int(0,3).default(1)})
export const materialBrushPresetSourceFields={sourceAssetId:id,sourceLayerId:id,sourceRect:materialBrushSourceRectSchema}
const fingerprint=z.string().regex(/^[a-f0-9]{64}$/)
export const materialBrushPresetRecordSchema=z.strictObject({
  id,name:label,...materialBrushPresetSourceFields,settings:materialBrushSettingsSchema,sourceFingerprint:fingerprint})
export const materialBrushPresetsSchema=z.array(materialBrushPresetRecordSchema).max(32)
export function validateMaterialBrushSettings(settings){
  check(new Set(settings.baseColors.map(c=>c.toLowerCase())).size===settings.baseColors.length,
    'Material brush preset base colors must be unique')
  return settings
}
export function validateMaterialBrushPresets(rows=[]){
  const ids=new Set(),names=new Set()
  for(const row of rows){
    const name=row.name.trim().toLocaleLowerCase('en-US')
    check(name&&!ids.has(row.id)&&!names.has(name),'Duplicate or empty material brush preset identity')
    ids.add(row.id);names.add(name)
    check(row.sourceRect.x+row.sourceRect.width<=256&&row.sourceRect.y+row.sourceRect.height<=256,'Material brush preset source rectangle exceeds native limit')
    validateMaterialBrushSettings(row.settings)
  }
  return rows
}
export const portableMaterialBrushSchema=z.strictObject({
  format:z.literal('spriteforge-material-brush'),version:z.literal(1),name:label,settings:materialBrushSettingsSchema,
  source:z.strictObject({width:int(1,32),height:int(1,32),rgba:z.string().min(4).max(5464),
    fingerprint,license:z.string().max(256).optional(),provenance:z.string().max(4096).optional()})
})
