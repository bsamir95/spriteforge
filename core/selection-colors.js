import { materialRasterTarget } from './material-samples.js'
import { bitmap, check, color, png } from './raster.js'
import { asset, edit, id, ink, register, z } from './registry.js'

const raster={...asset,layerId:id}
const choices={layerId:id,colors:z.array(ink).min(1).max(48)}
const example={assetId:'watermill',layerId:'reference'}
const reviewed={...example,colors:['#664432','#aa775577']}
const label=(rgba)=>rgba%256===255
  ?'#'+(rgba>>>8).toString(16).padStart(6,'0')
  :'#'+rgba.toString(16).padStart(8,'0')

function rasterSelection({p,store},o) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Choose a normal-blend raster layer at 100% layer opacity')
  check(a.selection,'Create a selection first')
  const raw=store.pixels(a,layer.pixels), mask=store.pixels(a,a.selection)
  const before=store.render(a)
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(a.width,a.height)]]))
  const visibleColorAt=at=>{
    const rgba=before.data.readUInt32BE(at)
    return raw.data[at+3]&&(rgba&255)&&without.data.readUInt32BE(at)!==rgba?rgba:null
  }
  return {mask,visibleColorAt}
}

function plan(c,o) {
  const colors=new Set(o.colors.map(value=>Buffer.from(color(value)).readUInt32BE(0)))
  check([...colors].every(rgba=>rgba&255),'Select visible colors, not fully transparent RGBA')
  const {mask,visibleColorAt}=rasterSelection(c,o)
  let matched=0,removed=0
  for(let at=0;at<mask.data.length;at+=4){
    if(!mask.data[at+3])continue
    if(colors.has(visibleColorAt(at)))matched++
    else{mask.data.writeUInt32BE(0,at);removed++}
  }
  return {mask,matched,removed}
}

register('selection.keep_colors_swatches',
  'List the most common exact visible colors within an existing selection, where the chosen static raster layer contributes. Read-only, no semantic labels.',
  raster,example,(c,o)=>{
    const {mask,visibleColorAt}=rasterSelection(c,o)
    const counts=new Map()
    for(let at=0;at<mask.data.length;at+=4){
      if(!mask.data[at+3])continue
      const rgba=visibleColorAt(at)
      if(rgba!==null)counts.set(rgba,(counts.get(rgba)??0)+1)
    }
    const ranked=[...counts].sort(([a,n],[b,m])=>m-n||a-b)
    return {swatches:ranked.slice(0,48).map(([rgba,pixels])=>({color:label(rgba),pixels})),
      uniqueColors:ranked.length,omittedColors:Math.max(0,ranked.length-48)}
  },'read')

register('selection.keep_colors_preview',
  'Preview intersecting the current selection with explicitly chosen visible colors on an aligned static raster layer. Returns a native mask PNG and counts. No project changes.',
  {...asset,...choices},reviewed,(c,o)=>{
    const {mask,matched,removed}=plan(c,o)
    return {mimeType:'image/png',data:png(mask).toString('base64'),matched,removed}
  },'read')

edit('selection.keep_colors',
  'Keep only pixels of the current selection that match exact chosen visible RGBA colors contributed by the named raster layer. No tolerance, no artwork edits; one Undo.',
  choices,{layerId:example.layerId,colors:reviewed.colors},(c,o,a)=>{
    const {mask,matched,removed}=plan(c,o)
    a.selection=c.store.put(mask)
    return {matched,removed}
  })
