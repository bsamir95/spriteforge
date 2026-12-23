import {check,png} from './raster.js'
import {digest,findAsset} from './store.js'
import {decodeAuthoredPng} from './authored-tileset.js'
import {validateBaseTextureFamilies} from './base-tile-atlas.js'
import {normalizePathRecipe,pathSnapshotSchema,savedTerrainPathSchema} from './continuous-path-schema.js'
import {preparePathSegments} from './continuous-path-geometry.js'

export function snapshotPathMaterials(input,ctx){
  const families={},baseTiles={},sourceHashes={}
  for(const role of ['foreground','background']){
    const source=input[role+'Png']?[input[role+'Png'],...(input[role+'VariantPngs']??[])]
      :[input[role+'AssetId'],...(input[role+'VariantAssetIds']??[])]
    check(source.length>=1&&source.length<=4,'Use 1–4 native base tiles per material')
    const tiles=source.map((value,index)=>{
      const label=role+' texture '+(index+1)
      if(input[role+'Png'])return decodeAuthoredPng(value,32,32,label).source
      check(ctx,'Asset IDs require a project context')
      const asset=findAsset(ctx.p,value)
      check(asset.width===32&&asset.height===32&&asset.frames.length===1&&!asset.tileset&&!asset.atlasId&&!asset.sceneStage,
        label+' must be a static native 32×32 texture')
      return ctx.store.render(asset)
    })
    const files=tiles.map(tile=>png(tile))
    families[role]=tiles
    sourceHashes[role]=files.map(digest)
    baseTiles[role+'Png']=files[0].toString('base64')
    if(files.length>1)baseTiles[role+'VariantPngs']=files.slice(1).map(file=>file.toString('base64'))
  }
  const palette=validateBaseTextureFamilies(families.foreground[0],families.background[0],{
    foregroundVariants:families.foreground.slice(1),backgroundVariants:families.background.slice(1),
  })
  const colors=[...palette].sort((a,b)=>a-b).map(i=>'#'+i.toString(16).padStart(6,'0'))
  // Use the same schema property order for freshly constructed and reopened
  // snapshots so the exported recipe manifest is byte-identical.
  return {families,baseTiles:pathSnapshotSchema.parse(baseTiles),sourceHashes,colors}
}
export function validatePathContact(recipe,materials){
  if(!recipe.contact)return
  const target=parseInt(recipe.contact.color.slice(1),16)
  const found=materials.families.foreground.some(tile=>{
    for(let i=0;i<tile.data.length;i+=4)if(tile.data.readUIntBE(i,3)===target)return true
    return false
  })
  check(found,'Path contact color must occur in the foreground texture family')
}
export function validateSavedTerrainPath(input){
  const saved=savedTerrainPathSchema.parse(input),recipe=normalizePathRecipe(saved.recipe)
  preparePathSegments(recipe)
  const materials=snapshotPathMaterials(saved.baseTiles)
  for(const role of ['foreground','background']){
    const originals=[saved.baseTiles[role+'Png'],...(saved.baseTiles[role+'VariantPngs']??[])]
    check(originals.length===saved.sourceHashes[role].length&&
      originals.every((encoded,i)=>digest(Buffer.from(encoded,'base64'))===saved.sourceHashes[role][i]),'Saved path source hash mismatch')
  }
  // Retain the original validated PNG spellings and pins rather than
  // demanding that another platform's PNG encoder emits the same compression.
  materials.baseTiles=saved.baseTiles;materials.sourceHashes=saved.sourceHashes
  validatePathContact(recipe,materials)
  return {recipe,materials}
}
