import { register, id, int, label, tools, z } from './registry.js'
import { findAsset, findLayer, digest } from './store.js'
import { bitmap, blit, check, png } from './raster.js'
import { protectedRasterMask } from './protected-regions.js'
import { orderedLayers } from './layer-placement.js'

// This is a transfer of already authored, reviewed artwork. Do not infer
// material, align a different image, or synthesize seasonal geometry.
const recipeSchema = z.strictObject({
  version: z.literal(1),
  variants: z.array(z.strictObject({
    sourceAssetId: id, donorAssetId: id, donorLayerId: id,
    name: label, layerName: label,
    frameMap: z.array(int(0,239)).min(1).max(24),
    allowOnePixelGrowth: z.boolean().default(false),
  })).min(1).max(8)
})
const fields = { recipe: recipeSchema }
const example = {recipe:{version:1,variants:[{
  sourceAssetId:'normal-stump', donorAssetId:'snow-stump', donorLayerId:'snow',
  name:'Stump · snow',layerName:'Snow',frameMap:[0],
}]}}
const hash = value => digest(JSON.stringify(value))
const same = (a,b) => JSON.stringify(a??null) === JSON.stringify(b??null)
const areaLimit = 1_000_000, framesLimit = 24
function compatible(a) {
  check(a.width<=256 && a.height<=256 && !a.skeleton && !a.rigs?.length && !a.directionSet &&
    !a.styleFamily && !a.tileset && !a.grid && !a.atlasId && !a.sceneStage && !a.worldSource &&
    !a.layers.some(l=>l.vector || l.attachment || l.mesh),
    'Choose standalone raster artwork up to 256 px per side (no rigs, maps, linked geometry or attachments)')
}
function binary(image) {
  for(let i=3;i<image.data.length;i+=4)
    check(image.data[i]===0||image.data[i]===255,'Variant transfer requires binary-alpha composites')
}
function pixelsCompared(base,overlay,palette,protection,growth) {
  binary(base);binary(overlay)
  let changed=0, added=0
  for(let i=0;i<overlay.data.length;i+=4) {
    if(!overlay.data[i+3])continue
    check(palette.has('#'+overlay.data.subarray(i,i+3).toString('hex')),'Overlay uses a color outside the project palette')
    check(!protection?.data[i+3],'Overlay intersects a protected region')
    if(!base.data[i+3]){
      const n=i/4,x=n%base.w,y=Math.floor(n/base.w)
      let close=false
      if(growth)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(x+dx>=0&&x+dx<base.w&&y+dy>=0&&y+dy<base.h&&base.data[((y+dy)*base.w+x+dx)*4+3]===255)close=true
      }
      check(close,'Overlay would extend beyond reviewed silhouette limit')
      added++
    }
    if(!base.data.subarray(i,i+4).equals(overlay.data.subarray(i,i+4)))changed++
  }
  return {changedPixels:changed,addedPixels:added}
}
function prepare({p,row,store}, recipe) {
  let frames=0,area=0
  const palette=new Set((p.style.palette??[]).map(c=>c.toLowerCase()))
  const build=v=>{
    const source=findAsset(p,v.sourceAssetId),donor=findAsset(p,v.donorAssetId),layer=findLayer(donor,v.donorLayerId)
    compatible(source);compatible(donor)
    const ownHidden=source.id===donor.id
    // A source may already contain author-reviewed dormant seasonal layers.
    // Activate one in an independent copy instead of making a manual donor.
    if(ownHidden)check(!layer.visible,'Use a separate reviewed donor asset or a hidden authored layer of the base asset')
    check(source.width===donor.width&&source.height===donor.height&&
      ['anchor','pivot','pixelScale','worldScale','tileSize','perspective'].every(k=>same(source[k],donor[k])),
      'Source and donor must share native canvas, anchor, pivot and scale')
    check((ownHidden||layer.visible)&&layer.opacity===1&&layer.blend==='normal'&&!layer.mask&&layer.x===0&&layer.y===0,
      'Choose a visible, normal, unmasked, full-opacity donor overlay without offsets')
    check(v.frameMap.length===source.frames.length,'Explicitly map every target frame to a reviewed donor frame')
    if(ownHidden)check(v.frameMap.every((di,si)=>di===si),'A hidden base overlay must use its authored frame order')
    frames+=v.frameMap.length;area+=v.frameMap.length*source.width*source.height
    check(frames<=framesLimit&&area<=areaLimit,'Split the variant selection: native review is limited to 24 frames and 1 megapixel')
    const donorBase={...donor,layers:donor.layers.filter(l=>l.id!==layer.id)}
    const shownDonor=ownHidden?{...donor,layers:donor.layers.map(l=>l.id===layer.id?{...l,visible:true}:l)}:donor
    const protection=protectedRasterMask(store,source)
    const comparisons=v.frameMap.map((di,si)=>{
      const f=donor.frames[di]
      check(f,'Mapped donor frame does not exist')
      const ordered=orderedLayers(shownDonor.layers,f.layerOrder)
      check((ownHidden?ordered.filter(l=>l.visible):ordered).at(-1)?.id===layer.id,'Donor overlay must be topmost on every mapped frame')
      const over=f.overrides[layer.id]??{}
      check((over.opacity??1)===1&&!(over.x??0)&&!(over.y??0),'Donor overlay cel must have normal opacity and zero offset')
      const before=store.render(source,si),under=store.render(donorBase,di)
      // Exact visual support is deliberately stricter than silhouette matching:
      // different poses, recolors and moving crops may have detached snow.
      check(before.data.equals(under.data),'Donor underlying artwork differs from mapped source frame; author a matching overlay')
      const overlay=store.render(donor,di,layer.id)
      const delta=pixelsCompared(before,overlay,palette,protection,v.allowOnePixelGrowth)
      const after={w:before.w,h:before.h,data:Buffer.from(before.data)}
      blit(after,overlay)
      check(after.data.equals(store.render(shownDonor,di).data),'Overlay does not reproduce reviewed donor composite')
      return {before,after,overlay,sourceFrame:si,donorFrame:di,...delta,
        beforeSha256:digest(before.data), afterSha256:digest(after.data), overlaySha256:digest(overlay.data)}
    })
    check(comparisons.some(f=>f.changedPixels),'Overlay does not change any target frame')
    return {v,source,donor,comparisons,ownHidden}
  }
  const pending=recipe.variants.map((v,i)=>{
    try { return build(v) } catch (error) {
      // Keep the original error code/message and old single-variant behavior.
      // A batch failure must identify the row rather than silently suggesting
      // that all selected donors failed.
      if(recipe.variants.length>1) {
        const line=value=>String(value).replace(/\s+/g,' ')
        error.message='Variant '+(i+1)+' ['+line(v.name)+' ← '+line(p.assets[v.sourceAssetId]?.name??v.sourceAssetId)+']\n'+error.message
      }
      throw error
    }
  })
  const items=pending.map(({v,source,comparisons})=>({
    sourceAssetId:source.id,donorAssetId:v.donorAssetId,name:v.name,width:source.width,height:source.height,
    frames:comparisons.map(({before,after,overlay,...frame})=>frame)
  }))
  const previewToken=hash([p.id,row.version,recipe,items])
  return {pending,items,previewToken}
}
function sheet(pending) {
  // All frames are represented at exact native scale. Each row is one mapped
  // frame, left before/right after. Metadata provides row offsets.
  const cols=Math.max(...pending.map(r=>r.source.width)),height=pending.reduce((sum,r)=>sum+(r.source.height+1)*r.comparisons.length,0)
  const canvas=bitmap(cols*2,height)
  let y=0
  for(const r of pending)for(const c of r.comparisons){
    blit(canvas,c.before,0,y);blit(canvas,c.after,cols,y);y+=r.source.height+1
  }
  return {data:png(canvas).toString('base64'),columnWidth:cols,
    rowOrder:'recipe variant order, then source frame index',rowGap:1}
}
register('workflow.variant_overlay_preview',
 'Review non-destructive seasonal or other authored overlay variants as native before/after for every mapped animation frame. Source/donor base artwork must match exactly, same anchor, palette and canvas. For an authored hidden layer of the base, use the same source and donor asset ID with the original frame order. No generation or write.',
 fields,example,(c,o)=>{
   const {pending,items,previewToken}=prepare(c,o.recipe)
   const {data,...layout}=sheet(pending)
   return {items,previewToken,mimeType:'image/png',data,layout,recipe:o.recipe}
 },'read')
register('workflow.variant_overlay_commit',
 'Create reviewed editable variant copies in one Undo revision, keeping source layers, timing, anchors and cels; append a reviewed donor overlay or activate an existing hidden source overlay in the copy. Requires matching preview fingerprint and project version.',
 {...fields,previewToken:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
   check(o.expectedVersion===c.row.version,'Provide the matching preview project version','CONFLICT')
   const {pending,items,previewToken}=prepare(c,o.recipe)
   check(previewToken===o.previewToken,'Variant recipe or artwork changed; refresh preview','CONFLICT')
   const assetIds=[]
   for(const [i,{v,source,comparisons,ownHidden}] of pending.entries()){
     const {assetId}=tools.get('asset.duplicate').run(c,{assetId:source.id,name:v.name})
     const a=findAsset(c.p,assetId)
     let layer
     if(ownHidden){
       layer=findLayer(a,v.donorLayerId)
       layer.visible=true;layer.name=v.layerName
     }else{
       layer=c.store.layer(v.layerName,comparisons[0].overlay)
       a.layers.push(layer)
       for(const f of comparisons.slice(1)) {
         if(f.overlaySha256!==comparisons[0].overlaySha256)
           a.frames[f.sourceFrame].overrides[layer.id]={pixels:c.store.put(f.overlay)}
       }
     }
     for(const f of comparisons)check(digest(c.store.render(a,f.sourceFrame).data)===f.afterSha256,'Committed variant differs from review')
     items[i].outputAssetId=assetId;items[i].overlayLayerId=layer.id;assetIds.push(assetId)
   }
   return {assetIds,items,recipe:o.recipe}
 })
