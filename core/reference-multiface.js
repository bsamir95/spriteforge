// Three declared visible faces, no inferred geometry, hidden sides or relighting.
import { createHash } from 'node:crypto'
import { id, int, label, register, result, z } from './registry.js'
import { bitmap, bounds, check, png } from './raster.js'
import { digest } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'

const edge = int(0, 256), size = int(2, 256), point = z.tuple([edge, edge])
const sourceRect = z.strictObject({ x: int(0, 255), y: int(0, 255), width: size, height: size })
const source = z.strictObject({ assetId: id, layerId: id, sourceRect })
const shape = { name: label, planar: z.literal(true), canvas: z.strictObject({ width: size, height: size }),
  geometry: z.strictObject({ joint: point, left: point, right: point, height: size }),
  faces: z.strictObject({ front: source, right: source, top: source }) }
const sample = (layerId, width, height) => ({ assetId: 'prop-faces', layerId, sourceRect: { x: 0, y: 0, width, height } })
const example = { name: 'Assembled prop', planar: true, canvas: { width: 64, height: 64 }, expectedVersion: 1,
  geometry: { joint: [36,23], left: [12,23], right: [46,15], height: 22 },
  faces: { front: sample('front',24,22), right: { ...sample('right',10,22), sourceRect: { x: 26,y: 0,width: 10,height: 22 } },
    top: { ...sample('top',24,8), sourceRect: { x: 0,y: 24,width: 24,height: 8 } } } }
const keys = ['front', 'right', 'top']
const spatialStyle = ['pixelScale','tileSize','worldScale','perspective']
const add = (a,b) => [a[0]+b[0],a[1]+b[1]]
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]]
const cross = (a,b) => a[0]*b[1]-a[1]*b[0]
const double = a => [a[0]*2,a[1]*2]
const rgb = n => '#'+(n>>>8).toString(16).padStart(6,'0')
const luma = n => ((n>>>24)*.2126+((n>>>16)&255)*.7152+((n>>>8)&255)*.0722)/255
const encode = b => png(b).toString('base64')
const range = (a,b) => [Math.min(...a.map(p=>p[b])),Math.max(...a.map(p=>p[b]))]
const overlap = (a,b) => a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height

function construct({ joint, left, right, height }, { width, height: canvasHeight }) {
  const frontU = sub(joint,left), rightU = sub(right,joint), down = [0,height]
  check(frontU[0]>=2 && rightU[0]>=2 && frontU[1]>=0 && rightU[1]<=0,
    'Left and right endpoints must lie to either side of the shared corner, at or above it')
  const far = add(left,rightU), leftBottom = add(left,down), rightBottom = add(right,down), bottom = add(joint,down)
  const outline = [far,right,rightBottom,bottom,leftBottom,left]
  check([joint,...outline].every(([x,y])=>x>=0&&x<=width&&y>=0&&y<=canvasHeight),
    'Assembled faces would leave the native canvas')
  const faces = [[left,frontU,down],[joint,rightU,down],[left,frontU,rightU]].map(([origin,u,v])=>{
    const det = cross(u,v)
    check(det!==0,'The top face must have positive visible depth')
    return { origin:double(origin), u,v, sign:Math.sign(det), limit:2*Math.abs(det),
      corners:[origin,add(origin,u),add(add(origin,u),v),add(origin,v)] }
  })
  const sourceTopDepth = Math.abs(cross(frontU,rightU))/frontU[0]
  return { faces, outline, widths:[frontU[0],rightU[0]], sourceTopDepth }
}

function readSource(context, entry, prior, face, g, o, palette) {
  const { p,store } = context, { a,layer } = materialRasterTarget(p,entry), rect = entry.sourceRect
  check(!a.approved&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!layer.nativeContour&&layer.opacity===1&&layer.blend==='normal',
    'Choose an unapproved standalone native raster face with normal blending and no linked geometry')
  check(spatialStyle.every(key=>a[key]===undefined||p.style[key]===undefined||a[key]===p.style[key])&&
    prior.every(r=>spatialStyle.every(key=>r.a[key]===undefined||a[key]===undefined||r.a[key]===a[key])),
    'Source faces must share the project pixel scale, world scale and perspective')
  check(rect.x+rect.width<=a.width&&rect.y+rect.height<=a.height,'Source face leaves its native canvas')
  check(!prior.some(r=>r.a.id===a.id&&overlap(rect,r.rect)),'Source face rectangles must not overlap in the same asset')
  if(face<2) check(rect.width===g.widths[face]&&rect.height===o.geometry.height,
    'Front and right source sizes must equal their exact native projected width and common height')
  else check(rect.width>=.5*g.widths[0]&&rect.width<=2*g.widths[0]&&rect.height>=.5*g.sourceTopDepth&&rect.height<=2*g.sourceTopDepth,
    'Use a top source width and depth within half to twice its native projected grid size')
  const raw=store.pixels(a,layer.pixels), before=store.render(a),
    others=store.render(a,0,undefined,new Map([[layer.id,bitmap(a.width,a.height)]])),
    guard=protectedRasterMask(store,a), texels=new Uint32Array(rect.width*rect.height), counts=new Map()
  let i=0
  for(let y=rect.y;y<rect.y+rect.height;y++) for(let x=rect.x;x<rect.x+rect.width;x++){
    const at=(y*raw.w+x)*4,n=raw.data.readUInt32BE(at)
    check((n&255)===255&&before.data.readUInt32BE(at)===n&&!others.data[at+3],
      'Source face must be fully opaque, visible and isolated for every rectangular texel')
    check(!guard?.data[at+3],'Source face intersects protected artwork')
    check(!p.style.locked||palette.has(rgb(n)),'Source face contains a color outside the locked project palette')
    texels[i++]=n
    counts.set(n,(counts.get(n)||0)+1)
  }
  return { a,layer,rect,texels,counts, sampled:new Uint8Array(texels.length), projected:new Map(), output:bitmap(o.canvas.width,o.canvas.height),
    owned:0, meanLuma:0 }
}

function plan(c,o) {
  check(o.expectedVersion!==undefined,'Review the visible faces at their current project version')
  const g=construct(o.geometry,o.canvas), palette=new Set(c.p.style.palette.map(n=>n.toLowerCase())), sources=[]
  for (const [i,key] of keys.entries()) sources.push(readSource(c,o.faces[key],sources,i,g,o,palette))
  const after=bitmap(o.canvas.width,o.canvas.height),outline=g.outline.map(double)
  const edges=outline.map((a,i)=>sub(outline[(i+1)%outline.length],a))
  const [minX,maxX]=range(g.outline,0),[minY,maxY]=range(g.outline,1)
  let covered=0,seamTies=0
  for(let y=minY;y<maxY;y++) for(let x=minX;x<maxX;x++){
    const at=(y*after.w+x)*4,p=[2*x+1,2*y+1], inside=outline.every((a,i)=>cross(edges[i],sub(p,a))>=0)
    let owner=-1, index=0, matches=0, interiors=0
    for(const [i,f] of g.faces.entries()){
      const delta=sub(p,f.origin), s=cross(delta,f.v)*f.sign, t=cross(f.u,delta)*f.sign
      if(s<0||s>f.limit||t<0||t>f.limit)continue
      matches++
      if(s>0&&s<f.limit&&t>0&&t<f.limit)interiors++
      if(owner>=0)continue
      owner=i
      const { width,height }=sources[i].rect
      const sx=Math.min(width-1,Math.floor(s*width/f.limit)),sy=Math.min(height-1,Math.floor(t*height/f.limit))
      index=sy*width+sx
    }
    // Separate convex aperture edge test, independent of inverse transforms.
    check(inside===(matches>0)&&interiors<=1&&!(matches>1&&interiors),'Shared face coverage is inconsistent')
    if(owner<0)continue
    if(matches>1)seamTies++
    covered++
    const s=sources[owner], n=s.texels[index]
    s.sampled[index]=1; s.owned++; s.meanLuma+=luma(n)
    s.projected.set(n,(s.projected.get(n)||0)+1)
    s.output.data.writeUInt32BE(n,at)
    after.data.writeUInt32BE(n,at)
  }
  const faceMetrics={}
  for (const [i,k] of keys.entries()) {
    const { counts,projected,owned,texels,sampled,rect,output,meanLuma }=sources[i]
    check(owned>0,'A face is invisible at native resolution')
    check([...counts.keys()].every(n=>projected.has(n)),
      'Assembly would remove an entire source color from a face; choose a less compressed or different face')
    const retained=sampled.reduce((a,b)=>a+b,0), rareLoss=sampled.reduce((sum,v,j)=>sum+(!v&&counts.get(texels[j])<=3?1:0),0)
    if(i<2)check(retained===texels.length,'An upright face lost a source texel')
    faceMetrics[k]={sourceRect:rect,target:g.faces[i].corners, bounds:bounds(output),sourceTexels:texels.length,
      projectedTexels:owned,distinctSourceTexelsSampled:retained,droppedSourceTexels:texels.length-retained,
      sourceColors:counts.size,projectedColors:projected.size,entireColorsLost:0,rareColorTexelsLost:rareLoss,
      colorsOutsideProjectPalette:[...counts.keys()].filter(n=>!palette.has(rgb(n))).length,
      meanProjectedLuma:Math.round(meanLuma/owned*1e4)/1e4}
  }
  const metadata={canvas:o.canvas,geometry:o.geometry,faces:o.faces,outline:g.outline,metadataNeedsReview:true,
    projection:'three-declared-visible-planar-faces',boundaryTiePriority:keys,
    metrics:{faces:faceMetrics,opaquePixels:covered,transparentHoles:0,interiorOverlaps:0,seamTiePixels:seamTies,newColors:0},
    outputSha256:digest(after.data)}
  const h=createHash('sha256').update(JSON.stringify(['reference-multiface-v1',c.row.version,o.name,metadata,
    c.p.style.id,c.p.style.version,c.p.style.palette,c.p.style.locked]))
  for(const s of sources)h.update(s.layer.pixels).update(s.output.data)
  return { after,sources,metadata,fingerprint:h.digest('hex') }
}

register('reference_multiface.preview',
  'Read-only native preview of three explicitly authored opaque front, right and top rectangles. Left and right target endpoints are absolute; share one vertical height and a near corner. Integer inverse nearest-cell sampling, closed outside outline, shared-edge priority front then right then top. Reports per-face texel loss. No lighting, perspective or hidden side inference.',
  shape,example,(c,o)=>{
    const r=plan(c,o)
    return {mimeType:'image/png',after:encode(r.after),...r.metadata,fingerprint:r.fingerprint,reviewedVersion:c.row.version}
  },'read')

register('reference_multiface.apply',
  'Save the exact reviewed three-face preview as an independent editable Props draft in one Undo. Sources are unchanged; spatial metadata needs manual review. Requires approved preview, project version and fingerprint.',
  {...shape,approved:z.literal(true),fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},
  {...example,approved:true,fingerprint:'0'.repeat(64)},(c,o)=>{
    const r=plan(c,o)
    check(r.fingerprint===o.fingerprint,'Three-face assembly review changed; preview again','CONFLICT')
    const sources=[...new Set(r.sources.map(s=>s.a.id))]
    const provenance='Three declared visible faces from '+sources.join(', ')+'. Review pivot, anchor and collision before game export.'
    const style=Object.fromEntries(spatialStyle.flatMap(k=>{
      const v=c.p.style[k]??r.sources.find(s=>s.a[k]!==undefined)?.a[k]
      return v===undefined?[]:[[k,v]]
    }))
    const a=c.store.add(c.p,o.name,'Props',r.sources.map((s,i)=>({name:['Front','Right','Top'][i],image:s.output})),
      {...style,source:'Visible face assembly',references:sources,provenance})
    check(c.store.render(a).data.equals(r.after.data),'Saved assembly differs from reviewed pixels')
    return {...result(a),...r.metadata,fingerprint:r.fingerprint}
  })
