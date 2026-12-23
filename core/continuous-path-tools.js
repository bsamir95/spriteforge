import {register,id,label,result} from './registry.js'
import {check,png} from './raster.js'
import {findAsset,digest} from './store.js'
import {jsonFile,zip} from './pack.js'
import {continuousPathRecipeSchema,pathBaseTilesSchema,normalizePathRecipe} from './continuous-path-schema.js'
import {snapshotPathMaterials,validateSavedTerrainPath} from './continuous-path-materials.js'
import {renderContinuousPath} from './continuous-path.js'

const fields={recipe:continuousPathRecipeSchema.optional(),baseTiles:pathBaseTilesSchema.optional(),assetId:id.optional()}
const example={recipe:{width:320,height:224,paths:[[{x:8,y:182,width:23},{x:82,y:155,width:28},{x:220,y:74,width:26},{x:312,y:25,width:20}]]},
  baseTiles:{foregroundAssetId:'path-tile',backgroundAssetId:'grass-tile'}}
function prepare(ctx,o){
  let recipe,materials
  if(o.assetId){
    check(!o.baseTiles,'Replay uses the saved pinned source textures; omit baseTiles')
    const asset=findAsset(ctx.p,o.assetId)
    check(asset.terrainPath,'Choose a saved continuous terrain path')
    const saved=validateSavedTerrainPath(asset.terrainPath)
    recipe=o.recipe?normalizePathRecipe(o.recipe):saved.recipe
    materials=saved.materials
  }else{
    check(o.recipe&&o.baseTiles,'Choose a recipe and native base tiles, or a saved path asset')
    recipe=normalizePathRecipe(o.recipe)
    materials=snapshotPathMaterials(o.baseTiles,ctx)
  }
  if(ctx.p.style.locked){
    const allowed=new Set(ctx.p.style.palette.map(c=>c.toLowerCase()))
    check(materials.colors.every(c=>allowed.has(c)),'Path source colors are outside the locked project palette')
  }
  const rendered=renderContinuousPath(recipe,materials)
  const files={ground:png(rendered.ground),path:png(rendered.path),composite:png(rendered.image)}
  const stored={schemaVersion:1,recipe,baseTiles:materials.baseTiles,sourceHashes:materials.sourceHashes}
  const metadata={schemaVersion:1,sourceHashes:materials.sourceHashes,
    layerHashes:Object.fromEntries(Object.entries(files).map(([k,b])=>[k,digest(b)]))}
  return {...rendered,recipe,files,stored,metadata}
}
function summary(p){return {recipe:p.recipe,metadata:p.metadata,validation:p.validation}}
register('terrain.path.preview','Read-only continuous pixel path from native seamless texture families; variable-width branching control points and quiet world-space edges. Replay saved path reconstructs its pinned source recipe, not later manual raster edits. No TileMap or collision.',
  fields,example,(ctx,o)=>{
    const p=prepare(ctx,o)
    return {...summary(p),data:p.files.composite.toString('base64'),fileName:'continuous-path.png',mimeType:'image/png'}
  },'read')
register('terrain.path.save','Create a new editable ground field and transparent continuous path raster in one revision. Pin small native source texture snapshots for portable recipe replay; never overwrite an existing edited asset. No TileMap or collision.',
  {...fields,name:label.optional()},example,(ctx,o)=>{
    const p=prepare(ctx,o)
    const asset=ctx.store.add(ctx.p,o.name??'Continuous terrain path','Environments',[
      {name:'Ground field',image:p.ground},{name:'Continuous path',image:p.path}
    ],{source:'Continuous Terrain Path',seed:p.recipe.seed,pixelScale:1,tileSize:32,worldScale:1,
      terrainPath:p.stored,description:'Editable continuous raster terrain. Pinned geometry and source texture snapshots. No native TileMap or collision.'})
    return {...result(asset),...summary(p)}
  })
register('terrain.path.export','Export a deterministic raster ZIP: ground.png, path.png, composite.png, path.json (geometry and pinned source inputs). Saved-path replay exports reconstructed original recipe, not manual edits. Use ordinary asset export for manually edited raster layers.',
  fields,example,(ctx,o)=>{
    const p=prepare(ctx,o)
    const data=zip({'ground.png':p.files.ground,'path.png':p.files.path,'composite.png':p.files.composite,
      'path.json':jsonFile({...p.stored,layerHashes:p.metadata.layerHashes,validation:p.validation})},{mtime:new Date(2000,0,1)})
    return {...summary(p),data:data.toString('base64'),fileName:'continuous-path.zip',mimeType:'application/zip'}
  },'read')
