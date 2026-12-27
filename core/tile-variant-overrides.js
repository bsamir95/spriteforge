// Visual-only per-cell choices for normalized authored 32px Blob47 atlases.
import {z,int} from './registry.js'
import {check} from './raster.js'
import {layout,maskAt} from './terrain.js'
export const variantOverrideSchema=z.strictObject({x:int(0,31),y:int(0,31),tileId:int(0,55)})
export const variantOverridesSchema=z.array(variantOverrideSchema).max(1024)
export function normalizeVariantOverrides(value,grid,info){
 const entries=variantOverridesSchema.parse(value??[])
 if(!entries.length)return []
 check(info?.rendererRevision===4&&info.system==='blob47'&&info.tileSize===32&&info.authored,'Manual variants require an authored 32px Blob47 map')
 check(Array.isArray(grid)&&grid.length>=1&&grid.length<=32&&typeof grid[0]==='string'&&grid[0].length>=1&&grid[0].length<=32&&grid.every(row=>typeof row==='string'&&/^[01]+$/.test(row)&&row.length===grid[0].length),'Manual variants require a valid terrain grid')
 const blob=layout('blob47'),seen=new Set()
 for(const entry of entries){
  const {x,y,tileId}=entry,key=y*grid[0].length+x
  check(grid[y]?.[x]!==undefined,'Manual variant cell is outside the map')
  check(!seen.has(key),'Duplicate manual variant cell');seen.add(key)
  check(variantFits(entry,grid,info,blob),'Manual variant must match the current material and neighbor mask')
 }
 return entries.sort((a,b)=>a.y-b.y||a.x-b.x)
}
// Motif edits re-evaluate the final material/role, not merely proximity to
// changed cells. Retain a deliberate pin when its canonical role still fits.
function variantFits({x,y,tileId},grid,info,blob=layout('blob47')){
 const mask=grid[y][x]==='0'?null:blob.masks[blob.lookup[maskAt(grid,x,y,Boolean(info.extend))]]
 const baseId=mask===null?48:blob.masks.indexOf(mask)
 return tileId===baseId||(tileId>=49&&tileId-49<(info.authored.variants??[]).length&&info.authored.variants[tileId-49].mask===mask)
}
export function retainCompatibleVariantOverrides(entries,before,after,info){
 const verified=normalizeVariantOverrides(entries,before,info)
 const blob=layout('blob47')
 return verified.filter(entry=>variantFits(entry,after,info,blob))
}
export function pruneVariantOverrides(entries,before,after){
 if(!entries?.length)return []
 if(!before?.length||before.length!==after.length||before[0].length!==after[0].length)return []
 return entries.filter(({x,y})=>{
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(before[y+dy]?.[x+dx]!==after[y+dy]?.[x+dx])return false
  return true
 })
}
export function writeVariantOverrides(asset,entries){
 if(entries.length)asset.variantOverrides=entries
 else delete asset.variantOverrides
}
