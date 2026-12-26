import {createHash} from 'node:crypto'
import {materials} from './content.js'
import {asset,id,register,result,rgb,tools,z} from './registry.js'
import {bitmap,check,color,hex,png} from './raster.js'
import {findAsset,findLayer} from './store.js'
import {analyzeMaterialRamp,materialSourceSwatches,mergedRampEdges} from './material-ramp.js'
import {protectedRasterMask} from './protected-regions.js'
import {materialRasterTarget} from './material-samples.js'

const part=z.strictObject({layerId:id,projectMaterial:z.enum(Object.keys(materials)),
  sourceColors:z.union([z.tuple([rgb,rgb,rgb]),z.tuple([rgb,rgb,rgb,rgb])])})
const fields={...asset,parts:z.array(part).min(2).max(6).refine(parts=>new Set(parts.map(p=>p.layerId)).size===parts.length,'Choose each reviewed layer once')}
const example={assetId:'workshop',parts:[{layerId:'frame',projectMaterial:'wood',sourceColors:['#382729','#6c4940','#986a4b']},
  {layerId:'window',projectMaterial:'glass',sourceColors:['#28405b','#548aab','#bed6dc']}]}
const encode=image=>png(image).toString('base64')
const luma=ink=>{const [r,g,b]=color(ink);return .2126*r+.7152*g+.0722*b}
register('reference_style.swatches',
  'List up to 24 exact isolated editable colors for a reviewed static layer (no canvas selection required), sorted dark to light, and saved project material ramps. No writes, material inference, or auto-labels.',
  {...asset,layerId:id,materialMaskId:id.optional().describe("Optional named material mask ID; only the reviewed canvas scope is used")},{assetId:'workshop',layerId:'frame'},(c,o)=>{
    const result=materialSourceSwatches(c,o,{wholeLayer:true,isolated:true})
    const allowed=new Set(c.p.style.palette.map(v=>v.toLowerCase()))
    const projectMaterials=Object.entries(c.p.style.materials??{}).filter(([name,tones])=>Object.hasOwn(materials,name)&&
      Array.isArray(tones)&&tones.length===4&&tones.every(v=>rgb.safeParse(v).success))
      .map(([name,tones])=>({name,tones,ordered:tones.every((v,i)=>!i||luma(tones[i-1])<luma(v)),paletteCompatible:tones.map(v=>!c.p.style.locked||allowed.has(v.toLowerCase()))}))
    return {...result,swatches:result.swatches.sort((a,b)=>luma(a.color)-luma(b.color)||a.color.localeCompare(b.color)),
      projectMaterials,styleVersion:c.p.style.version,paletteLocked:c.p.style.locked}
  },'read')
function plan(c,o){
  check(o.expectedVersion!==undefined,'Review the project material mappings at their current version')
  const {a}=materialRasterTarget(c.p,{assetId:o.assetId,layerId:o.parts[0].layerId})
  // Whole-layer analysis is explicit; no guessing from the current selection
  // or from arbitrary material labels. Only isolated visible raster pixels.
  check(a.layers.length<=24,'Material style matching supports at most 24 layers')
  const before=c.store.render(a)
  const changed=bitmap(a.width,a.height)
  const protection=protectedRasterMask(c.store,a)
  const replacements=new Map(),parts=[]
  for(const p of o.parts){
    const reviewed=analyzeMaterialRamp(c,{assetId:a.id,...p},{wholeLayer:true,isolated:true})
    replacements.set(p.layerId,reviewed.replacement)
    const original=c.store.pixels(a,reviewed.layer.pixels)
    let nonEditableMatching=0,unchangedUnmapped=0,partialAlphaMatching=0,protectedMatchingRaw=0
    const fromSet=new Set(p.sourceColors.map(s=>s.toLowerCase()))
    const changedTone=new Set(reviewed.metrics.tones.filter(t=>t.from!==t.to).map(t=>t.from))
    for(let i=0;i<a.width*a.height;i++){
      const at=i*4
      if(reviewed.mask.data[at+3]){
        check(!changed.data[at+3],'Reviewed editable pixels overlap')
        changed.data[at+3]=255
      }else if(original.data[at+3]){
        const color=hex(original.data.subarray(at,at+3))
        if(!fromSet.has(color))unchangedUnmapped++
        else if(changedTone.has(color)){
          if(original.data[at+3]!==255)partialAlphaMatching++
          else if(!protection?.data[at+3])nonEditableMatching++
          // Visible protected matches are already counted by the reused analyzer.
          else protectedMatchingRaw++
        }
      }
    }
    parts.push({layerId:p.layerId,layerName:reviewed.layer.name,projectRamp:reviewed.projectRamp,
      metrics:{...reviewed.metrics,nonEditableMatching,unchangedUnmapped,partialAlphaMatching,protectedMatchingRaw}})
  }
  const after=c.store.render(a,0,undefined,replacements)
  const palette=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
  let total=0
  for(let at=0;at<before.data.length;at+=4){
    check(before.data[at+3]===after.data[at+3],'Material matching must preserve visible alpha')
    const differs=before.data.readUInt32BE(at)!==after.data.readUInt32BE(at)
    check(differs===!!changed.data[at+3],'Material matching produced a change outside its reviewed isolated layers')
    if(differs){
      check(!protection?.data[at+3],'Material matching would change a protected pixel')
      check(!c.p.style.locked||palette.has(hex(after.data.subarray(at,at+3))),'Material matching would introduce a color outside the locked palette')
      total++
    }
  }
  check(total===parts.reduce((s,p)=>s+p.metrics.changedPixels,0),'Material matching count does not match composite change')
  const mergedEdges=mergedRampEdges(before,after,changed)
  const metadata={parts,changedPixels:total,styleVersion:c.p.style.version,paletteLocked:c.p.style.locked,
    ...(mergedEdges?{mergedEdges}:{})}
  const hash=createHash('sha256').update(JSON.stringify([a.id,c.row.version,o.parts,metadata,a.protectedRegions,c.p.style.palette]))
    .update(before.data).update(after.data).update(changed.data)
  for(const [layerId,raw] of replacements)hash.update(layerId).update(raw.data)
  return {a,before,after,replacements,metadata,fingerprint:hash.digest('hex')}
}
register('reference_style.preview',
  'Review 2–6 separated static raster layers with explicit source swatches and saved project material ramps. Changes only visible isolated matching pixels; honors protection and palette lock. Exact before/after PNGs and per-layer counts; warns on collapsed adjacent tones. No material inference or geometry conversion.',
  fields,example,(c,o)=>{
    const {before,after,metadata,fingerprint}=plan(c,o)
    return {mimeType:'image/png',before:encode(before),after:encode(after),...metadata,fingerprint,reviewedVersion:c.row.version}
  },'read')
register('reference_style.apply',
  'Save the exact reviewed material style plan to one editable duplicate. Source and existing protection remain unchanged; one Undo. Requires preview fingerprint and project version.',
  {...fields,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    const {a,after,replacements,metadata,fingerprint}=plan(c,o)
    check(fingerprint===o.fingerprint,'Material style review changed; preview again','CONFLICT')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · material style'})
    const copy=findAsset(c.p,assetId)
    for(const [layerId,image] of replacements)findLayer(copy,layerId).pixels=c.store.put(image)
    check(c.store.render(copy).data.equals(after.data),'Saving the matched material copy would alter the reviewed image')
    // A material-only transformation does not imply the whole project style,
    // camera, lighting geometry, or pixel density was adapted.
    delete copy.materialRamp
    return {...result(copy,[...replacements.keys()]),...metadata}
  })
