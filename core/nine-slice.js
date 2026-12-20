import { asset, edit, int, register, size, z } from './registry.js'
import { bitmap, bounds, check, png } from './raster.js'
import { findAsset } from './store.js'
import { zip, jsonFile } from './pack.js'
import { nineSliceGodotFiles } from './nine-slice-godot.js'
import { nineSlicePhaserFiles, nineSliceCssFiles } from './nine-slice-phaser.js'

const edge = int(1,2046)
const marginsSchema = z.strictObject({left:edge,top:edge,right:edge,bottom:edge})
const dimensions = { width:size.optional(), height:size.optional() }
const example = { assetId:'dialog-panel', margins:{left:4,top:5,right:6,bottom:3}, width:200,height:96 }

function checkPanel(a) {
  check(a.frames.length===1 && a.width>=3 && a.height>=3 && !a.atlasId && !a.tileset && !a.grid &&
    !a.sceneStage && !a.skeleton && !a.rigs?.length,
  '9-Slice needs standalone static artwork at least 3 × 3 px')
}
function geometry(a,margins,width=a.width,height=a.height) {
  checkPanel(a)
  const {left,top,right,bottom} = margins
  check(left+right<a.width && top+bottom<a.height, 'Margins must leave at least one center pixel in each direction')
  check(width>left+right && height>top+bottom, 'Preview size must be larger than the combined fixed edges')
  check(width*height<=4_194_304, '9-Slice preview exceeds four million pixels')
  return { schemaVersion:1, mode:'stretch', margins, source:{width:a.width,height:a.height}, target:{width,height} }
}
function saved(a) {
  check(a.nineSlice, 'Save four margins before exporting a 9-Slice panel')
  const [left,top,right,bottom] = a.nineSlice
  return marginsSchema.parse({left,top,right,bottom})
}
function axis(source,target,low,high) {
  const center = source-low-high, stretch = target-low-high
  return Int32Array.from({length:target}, (_,i)=>i<low ? i : i>=target-high
    ? source-target+i : low + Math.floor((i-low+.5)*center/stretch))
}
export function stretchNineSlice(src,{margins:{left,top,right,bottom},target:{width,height}}) {
  const out = bitmap(width,height)
  const x = axis(src.w,width,left,right), y = axis(src.h,height,top,bottom)
  for(let j=0;j<height;j++) for(let i=0;i<width;i++)
    out.data.writeUInt32LE(src.data.readUInt32LE((y[j]*src.w+x[i])*4),(j*width+i)*4)
  return out
}
function sourceImage(store,a) {
  const image=store.render(a)
  check(bounds(image),'Draw something visible before previewing or exporting a 9-Slice panel')
  return image
}

register('nine_slice.preview','Render a pixel-perfect stretch preview with fixed corners. Does not change the asset.',
  {...asset,margins:marginsSchema.optional(),...dimensions},example,({p,store},o)=>{
    const a=findAsset(p,o.assetId)
    const metadata=geometry(a,o.margins??saved(a),o.width,o.height)
    const image=sourceImage(store,a)
    return {metadata, data:png(stretchNineSlice(image,metadata)).toString('base64'),
      sourceData:png(image).toString('base64'), mimeType:'image/png',fileName:'nine-slice-preview.png'}
  },'read')

edit('nine_slice.save','Save 9-Slice margins on a static asset. Drawing pixels are not altered.',
  {margins:marginsSchema},{margins:example.margins},(_,o,a)=>{
    const metadata=geometry(a,o.margins)
    const {left,top,right,bottom}=metadata.margins
    a.nineSlice=[left,top,right,bottom]
    return {metadata}
  })

register('nine_slice.export','Export a saved panel PNG and margins with Godot, Phaser or CSS starter files.',
  {...asset,...dimensions,target:z.enum(['godot','phaser','css'])},
  {assetId:example.assetId,width:example.width,height:example.height,target:'godot'},({p,store},o)=>{
    const a=findAsset(p,o.assetId)
    const metadata=geometry(a,saved(a),o.width,o.height)
    const source=png(sourceImage(store,a))
    const adapter={godot:nineSliceGodotFiles,phaser:nineSlicePhaserFiles,css:nineSliceCssFiles}[o.target]
    const files=Object.fromEntries(Object.entries(adapter(metadata)).map(([name,content])=>[name,Buffer.from(content)]))
    const data=zip({...files,'panel.png':source,'nine-slice.json':jsonFile(metadata)},{mtime:new Date(2000,0,1)})
    return {metadata,target:o.target,fileName:'spriteforge-nine-slice-'+o.target+'.zip',mimeType:'application/zip',data:data.toString('base64')}
  },'read')
