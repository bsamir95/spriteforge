import {id,label,z} from './registry.js'
import {propBrushMembers,propBrushSettings} from './scene-prop-brush.js'
import {check} from './raster.js'

export const brushPresetSettingsSchema=z.strictObject(propBrushSettings)
export const brushPresetRecordSchema=z.strictObject({
  id,name:label,members:propBrushMembers,settings:brushPresetSettingsSchema,
  pins:z.array(z.strictObject({assetId:id,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)})).min(1).max(8)
})
export const brushPresetsSchema=z.array(brushPresetRecordSchema).max(32)
export function validateBrushPresets(rows){
  const ids=new Set(),names=new Set()
  for(const preset of rows??[]){
    const name=preset.name.trim().toLocaleLowerCase('en-US')
    check(name&&!ids.has(preset.id)&&!names.has(name),'Duplicate or empty brush preset identity')
    ids.add(preset.id);names.add(name)
    const mids=preset.members.map(m=>m.assetId)
    check(new Set(mids).size===mids.length,'Duplicate brush preset member')
    check(preset.pins.length===mids.length&&preset.pins.every((pin,i)=>pin.assetId===mids[i]),'Brush preset member pins do not match')
    check(preset.members.every(m=>!(m.collision&&m.collisionFootprints)),'Choose one collision contract per brush preset member')
    if(preset.settings.allowedTerrain)check(new Set(preset.settings.allowedTerrain).size===preset.settings.allowedTerrain.length,'Allowed terrain classes must be unique')
  }
}
