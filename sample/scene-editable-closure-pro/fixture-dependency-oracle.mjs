// Independent typed dependency oracle for the concrete supported native
// actor/terrain fixtures; deliberately not importing product selection code.
import assert from 'node:assert/strict'
export const sorted=xs=>[...xs].sort()
export const strip=({projectId,...rest})=>rest
const styleRefs=p=>[...p.style.references,...p.style.masters]
export function expectedGraph(p,root){
 const seen=new Set,work=[root,...styleRefs(p)]
 while(work.length){
  const id=work.pop();if(seen.has(id))continue
  const a=p.assets[id];assert.ok(a,'Missing source live dependency '+id);seen.add(id)
  work.push(...a.references,...Object.values(a.directionSet?.members??{}))
  if(a.atlasId)work.push(a.atlasId)
  if(a.sceneStage){
   const s=a.sceneStage
   work.push(s.mapId,...s.props.map(p=>p.assetId))
   if(s.pathOverlay)work.push(s.pathOverlay.assetId)
   if(s.player){work.push(s.player.assetId);if(s.player.field)work.push(s.player.field.dugAssetId,s.player.field.wetAssetId)}
  }
 }
 return seen
}
export function expectedBlobKeys(p,ids){
 const keys=new Set,add=k=>{if(k)keys.add(k)}
 for(const id of ids){
  const a=p.assets[id]
  add(a.selection)
  for(const r of a.protectedRegions??[])add(r.mask)
  for(const r of a.materialMasks??[])add(r.mask)
  for(const l of a.layers){add(l.pixels);add(l.mask);if(l.vector){add(l.vector.blob);add(l.vector.original)}}
  for(const f of a.frames)for(const over of Object.values(f.overrides))add(over.pixels)
 }
 return keys
}
export const listAssets=(all,ids)=>sorted(ids).map(id=>({id,name:all[id].name,width:all[id].width,height:all[id].height,frames:all[id].frames.length}))
