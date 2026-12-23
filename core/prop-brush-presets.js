import {id,label,register,tools,z} from './registry.js'
import {digest,findAsset,uid} from './store.js'
import {bounds,check} from './raster.js'
import {sceneSchema} from './scene-stage.js'
import {propBrushMembers,propBrushPoints,propBrushAllowedCells} from './scene-prop-brush.js'
import {brushPresetRecordSchema,brushPresetSettingsSchema,validateBrushPresets} from './prop-brush-preset-schema.js'

function fingerprint(ctx,m){
  const a=findAsset(ctx.p,m.assetId)
  check(!a.atlasId&&!a.tileset&&!a.sceneStage&&!a.styleFamily&&a.width<=256&&a.height<=256&&a.frames.length===1,
    'Choose a static standalone prop sprite up to 256×256')
  check(!(m.collision&&m.collisionFootprints),'Choose one collision contract per brush preset member')
  const r=ctx.store.render(a)
  check(bounds(r),'Prop has no visible pixels')
  check(m.anchor[0]<=r.w&&m.anchor[1]<=r.h,'Native prop anchor is outside the sprite')
  // Pin actual rendered native pixels + placement-relevant authored metadata,
  // not an asset version counter that would reject selection/rename changes.
  return digest(Buffer.concat([Buffer.from(JSON.stringify([r.w,r.h,a.pivot??null,a.anchor??null,a.collision??null,
    a.pixelScale??null,a.worldScale??null,a.tileSize??null,a.perspective??null,m])),r.data]))
}
function publicPreset(ctx,row,memo=new Map()){
  const issues=[]
  for(const [i,m] of row.members.entries()){
    if(!Object.hasOwn(ctx.p.assets,m.assetId)){issues.push({assetId:m.assetId,reason:'missing'});continue}
    // Scope memoization to one synchronous read. Same asset with different
    // declared anchors/colliders must still be fingerprinted independently.
    const key=JSON.stringify(m)
    if(!memo.has(key)){
      try{memo.set(key,fingerprint(ctx,m))}
      catch{memo.set(key,null)}
    }
    const current=memo.get(key)
    if(current===null)issues.push({assetId:m.assetId,reason:'invalid'})
    else if(current!==row.pins[i].fingerprint)issues.push({assetId:m.assetId,reason:'changed'})
  }
  return {id:row.id,name:row.name,members:row.members,settings:row.settings,
    status:issues.some(i=>i.reason==='missing')?'missing':issues.length?'stale':'ready',issues}
}
function find(ctx,id){
  const row=(ctx.p.propBrushPresets??[]).find(r=>r.id===id)
  check(row,'Brush preset not found','NOT_FOUND');return row
}
const settings={radius:24,requestedCount:6,minSpacing:32,seed:42,maxNeighborDistance:96,allowedTerrain:['0']}
const example={name:'Forest shrubs',members:[{assetId:'shrub',anchor:[16,31]}],settings}
register('scene.prop_brush_preset.save',
 'Save or explicitly update a named project brush preset using existing native prop member contracts and brush controls. No pixel copies; pins current rendered artwork and placement-related metadata. One project revision/Undo; update explicitly to refresh stale members.',
 {name:label,presetId:id.optional(),members:propBrushMembers,settings:brushPresetSettingsSchema},example,(ctx,o)=>{
   const rows=ctx.p.propBrushPresets??[]
   check(o.presetId?rows.some(r=>r.id===o.presetId):rows.length<32,'Unknown preset or 32 preset limit reached')
   const row=brushPresetRecordSchema.parse({id:o.presetId??uid(),name:o.name.trim(),members:o.members,settings:o.settings,
     pins:o.members.map(m=>({assetId:m.assetId,fingerprint:fingerprint(ctx,m)}))})
   const next=o.presetId?rows.map(r=>r.id===row.id?row:r):[...rows,row]
   validateBrushPresets(next)
   ctx.p.propBrushPresets=next
   return {preset:publicPreset(ctx,row)}
 })
register('scene.prop_brush_preset.list','List named project brush presets, member contracts and ready/stale/missing states without copying pixels.',
 {},{},ctx=>{const rows=ctx.p.propBrushPresets??[],memo=new Map();return {total:rows.length,presets:rows.map(row=>publicPreset(ctx,row,memo))}},'read')
register('scene.prop_brush_preset.get','Read one preset including current member readiness.',{presetId:id},{presetId:'forest'},
 (ctx,o)=>({preset:publicPreset(ctx,find(ctx,o.presetId))}),'read')
register('scene.prop_brush_preset.delete','Remove a project brush preset only; assets and scenes are untouched. One Undo.',{presetId:id},{presetId:'forest'},
 (ctx,o)=>{find(ctx,o.presetId);ctx.p.propBrushPresets=ctx.p.propBrushPresets.filter(row=>row.id!==o.presetId);return {presetId:o.presetId}})
register('scene.prop_brush_preset.preview',
 'Apply a ready saved brush preset as a read-only scene draft using the existing prop brush. Stale or missing members reject; no automatic replacement, refresh, or scene save.',
 {presetId:id,scene:sceneSchema.optional(),assetId:id.optional(),points:propBrushPoints,allowedCells:propBrushAllowedCells},
 {presetId:'forest',assetId:'scene',points:[[100,120],[140,140]]},(ctx,o)=>{
   const row=find(ctx,o.presetId),status=publicPreset(ctx,row)
   check(status.status==='ready','Brush preset has '+status.status+' members; review and save the preset again','CONFLICT')
   const tool=tools.get('scene.prop_brush.preview')
   return tool.run(ctx,tool.schema.parse({projectId:ctx.p.id,scene:o.scene,assetId:o.assetId,points:o.points,
     allowedCells:o.allowedCells,members:row.members,...row.settings}))
 },'read')
