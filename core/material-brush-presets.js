import { createHash } from 'node:crypto'
import { asset,id,label,int,rgb,register,tools,z } from './registry.js'
import { uid } from './store.js'
import {check} from './raster.js'
import {sourceCrop} from './material-brush.js'
import {materialBrushSettingsSchema,materialBrushPresetRecordSchema,materialBrushPresetSourceFields,
 validateMaterialBrushSettings,validateMaterialBrushPresets,portableMaterialBrushSchema} from './material-brush-preset-schema.js'

const fingerprintSchema=z.string().regex(/^[a-f0-9]{64}$/)
const rgbKey=c=>Number.parseInt(c.slice(1),16)
const sourceFingerprint=im=>createHash('sha256').update(JSON.stringify([im.w,im.h])).update(im.data).digest('hex')
const settings=raw=>validateMaterialBrushSettings({...raw,baseColors:raw.baseColors.map(c=>c.toLowerCase())})
const example={name:'Native stone chips',sourceAssetId:'texture',sourceLayerId:'ink',sourceRect:{x:0,y:0,width:7,height:5},
  settings:{baseColors:['#927454'],spacing:9,rotation:0,variation:'fixed',seed:0,margin:1}}
const target={presetId:id,...asset,layerId:id,points:z.array(z.tuple([int(0,255),int(0,255)])).min(1).max(256),
  baseColors:z.array(rgb).min(1).max(16).optional()}
const targetExample={presetId:'stone-chips',assetId:'rock',layerId:'body',points:[[8,10],[20,12]]}
const portableLimit=65536
function paletteCompatible(p,settings,colors){
  if(!p.style.locked)return true
  const palette=new Set(p.style.palette.map(rgbKey))
  return [...settings.baseColors.map(rgbKey),...colors].every(c=>palette.has(c))
}
function requirePalette(p,s,colors){
  check(paletteCompatible(p,s,colors),'Brush preset source and base colors must exist in the locked project palette')
}
function readySource(c,row){
  const a=c.p.assets[row.sourceAssetId]
  if(!Object.hasOwn(c.p.assets,row.sourceAssetId))return {status:'missing',issues:['source asset missing']}
  if(!a.layers.some(l=>l.id===row.sourceLayerId))return {status:'missing',issues:['source layer missing']}
  let source
  try{source=sourceCrop(c,row)}catch{return {status:'stale',issues:['source crop is no longer a valid native texture']}}
  if(sourceFingerprint(source.im)!==row.sourceFingerprint)return {status:'stale',issues:['source crop pixels changed']}
  return {status:'ready',issues:[],source}
}
function readPreset(c,row,memo=new Map()){
  // No PNG/RGBA in list or get. Memoization lives only inside one read.
  const key=JSON.stringify([row.sourceAssetId,row.sourceLayerId,row.sourceRect,row.sourceFingerprint])
  if(!memo.has(key))memo.set(key,readySource(c,row))
  const {status,issues,source}=memo.get(key)
  return {...row,status,issues,...(source?{paletteCompatible:paletteCompatible(c.p,row.settings,source.colors)}:{})}
}
function find(c,presetId){
  const row=(c.p.materialBrushPresets??[]).find(p=>p.id===presetId)
  check(row,'Material brush preset not found','NOT_FOUND')
  return row
}
function save(c,row){
  const rows=c.p.materialBrushPresets??[],existing=rows.some(p=>p.id===row.id)
  check(existing||rows.length<32,'Material brush preset limit of 32 reached')
  const next=existing?rows.map(p=>p.id===row.id?row:p):[...rows,row]
  validateMaterialBrushPresets(next);c.p.materialBrushPresets=next
  return {preset:readPreset(c,row)}
}
function requireReady(c,row){
  const r=readySource(c,row)
  check(r.status==='ready','Material brush preset source is '+r.status+'; explicitly review and save again','CONFLICT')
  return r.source
}
register('material_brush_preset.save',
  'Save or explicitly refresh a named texture brush preset (max 32 per project). Pins the exact native source crop, not its surrounding layer or asset version. Stores brush settings only; no duplicate pixels. One Undo. Edits inside the source crop require explicit re-save.',
  {name:label,presetId:id.optional(),...materialBrushPresetSourceFields,settings:materialBrushSettingsSchema},example,(c,o)=>{
    if(o.presetId)find(c,o.presetId)
    const source=sourceCrop(c,o),s=settings(o.settings)
    requirePalette(c.p,s,source.colors)
    const row=materialBrushPresetRecordSchema.parse({id:o.presetId??uid(),name:o.name,sourceAssetId:o.sourceAssetId,
      sourceLayerId:o.sourceLayerId,sourceRect:o.sourceRect,settings:s,sourceFingerprint:sourceFingerprint(source.im)})
    return save(c,row)
  })
register('material_brush_preset.list','List native texture brush names, source-crop pins, settings, readiness and locked palette compatibility. No image copies.',
  {},{},c=>{const rows=c.p.materialBrushPresets??[],memo=new Map();return {total:rows.length,presets:rows.map(r=>readPreset(c,r,memo))}},'read')
register('material_brush_preset.get','Read one native texture brush preset with exact-crop readiness.',
  {presetId:id},{presetId:'stone-chips'},(c,o)=>({preset:readPreset(c,find(c,o.presetId))}),'read')
register('material_brush_preset.delete','Remove only the saved brush preset; source pixels and assets remain. One Undo.',
  {presetId:id},{presetId:'stone-chips'},(c,o)=>{find(c,o.presetId);c.p.materialBrushPresets=c.p.materialBrushPresets.filter(p=>p.id!==o.presetId);return {presetId:o.presetId}})

function delegate(c,o,tool){
  const row=find(c,o.presetId)
  requireReady(c,row)
  const entry=tools.get(tool)
  const args={projectId:c.p.id,assetId:o.assetId,layerId:o.layerId,points:o.points,
    sourceAssetId:row.sourceAssetId,sourceLayerId:row.sourceLayerId,sourceRect:row.sourceRect,...row.settings,
    ...(o.baseColors?{baseColors:o.baseColors}:{}),...(o.expectedVersion!==undefined?{expectedVersion:o.expectedVersion}:{}),
    ...(o.fingerprint?{fingerprint:o.fingerprint}:{})}
  // This is the actual shared reviewed material brush implementation, not a
  // second rasterizer or a nested engine transaction.
  return {presetId:row.id,...entry.run(c,entry.schema.parse(args))}
}
register('material_brush_preset.preview',
  'Replay a ready named brush on a new target/path using the actual material brush preview. Existing saved selection, exact opaque material eligibility, source palette and contour guards still apply. Optional explicit base-color override; stale/missing source rejects.',
  target,targetExample,(c,o)=>delegate(c,o,'material_brush.preview'),'read')
register('material_brush_preset.apply',
  'Apply the exact reviewed preset path via the existing material brush in one Undo. Requires expectedVersion and preview fingerprint. Stale or missing source rejects; no implicit source refresh.',
  {...target,fingerprint:fingerprintSchema},{...targetExample,fingerprint:'0'.repeat(64)},(c,o)=>delegate(c,o,'material_brush.apply'))

function portableData(o){
  // Canonical bounded base64 avoids Node's permissive decoding of arbitrary
  // encodings. The input is data only and never interpreted as executable code.
  const bytes=Buffer.from(o.data,'base64')
  check(bytes.length<=49000&&bytes.toString('base64')===o.data,'Invalid or oversized material brush file')
  let parsed;try{parsed=JSON.parse(bytes.toString('utf8'))}catch{check(false,'Invalid material brush JSON')}
  const result=portableMaterialBrushSchema.safeParse(parsed)
  check(result.success,'Invalid or unsupported material brush file')
  const doc=result.data,s=doc.source,data=Buffer.from(s.rgba,'base64')
  check(data.length===s.width*s.height*4&&data.toString('base64')===s.rgba,'Invalid native brush RGBA data')
  const im={w:s.width,h:s.height,data},colors=new Set()
  check(sourceFingerprint(im)===s.fingerprint,'Material brush source checksum mismatch')
  for(let i=0;i<data.length;i+=4){
    const alpha=data[i+3]
    check(alpha===0||alpha===255,'Portable brush texture must be fully opaque or transparent')
    if(alpha)colors.add(data.readUIntBE(i,3))
    else check(data.readUIntBE(i,3)===0,'Transparent brush texture must use canonical zero RGB')
  }
  check(colors.size,'Portable brush source is empty')
  return {doc,im,colors}
}
register('material_brush_preset.export',
  'Export a ready material brush as a self-contained bounded JSON recipe with only its native source crop and exact SHA256 pin. Separate editable source asset not required on import. Existing project and source unchanged.',
  {presetId:id},{presetId:'stone-chips'},(c,o)=>{
    const row=find(c,o.presetId),source=requireReady(c,row)
    check((source.a.license??'Unspecified').length<=256&&(source.a.provenance??'').length<=4096,
      'Brush source attribution exceeds portable metadata limit; shorten it explicitly before export')
    const doc=portableMaterialBrushSchema.parse({format:'spriteforge-material-brush',version:1,name:row.name,settings:row.settings,
      source:{width:source.im.w,height:source.im.h,rgba:source.im.data.toString('base64'),fingerprint:row.sourceFingerprint,
        license:source.a.license??'Unspecified',provenance:source.a.provenance??''}})
    const fileName=row.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60)||'material-brush'
    return {mimeType:'application/json',fileName:fileName+'.sfbrush.json',data:Buffer.from(JSON.stringify(doc,null,2)).toString('base64'),
      name:row.name,sourceFingerprint:row.sourceFingerprint}
  },'read')
register('material_brush_preset.import',
  'Import an explicitly supplied portable native texture brush JSON. Validate bounded exact crop RGBA, checksum and locked palette; create a separate editable texture source and named preset in one Undo. No renderer, no auto-approval, no existing source modifications.',
  {data:z.string().max(portableLimit),name:label.optional()},{data:'<base64 .sfbrush.json>'},(c,o)=>{
    const {doc,im,colors}=portableData(o),name=o.name??doc.name,s=settings(doc.settings)
    const rows=c.p.materialBrushPresets??[]
    check(rows.length<32,'Material brush preset limit of 32 reached')
    check(!rows.some(p=>p.name.toLocaleLowerCase('en-US')===name.toLocaleLowerCase('en-US')),'Duplicate material brush preset name')
    requirePalette(c.p,s,colors)
    const a=c.store.add(c.p,(name.slice(0,76)+' · texture source'),'Material brush textures',
      [{name:'Native texture',image:im}],{source:'Import',description:'Editable native texture crop restored from portable material brush.',
        license:doc.source.license??'Unspecified',provenance:doc.source.provenance??'Portable material brush',tags:['material-brush','native-texture']})
    const row=materialBrushPresetRecordSchema.parse({id:uid(),name,sourceAssetId:a.id,sourceLayerId:a.layers[0].id,
      sourceRect:{x:0,y:0,width:im.w,height:im.h},settings:s,sourceFingerprint:doc.source.fingerprint})
    return {...save(c,row),assetId:a.id,layerId:a.layers[0].id}
  })
