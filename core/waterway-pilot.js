import { z, int, register } from './registry.js'
import { png } from './raster.js'
import { digest } from './store.js'
import { zip,jsonFile } from './pack.js'
import { waterway } from './waterway-art.js'
const anchor=z.tuple([int(-128,896),int(-128,896)])
const riverAnchor=z.tuple([int(-128,896),int(-128,896),int(16,180)])
const schema=z.strictObject({
  width:int(128,768),height:int(128,768),seed:int(0,2147483647),artRevision:z.union([z.literal(1),z.literal(2)]).optional(),motionProfile:z.literal('mixed-flow-v1').optional(),
  rivers:z.array(z.array(riverAnchor).min(2).max(16)).max(4),
  lakes:z.array(z.array(anchor).min(3).max(16)).max(3),
  bridges:z.array(z.strictObject({from:anchor,to:anchor,width:int(12,32)})).max(4).optional(),
}).refine(r=>r.rivers.length+r.lakes.length>0,'Include at least one river or lake')
const example={width:640,height:448,seed:81,
  rivers:[[[0,57,46],[110,79,58],[190,170,44],[305,199,54],[410,310,76],[640,350,57]],
   [[380,-20,34],[351,102,38],[315,167,35],[305,199,54]]],
  lakes:[[[438,229],[520,208],[580,251],[591,324],[533,368],[458,355],[423,294]]]}
const fields={ recipe:schema.default(example) }
function produce(recipe) {
  const {image,mask,stats,palette,deckMask,routing,crossings}=waterway(recipe)
  const visual=png(image), blocked=png(mask)
  const metadata={schemaVersion:1,renderer:recipe.artRevision===2?'waterway-world-v2':'waterway-world-v1',width:recipe.width,height:recipe.height,
    pixelGrid:1,recipe,stats,palette,waterMask:{file:'water-mask.png',white:'water',black:'land or bank'},
    sha256:{png:digest(visual),waterMask:digest(blocked)}}
  let deck,routes
  if(deckMask){
    deck=png(deckMask);routes=png(routing)
    metadata.crossings=crossings
    metadata.bridgeMask={file:'bridge-mask.png',white:'all deck and railing pixels',black:'outside bridge'}
    metadata.routingMask={file:'routing-mask.png',white:'blocked water or rails',black:'dry terrain or clear deck'}
    metadata.sha256.bridgeMask=digest(deck);metadata.sha256.routingMask=digest(routes)
  }
  return {visual,blocked,metadata,deck,routes}
}
register('terrain.waterway.preview','Preview a deterministic raster river/lake composition from editable path widths and smooth lake outlines. Returns PNG and water statistics; no database mutation.',fields,{recipe:example},(_c,o)=>{
 const {visual,metadata}=produce(o.recipe)
 return {data:visual.toString('base64'),mimeType:'image/png',fileName:'waterway.png',metadata}
},'preview')
register('terrain.waterway.export','Export waterway PNG, recipe JSON and pixel water mask (not an editable tile map or native engine project).',fields,{recipe:example},(_c,o)=>{
 const {visual,blocked,metadata,deck,routes}=produce(o.recipe)
 return {data:Buffer.from(zip({'waterway.png':visual,'water-mask.png':blocked,'waterway.json':jsonFile(metadata),...(deck?{'bridge-mask.png':deck,'routing-mask.png':routes}:{})})).toString('base64'),mimeType:'application/zip',fileName:'waterway.zip',metadata}
},'read')

// Additive shared validation for optional waterway motion tools.
export { schema as waterwaySchema, example as waterwayExample }
