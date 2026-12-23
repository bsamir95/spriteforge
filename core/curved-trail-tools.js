import { z, int, label, register, result } from './registry.js'
import { png } from './raster.js'
import { renderCurvedTrail } from './curved-trail.js'
const node=z.strictObject({x:int(0,1023),y:int(0,1023),width:int(6,64)})
const recipeSchema=z.strictObject({width:int(32,1024),height:int(32,1024),seed:int(0,2147483647).default(37),rendererRevision:z.union([z.literal(1),z.literal(2),z.literal(3)]).default(1),paths:z.array(z.array(node).min(2).max(32)).min(1).max(16),palette:z.enum(['meadow','project']).default('meadow')})
const example={recipe:{width:320,height:224,paths:[[{x:8,y:182,width:23},{x:82,y:155,width:28},{x:136,y:70,width:19},{x:220,y:74,width:26},{x:312,y:25,width:20}]]}}
const render=(ctx,o)=>renderCurvedTrail(o.recipe,o.recipe.palette==='project'?ctx.p.style:{})
register('terrain.trail.preview','Render a smooth variable-width soil trail network on procedural meadow. Read-only PNG preview; no tile grid or runtime collision generated.',{recipe:recipeSchema},example,(ctx,o)=>{
  const p=render(ctx,o)
  return {recipe:o.recipe,validation:p.validation,fileName:'curved-trail.png',mimeType:'image/png',data:png(p.image).toString('base64')}
},'read')
register('terrain.trail.save','Create editable meadow and transparent trail layers in a new environment raster asset; not a TileMap.',{recipe:recipeSchema,name:label.optional()},example,(ctx,o)=>{
  const p=render(ctx,o)
  const a=ctx.store.add(ctx.p,o.name??'Curved meadow trail','Environments',[{name:'Meadow',image:p.meadow},{name:'Trail',image:p.trail}],{source:'Curved Terrain Trail',seed:o.recipe.seed})
  return {...result(a),recipe:o.recipe,validation:p.validation}
})
