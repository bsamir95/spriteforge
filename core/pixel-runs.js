import {edit,id,int,rgb,z} from './registry.js'
import {check,color,nearest,over} from './raster.js'
import {protectedRasterMask} from './protected-regions.js'

const run=z.strictObject({x:int(0,2047),y:int(0,2047),length:int(1,2048),color:z.union([rgb,z.null()])})
const fields={layerId:id,runs:z.array(run).min(1).max(8192)}
const example={layerId:'detail',runs:[{x:4,y:8,length:2,color:'#d6a778'},{x:9,y:8,length:1,color:'#6f4938'}]}

// Unlike canvas.write_region, these are inspectable sparse native commands:
// no raw RGBA replacement or accidental overwrite of untouched pixels.
// Selection coverage and palette-lock compositing match ordinary size-1 strokes.
edit('draw.pixel_runs',
 'Paint or erase many disjoint native horizontal pixel runs on a static unposed raster layer in one editable operation. Canvas coordinates, opaque RGB or null erase; current selection and palette lock respected; saved protected pixels reject the operation. No raw RGBA import. One Undo.',
 fields,example,({store,p},o,a,l)=>{
  check(a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&!l.vector&&!l.attachment&&
    !a.frames[0].overrides[l.id]?.pixels&&!Object.keys(a.frames[0].overrides[l.id]??{}).length,
    'Pixel runs require a static unposed raster layer without frame overrides')
  check(Number.isInteger(l.x)&&Number.isInteger(l.y),'Pixel runs require integer layer offsets')
  const raster=store.pixels(a,l.pixels),{w,h}=raster
  const total=o.runs.reduce((n,r)=>n+r.length,0)
  check(total<=262144,'Pixel runs exceed the 262144 pixel work limit')
  const selection=a.selection?store.pixels(a,a.selection):null,guard=protectedRasterMask(store,a)
  const seen=new Uint8Array(a.width*a.height)
  let clippedPixels=0
  // Validate all geometry and guard constraints before modifying any pixel.
  for(const {x,y,length} of o.runs){
   const u=x-l.x,v=y-l.y
   check(x+length<=a.width&&y<a.height&&u>=0&&u+length<=w&&v>=0&&v<h,'Pixel run is outside the canvas or target layer')
   for(let dx=0;dx<length;dx++){
    const i=y*a.width+x+dx,at=i*4
    check(!seen[i],'Pixel runs must not overlap');seen[i]=1
    if(selection&&!selection.data[at+3]){clippedPixels++;continue}
    check(!guard?.data[at+3],'Pixel run intersects a saved protected region')
   }
  }
  const snap=p.style.locked?nearest(p.style.palette):null
  let changedPixels=0
  for(const {x,y,length,color:ink} of o.runs){
   const src=ink===null?null:(snap?snap(color(ink)):color(ink))
   for(let dx=0;dx<length;dx++){
    const worldAt=(y*a.width+x+dx)*4,at=((y-l.y)*w+x-l.x+dx)*4
    const strength=selection?selection.data[worldAt+3]/255:1
    if(!strength)continue
    const prior=raster.data.readUInt32BE(at)
    if(src)over(raster.data,at,src,0,strength,'normal')
    else raster.data[at+3]=Math.round(raster.data[at+3]*(1-strength))
    if(src&&snap&&raster.data[at+3]&&raster.data.readUInt32BE(at)!==prior)
     raster.data.set(snap(raster.data.subarray(at,at+4)),at)
    if(raster.data.readUInt32BE(at)!==prior)changedPixels++
   }
  }
  check(changedPixels>0,'No selected pixels would change')
  l.pixels=store.put(raster)
  return {runs:o.runs.length,requestedPixels:total,clippedPixels,changedPixels}
 })
