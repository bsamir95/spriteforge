// Quick Start is a navigation helper, not a material classification or
// authorization tool. Follow actual asset provenance rather than the mutable
// Library category: reference tools can produce Imports and Props drafts.
const directSources=new Set([
  'Prepared reference PNG','Prepared reference JPEG','Import',
  'Exact pixel grid recovery','Reviewed approximate pixel grid recovery',
  'Visible surface rectification','Visible face assembly',
])
const staticRaster=a=>!!a&&a.frames?.length===1&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&
  !a.styleFamily&&!a.grid&&!a.tileset&&!a.sceneStage&&a.layers?.length>0&&a.layers.some(l=>!l.vector)

export function isReferenceGuideAsset(asset,assets=[]){
  if(!staticRaster(asset))return false
  const byId=new Map(assets.map(a=>[a.id,a]))
  const visited=new Set(),pending=[asset]
  while(pending.length){
    const a=pending.pop()
    if(!a||visited.has(a.id))continue
    visited.add(a.id)
    if(directSources.has(a.source))return true
    // The existing duplicate and style-copy tools preserve reference IDs.
    // A missing/deleted reference is not evidence of a different origin.
    for(const id of a.references??[])if(!visited.has(id)&&byId.has(id))pending.push(byId.get(id))
  }
  return false
}
