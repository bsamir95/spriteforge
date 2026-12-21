import { createHash } from 'node:crypto'
import { splitSelectedPixels } from './advanced.js'
import { countChangedPixels, planReshapePixels } from './component-reshape.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { bitmap, blit, check, png } from './raster.js'
import { asset, id, int, label, register, result, tools, z } from './registry.js'
import { findAsset, findLayer } from './store.js'

const shape={...asset,layerId:id,name:label}
const reshapeShape={...shape,axis:z.enum(['x','y']),seam:int(0,255),amount:int(1,8)}
const example={assetId:'reference',layerId:'artwork',name:'Handle'}
const encode=image=>png(image).toString('base64')

function plan({p,store},o) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Component extraction requires a layer at 100% opacity with normal blending')
  check(a.selection,'Select component pixels on the canvas first')
  const raw=store.pixels(a,layer.pixels),{w,h}=raw
  const selection=store.pixels(a,a.selection), protectedMask=protectedRasterMask(store,a)
  const before=store.render(a)
  const others=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const effective=bitmap(w,h)
  let selectedPixels=0,protectedPixels=0,unselectedPixels=0
  for(let at=0;at<raw.data.length;at+=4){
    if(!raw.data[at+3])continue
    if(selection.data[at+3]<128){unselectedPixels++;continue}
    if(protectedMask?.data[at+3]){protectedPixels++;unselectedPixels++;continue}
    check(!others.data[at+3],'The selected component overlaps another visible layer')
    effective.data.writeUInt32BE(0xffffffff,at)
    selectedPixels++
  }
  check(selectedPixels>0,'Select at least one visible, unprotected pixel on this layer')
  check(unselectedPixels>0,'Select a component, not the entire contents of this layer')
  const remaining={...raw,data:Buffer.from(raw.data)}
  const component=splitSelectedPixels(remaining,effective)
  const rest=store.render(a,0,undefined,new Map([[layer.id,remaining]]))
  const metrics={selectedPixels,protectedPixels}
  const fingerprint=createHash('sha256')
    .update(JSON.stringify([a.id,layer.id,o.name,a.selection,a.protectedRegions,metrics]))
    .update(raw.data).update(effective.data).update(before.data).update(component.data).update(rest.data)
    .digest('hex')
  return {a,layer,before,component,rest,effective,remaining,protectedMask,metrics,fingerprint}
}

register('reference_component.preview',
  'Preview an explicitly selected component as a separate editable raster layer. Returns the original, isolated part and remaining composite; excludes saved protection. No edits or inference.',
  shape,example,(c,o)=>{
    const {before,component,rest,metrics,fingerprint}=plan(c,o)
    return {mimeType:'image/png',before:encode(before),component:encode(component),rest:encode(rest),metrics,fingerprint}
  },'read')

function saveSplit(c,o,{a,layer,before,component,effective,remaining},suffix='component') {
  const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · '+suffix})
  const copy=findAsset(c.p,assetId)
  copy.selection=c.store.put(effective)
  const {layerId}=tools.get('layer.split_selection').run(c,{assetId,layerId:layer.id,name:o.name})
  const frame=copy.frames[0]
  // For this static target only, the split tool has already made its new cels the base pixels.
  // Remove the redundant overrides so future Reference Studio edits can operate on both layers.
  for(const [id,pixels] of [[layer.id,remaining],[layerId,component]]){
    const base=findLayer(copy,id)
    const override=frame.overrides[id]
    check(override?.pixels===base.pixels&&Object.keys(override).length===1&&
      c.store.pixels(copy,base.pixels).data.equals(pixels.data),'Unexpected static split result')
    delete frame.overrides[id]
  }
  check(c.store.render(copy).data.equals(before.data),'Splitting this selection would change the original composite')
  return {copy,layerId}
}

register('reference_component.apply',
  'Separate a reviewed component into a named editable layer on a new copy. Requires its fingerprint and project version; original pixels and protected regions are retained, with one Undo.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the component before saving')
    const {a,layer,before,component,effective,remaining,metrics,fingerprint}=plan(c,o)
    check(o.fingerprint===fingerprint,'The component, name or selection changed; preview again','CONFLICT')
    const {copy,layerId}=saveSplit(c,o,{a,layer,before,component,effective,remaining})
    return {...result(copy,[layer.id,layerId]),layerId,metrics}
  })

function planSplitReshape(c,o) {
  const split=plan(c,o)
  const {replacement,finalMask,metrics:geometry}=planReshapePixels({
    raw:split.component,selection:split.effective,protectedMask:split.protectedMask,others:split.rest,
    overlapError:'The reshape would overlap artwork outside the selected component',
  },{...o,anchor:'center'})
  const after=blit({...split.rest,data:Buffer.from(split.rest.data)},replacement)
  const changedPixels=countChangedPixels(split.before,after)
  check(changedPixels>0,'The component would not visibly change')
  const metrics={...split.metrics,...geometry,changedPixels}
  const fingerprint=createHash('sha256')
    .update(JSON.stringify(['reference_component.reshape',split.fingerprint,o.axis,o.seam,o.amount,metrics]))
    .update(after.data).digest('hex')
  return {split,after,replacement,finalMask,metrics,fingerprint}
}

const reshapeExample={...example,axis:'x',seam:5,amount:2}
register('reference_component.reshape_preview',
  'Preview extracting a selected component and expanding it centered in one edit. Specify a seam on the leading half; amount applies per side. Returns original, isolated component, remaining artwork and final composite. No edits or inference.',
  reshapeShape,reshapeExample,(c,o)=>{
    const {split:{before,component,rest},after,metrics,fingerprint}=planSplitReshape(c,o)
    return {mimeType:'image/png',before:encode(before),component:encode(component),rest:encode(rest),after:encode(after),metrics,fingerprint}
  },'read')

register('reference_component.reshape_apply',
  'Save a reviewed component extraction and centered expansion as one editable copy, with one Undo. Requires the matching preview fingerprint and project version.',
  {...reshapeShape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},reshapeExample,(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the extraction and centered resize before saving')
    const {split,after,replacement,finalMask,metrics,fingerprint}=planSplitReshape(c,o)
    check(o.fingerprint===fingerprint,'The component, name or resize changed; preview again','CONFLICT')
    const {copy,layerId}=saveSplit(c,o,split,'component reshape')
    findLayer(copy,layerId).pixels=c.store.put(replacement)
    copy.selection=c.store.put(finalMask)
    check(c.store.render(copy).data.equals(after.data),'Saved resize does not match the preview')
    return {...result(copy,[split.layer.id,layerId]),layerId,metrics}
  })
