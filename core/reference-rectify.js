// User-declared affine planar rectification; no hidden faces or semantic inference.
import {createHash} from 'node:crypto'
import {asset,id,int,label,register,result,z} from './registry.js'
import {bitmap,bounds,check,png} from './raster.js'
import {digest} from './store.js'
import {materialRasterTarget} from './material-samples.js'
import {protectedRasterMask} from './protected-regions.js'

const edge=int(0,256),size=int(2,256),point=z.tuple([edge,edge])
const shape={...asset,layerId:id,name:label.optional(),planar:z.literal(true),source:z.tuple([point,point,point]),
 output:z.strictObject({width:size,height:size})}
const example={assetId:'plaque',layerId:'face',name:'Rectified plaque',planar:true,source:[[6,11],[28,6],[6,29]],output:{width:24,height:18}}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const encode=b=>png(b).toString('base64'),rgb=n=>'#'+(n>>>8).toString(16).padStart(6,'0')
function plan(c,o){
 check(o.expectedVersion!==undefined,'Review the visible surface at its current project version')
 const {a,layer}=materialRasterTarget(c.p,o)
 check(!a.approved&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!layer.nativeContour&&
 layer.opacity===1&&layer.blend==='normal','Choose an unapproved standalone normal-blend native raster face without linked geometry')
 const [start,tr,bl]=o.source,u=sub(tr,start),v=sub(bl,start),fourth=add(tr,v),
  det=cross(u,v),sign=Math.sign(det),limit=2*Math.abs(det),lu=Math.hypot(...u),lv=Math.hypot(...v)
 check(lu>=2&&lv>=2&&Math.abs(det)>=.5*lu*lv,'Declare a nondegenerate planar quadrilateral with a bounded angle')
 const {width,height}=o.output
 check(width>=lu*.5&&width<=lu*2&&height>=lv*.5&&height<=lv*2,'Rectified dimensions must be between half and twice each source edge length')
 check([...o.source,fourth].every(([x,y])=>x>=0&&y>=0&&x<=a.width&&y<=a.height),'Declared visible surface leaves the native canvas')
 const raw=c.store.pixels(a,layer.pixels),{w,h}=raw,before=c.store.render(a),
  others=c.store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]])),guard=protectedRasterMask(c.store,a),
  sourceMask=bitmap(w,h),lostMask=bitmap(w,h),after=bitmap(width,height),eligible=new Uint8Array(w*h),sampled=new Uint32Array(w*h),
  colors=new Map(),projected=new Map(),palette=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
 let sourceTexels=0,boundaryCenters=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=[2*(x-start[0])+1,2*(y-start[1])+1],s=cross(p,v)*sign,t=cross(u,p)*sign
  // Explicit oriented half-open aperture: include TL edges, exclude opposite
  // edges; adjacent declared planes never acquire both ownerships.
  if(s<0||t<0||s>=limit||t>=limit)continue
  if(!s||!t)boundaryCenters++
  const i=y*w+x,at=i*4,n=raw.data.readUInt32BE(at)
  check((n&255)===255&&before.data.readUInt32BE(at)===n&&!others.data[at+3],'Source surface must be fully opaque, visible and isolated')
  check(!guard?.data[at+3],'Source surface intersects protected artwork')
  check(!c.p.style.locked||palette.has(rgb(n)),'Source surface contains a color outside the locked project palette')
  eligible[i]=1;sourceMask.data.writeUInt32BE(0xffffffff,at);sourceTexels++;colors.set(n,(colors.get(n)||0)+1)
 }
 check(sourceTexels>0,'Declared visible surface contains no source pixels')
 // Affine map exact output centers to source space rationally. Closest
 // in-aperture pixel center is bounded to 1.5px; never extrapolate outside.
 // Fixed row/column order resolves equal distances without floating error.
 const d=width*height*2,limitSq=d*d*2.25
 let nearestTies=0,adjustedSamples=0
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const nx=start[0]*d+u[0]*(2*x+1)*height+v[0]*(2*y+1)*width,
   ny=start[1]*d+u[1]*(2*x+1)*height+v[1]*(2*y+1)*width,
   px=Math.floor(nx/d),py=Math.floor(ny/d)
  let best=-1,bestSq=Infinity,ties=0
  for(let sy=Math.max(0,py-2);sy<=Math.min(h-1,py+2);sy++)for(let sx=Math.max(0,px-2);sx<=Math.min(w-1,px+2);sx++){
   const index=sy*w+sx
   if(!eligible[index])continue
   const dx=sx*d+d/2-nx,dy=sy*d+d/2-ny,dist=dx*dx+dy*dy
   if(dist>limitSq)continue
   if(dist<bestSq){best=index;bestSq=dist;ties=1}else if(dist===bestSq)ties++
  }
  check(best>=0,'A rectified pixel has no nearby source center inside the declared surface')
  if(ties>1)nearestTies++
  if(best!==py*w+px)adjustedSamples++
  sampled[best]++
  const n=raw.data.readUInt32BE(best*4)
  after.data.writeUInt32BE(n,(y*width+x)*4);projected.set(n,(projected.get(n)||0)+1)
 }
 check([...colors.keys()].every(n=>projected.has(n)),'Rectification would remove an entire source color; use another output size or surface')
 let retained=0,rareColorTexelsLost=0;const loss=new Map()
 for(let i=0;i<eligible.length;i++)if(eligible[i]){
  if(sampled[i])retained++
  else{const n=raw.data.readUInt32BE(i*4);lostMask.data.writeUInt32BE(0xffffffff,i*4);loss.set(n,(loss.get(n)||0)+1);if(colors.get(n)<=3)rareColorTexelsLost++}
 }
 const lostColors=[...loss].map(([n,lostTexels])=>({color:rgb(n),sourceTexels:colors.get(n),lostTexels,projectedTexels:projected.get(n)})).sort((a,b)=>b.lostTexels-a.lostTexels||a.color.localeCompare(b.color))
 const metrics={sourceTexels,projectedTexels:width*height,distinctSourceTexelsSampled:retained,droppedSourceTexels:sourceTexels-retained,
  duplicatedSourceTexels:width*height-retained,rareColorTexelsLost,sourceColors:colors.size,projectedColors:projected.size,entireColorsLost:0,
  lostColorSummary:lostColors.slice(0,16),lostColorOmitted:Math.max(0,lostColors.length-16),colorsOutsideProjectPalette:[...colors.keys()].filter(n=>!palette.has(rgb(n))).length,newColors:0,sourceBounds:bounds(sourceMask),
  lostSourceBounds:bounds(lostMask),boundaryCenters,nearestTies,adjustedSamples,transparentHoles:0}
 const metadata={source:o.source,fourth,output:o.output,metrics,metadataNeedsReview:true,outputSha256:digest(after.data),
  aperture:'half-open-source-local-axes',sampling:'nearest-eligible-center-tie-row-column',projection:'declared-visible-rectified-plane'}
 const fingerprint=createHash('sha256').update(JSON.stringify(['reference-rectify-v1',c.row.version,a.id,layer.id,o.name??null,metadata,
  c.p.style.id,c.p.style.version,c.p.style.locked,c.p.style.palette,a.protectedRegions]))
  .update(raw.data).update(before.data).update(others.data).update(sourceMask.data).update(after.data).digest('hex')
 return {a,before,after,sourceMask,lostMask,metadata,fingerprint}
}
register('reference_rectify.preview',
 'Preview rectifying an explicitly declared visible affine parallelogram given three native pixel-edge corners (top-left, top-right, bottom-left) and output width/height. Half-open source aperture, nearest eligible source center within 1.5px; reports exact texel loss, duplication and ties. No inferred surface, colors, lighting or hidden detail. Fully opaque isolated source only.',
 shape,example,(c,o)=>{const r=plan(c,o);return {mimeType:'image/png',before:encode(r.before),after:encode(r.after),
 sourceMask:encode(r.sourceMask),lostMask:encode(r.lostMask),...r.metadata,fingerprint:r.fingerprint,reviewedVersion:c.row.version}},'read')
register('reference_rectify.apply',
 'Save a reviewed rectified visible surface as an independent editable Props draft in one Undo. Source unchanged, review output spatial metadata manually.',
 {...shape,approved:z.literal(true),fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},
 {...example,approved:true,fingerprint:'0'.repeat(64)},(c,o)=>{
  const r=plan(c,o)
  check(r.fingerprint===o.fingerprint,'Visible surface review changed; preview again','CONFLICT')
  const spatialStyle=['pixelScale','tileSize','worldScale'],style=Object.fromEntries(spatialStyle.flatMap(k=>r.a[k]===undefined?[]:[[k,r.a[k]]]))
  const a=c.store.add(c.p,o.name??r.a.name.slice(0,70)+' · rectified surface','Props',[{name:'Visible face',image:r.after}],
   {...style,source:'Visible surface rectification',references:[r.a.id],
    provenance:'Declared visible planar surface from '+r.a.id+'. No camera perspective inferred; review project style perspective, pivot, anchor and collision before game export.'})
  check(c.store.render(a).data.equals(r.after.data),'Saved rectification differs from reviewed pixels')
  return {...result(a),...r.metadata,fingerprint:r.fingerprint}
 })
