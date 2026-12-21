import { id, label, register, z } from './registry.js'
import { describe, digest, findAsset } from './store.js'
import { bitmap, blit, check, png } from './raster.js'
import { zip } from './pack.js'
import { decodeReusableZip, metadataLimit, readPackage, reusableData, zipLimit } from './reusable-asset-import.js'
import { editableArchiveHash as hash, editableAssetRawLimit, restoreEditableAsset, serializeEditableAsset,
  summarizeEditableAsset, validateEditableAssetFiles } from './editable-asset.js'

const format='spriteforge-editable-kit', version=1, min=2, max=6
const expandedLimit=24_000_000, manifestLimit=4096
const kitManifest=z.strictObject({
  format:z.literal(format),version:z.literal(version),name:label,
  members:z.array(z.strictObject({manifestSha256:hash,pixelsSha256:hash})).min(min).max(max),
})
const paths=(i)=>['asset.json','pixels.rgba'].map(name=>String(i+1).padStart(2,'0')+'/'+name)
const fileExample={data:'<base64 ZIP from editable_kit.export>'}

function summary(name,items){
  return {format,version,name,count:items.length,items:items.map(summarizeEditableAsset)}
}
function contactSheet(images){
  const cols=Math.min(images.length,3), rows=Math.ceil(images.length/cols), gap=4
  const w=Math.max(...images.map(i=>i.w)), h=Math.max(...images.map(i=>i.h))
  const sheet=bitmap(cols*w+(cols-1)*gap,rows*h+(rows-1)*gap)
  images.forEach((image,i)=>blit(sheet,image,(i%cols)*(w+gap),Math.floor(i/cols)*(h+gap)))
  return sheet
}
function readKit(data){
  const bytes=decodeReusableZip(data)
  const files=readPackage(bytes,count=>{
    const members=(count-1)/2
    check(Number.isInteger(members)&&members>=min&&members<=max,'Invalid editable kit ZIP entry count')
    return new Map([['manifest.json',manifestLimit],
      ...Array.from({length:members},(_,i)=>paths(i).map((path,j)=>[path,j?editableAssetRawLimit:metadataLimit])).flat()])
  },expandedLimit)
  let raw
  try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files['manifest.json']))}
  catch{check(false,'Invalid editable kit manifest JSON')}
  const parsed=kitManifest.safeParse(raw)
  check(parsed.success&&Object.keys(files).length===1+parsed.data.members.length*2,'Invalid editable kit manifest')
  const manifest=parsed.data
  const verified=manifest.members.map(({manifestSha256,pixelsSha256},i)=>{
    const [manifestPath,pixelsPath]=paths(i), header=files[manifestPath], pixels=files[pixelsPath]
    check(digest(header)===manifestSha256&&digest(pixels)===pixelsSha256,'Editable kit member hash mismatch')
    return validateEditableAssetFiles(header,pixels)
  })
  return {verified,metadata:summary(manifest.name,verified.map(v=>v.meta)),fingerprint:digest(bytes)}
}

register('editable_kit.export',
  'Export 2–6 distinct selected static raster assets, in order, with editable layers and masks in one .sfkit.zip. Source assets and the palette are not changed.',
  {assetIds:z.array(id).min(min).max(max),name:label.default('Editable sprite kit')},
  {assetIds:['watermill','wooden-sign']},({p,store},{assetIds,name})=>{
    check(new Set(assetIds).size===assetIds.length,'Select distinct assets for the editable kit')
    const manifest={format,version,name,members:[]}, files={}, items=[]
    let expanded=0
    for(const [i,assetId] of assetIds.entries()){
      const item=serializeEditableAsset(findAsset(p,assetId),store)
      const [manifestPath,pixelsPath]=paths(i)
      expanded+=item.manifest.length+item.rawPixels.length
      check(expanded<=expandedLimit,'Editable kit exceeds the 24 MB expanded-size limit')
      check(item.manifest.length<=metadataLimit&&item.rawPixels.length<=editableAssetRawLimit,'Oversized editable kit member')
      files[manifestPath]=item.manifest
      files[pixelsPath]=item.rawPixels
      items.push(item.meta)
      manifest.members.push({manifestSha256:digest(item.manifest),pixelsSha256:digest(item.rawPixels)})
    }
    files['manifest.json']=Buffer.from(JSON.stringify(manifest))
    check(expanded+files['manifest.json'].length<=expandedLimit,'Editable kit exceeds the 24 MB expanded-size limit')
    const bytes=zip(files,{mtime:new Date(2000,0,1)})
    check(bytes.length<=zipLimit,'Editable kit ZIP exceeds 18 MB')
    const stem=name.replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'')||'sprite-kit'
    return {mimeType:'application/zip',data:bytes.toString('base64'),fileName:stem+'.sfkit.zip',
      archiveSha256:digest(bytes),metadata:summary(name,items)}
  },'read')

register('editable_kit.preview',
  'Validate every editable kit member and show a contact sheet at native scale in kit order. Returns the archive fingerprint, without writing anything.',
  {data:reusableData},fileExample,(_,o)=>{
    const {verified,metadata,fingerprint}=readKit(o.data)
    return {mimeType:'image/png',data:png(contactSheet(verified.map(v=>v.image))).toString('base64'),metadata,fingerprint}
  },'read')

register('editable_kit.restore',
  'Restore every reviewed editable kit member as a new draft in one atomic revision and one Undo. Project palette and pre-existing assets remain unchanged.',
  {data:reusableData,fingerprint:hash},fileExample,({p,store},o)=>{
    check(o.expectedVersion!==undefined,'Preview this editable kit before restoring')
    const {verified,metadata,fingerprint}=readKit(o.data)
    check(fingerprint===o.fingerprint,'The editable kit archive changed; preview again','CONFLICT')
    const items=verified.map(v=>restoreEditableAsset(p,store,v))
    return {assetIds:items.map(a=>a.id),assets:items.map(describe),metadata,count:items.length}
  })
