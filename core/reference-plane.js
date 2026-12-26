// User-declared flat visible face projection. Preserves native texels by
// inverse integer nearest-neighbor sampling; no hidden surface generation.
import {createHash} from 'node:crypto'
import {asset,id,int,label,register,result,tools,z} from './registry.js'
import {bitmap,bounds,check,png} from './raster.js'
import {digest,findAsset,findLayer} from './store.js'
import {materialRasterTarget} from './material-samples.js'
import {protectedRasterMask} from './protected-regions.js'

const edge=int(0,256),point=z.tuple([edge,edge])
const shape={...asset,layerId:id,planar:z.literal(true),sourceRect:z.strictObject({x:int(0,255),y:int(0,255),width:int(2,256),height:int(2,256)}),
 target:z.tuple([point,point,point]),preserveColumns:z.array(int(0,255)).min(1).max(256).optional(),preserveSilhouette:z.literal(true).optional()}
const fingerprint=z.string().regex(/^[a-f0-9]{64}$/)
const example={assetId:'plaque',layerId:'face',planar:true,sourceRect:{x:5,y:7,width:24,height:18},target:[[6,11],[28,6],[6,29]]}
const enc=im=>png(im).toString('base64')
const rgbHex=n=>'#'+(n>>>8).toString(16).padStart(6,'0')
function geometry(rect,target,w,h){
 const {x,y,width,height}=rect,[[tx,ty],[rx,ry],[bx,by]]=target
 check(x+width<=w&&y+height<=h,'Source plane leaves the native canvas')
 const ux=rx-tx,uy=ry-ty,vx=bx-tx,vy=by-ty
 check(vx===0&&vy===height&&ux>=width*.8&&ux<=width&&Math.abs(uy)<=ux*.5,
  'Use an upright rectangular face: positive horizontal foreshortening 80–100%, original height, and bounded shear')
 const fourth=[rx,ry+vy]
 check([...target,fourth].every(([px,py])=>px>=0&&px<=w&&py>=0&&py<=h),'Projected plane leaves the native canvas')
 return {tx,ty,ux,uy,vy,fourth}
}
// Select exact source columns monotonically, with no duplicates. The cost is
// squared displacement from the legacy nearest-neighbor source index for each
// target column. Suffix DP allows deterministic lexicographically smallest ties.
function columnPlan(x,width,targetWidth,pins){
 if(pins===undefined)return undefined
 check(pins.length<=targetWidth,'Required source columns exceed target width')
 check(pins.every((v,i)=>v>=x&&v<x+width&&(i===0||v>pins[i-1])),
  'Required source columns must be distinct ascending native X indices inside the source rectangle')
 const required=new Set(pins.map(v=>v-x))
 const nearest=Array.from({length:targetWidth},(_,i)=>Math.floor((2*i+1)*width/(2*targetWidth)))
 const dp=Array.from({length:width+1},()=>new Float64Array(targetWidth+1).fill(Infinity))
 dp[width][targetWidth]=0
 for(let j=width-1;j>=0;j--)for(let i=targetWidth;i>=0;i--){
  const skip=required.has(j)?Infinity:dp[j+1][i]
  const take=i<targetWidth?(j-nearest[i])**2+dp[j+1][i+1]:Infinity
  dp[j][i]=Math.min(skip,take)
 }
 check(Number.isFinite(dp[0][0]),'Required source columns cannot fit the target width')
 const retainedColumns=[],droppedColumns=[]
 let i=0
 for(let j=0;j<width;j++){
  if(i<targetWidth&&(j-nearest[i])**2+dp[j+1][i+1]===dp[j][i]){
   retainedColumns.push(x+j);i++
  }else droppedColumns.push(x+j)
 }
 check(i===targetWidth&&pins.every(v=>retainedColumns.includes(v)),'Required source column sampling failed')
 return {preserveColumns:[...pins],retainedColumns,droppedColumns,preservedColumnCount:pins.length}
}
// Label native foreground with 8-connectivity and background with 4-connectivity.
// Enclosed holes have positive labels, exterior background is zero. The
// source→target texel bijection must preserve these component partitions.
function topology(mask,w,h){
 const fg=new Int32Array(mask.length),bg=new Int32Array(mask.length),visited=new Uint8Array(mask.length)
 let components=0,holes=0
 const offsets4=[[-1,0],[1,0],[0,-1],[0,1]],offsets8=[...offsets4,[-1,-1],[-1,1],[1,-1],[1,1]]
 for(let i=0;i<mask.length;i++){
  if(visited[i])continue
  const solid=!!mask[i],queue=[i],offsets=solid?offsets8:offsets4
  visited[i]=1;let border=false
  for(let k=0;k<queue.length;k++){
   const j=queue[k],x=j%w,y=Math.floor(j/w)
   if(x===0||y===0||x===w-1||y===h-1)border=true
   for(const [dx,dy]of offsets){
    const nx=x+dx,ny=y+dy,n=ny*w+nx
    if(nx>=0&&nx<w&&ny>=0&&ny<h&&!visited[n]&&!!mask[n]===solid){visited[n]=1;queue.push(n)}
   }
  }
  const label=solid?++components:border?0:++holes,dst=solid?fg:bg
  for(const j of queue)dst[j]=label
 }
 return {fg,bg,components,holes}
}
function exactTopology(source,target,mapping,w,h){
 const a=topology(source,w,h),b=topology(target,w,h),forward=new Map(),reverse=new Map()
 check(a.components===b.components&&a.holes===b.holes,'Projected silhouette would change connected components or enclosed holes')
 for(const [i,j] of mapping){
  const solid=!!source[i],x=solid?a.fg[i]:a.bg[i],y=solid?b.fg[j]:b.bg[j]
  check(solid===!!target[j]&&(x===0)===(y===0),'Projected silhouette would change connected components or enclosed holes')
  const sx=(solid?'f':'b')+x,sy=(solid?'f':'b')+y
  check((!forward.has(sx)||forward.get(sx)===sy)&&(!reverse.has(sy)||reverse.get(sy)===sx),
   'Projected silhouette would split or merge a reviewed component or hole')
  forward.set(sx,sy);reverse.set(sy,sx)
 }
 return {sourceComponents:a.components,projectedComponents:b.components,sourceEnclosedHoles:a.holes,projectedEnclosedHoles:b.holes}
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Review the visible plane at its current project version')
 const {a,layer}=materialRasterTarget(c.p,o)
 check(!a.approved&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!layer.nativeContour&&
  layer.opacity===1&&layer.blend==='normal','Choose an unapproved standalone normal-blend native raster face without linked geometry')
 const raw=c.store.pixels(a,layer.pixels),{w,h}=raw,rect=o.sourceRect,{x,y,width,height}=rect
 const g=geometry(rect,o.target,w,h),{tx,ty,ux,uy,vy}=g
 const silhouetteMode=o.preserveSilhouette===true
 if(silhouetteMode)check(ux===width,'Silhouette preservation requires original native width without compression')
 const structure=columnPlan(x,width,ux,o.preserveColumns)
 const sourceSilhouette=silhouetteMode?new Uint8Array(w*h):null,targetSilhouette=silhouetteMode?new Uint8Array(w*h):null
 const mapping=silhouetteMode?[]:null
 let sourceOpaque=0,projectedOpaque=0
 const before=c.store.render(a),others=c.store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
 const guard=protectedRasterMask(c.store,a),replacement={...raw,data:Buffer.from(raw.data)},changed=bitmap(w,h)
 const allowed=c.p.style.locked?new Set(c.p.style.palette.map(s=>s.toLowerCase())):null
 const sourceMask=new Uint8Array(w*h),sampled=new Uint8Array(w*h),sourceColors=new Map(),projectedColors=new Map()
 for(let v=y;v<y+height;v++)for(let u=x;u<x+width;u++){
  const i=v*w+u,at=i*4,n=raw.data.readUInt32BE(at)
  if(silhouetteMode){
   check((n===0||(n&255)===255)&&before.data.readUInt32BE(at)===n&&!others.data[at+3],
    'Silhouette source must contain only isolated opaque pixels or genuinely empty transparent pixels')
  }else check((n&255)===255&&before.data.readUInt32BE(at)===n&&!others.data[at+3],
   'Source plane must be fully opaque, visible and isolated for every rectangular texel')
  check(!guard?.data[at+3],'Source plane intersects protected artwork')
  if((n&255)===255){
   check(!allowed||allowed.has(rgbHex(n)),'Source plane contains a color outside the locked project palette')
   sourceColors.set(n,(sourceColors.get(n)||0)+1);sourceOpaque++
   if(silhouetteMode)sourceSilhouette[i]=1
  }
  sourceMask[i]=1;replacement.data.fill(0,at,at+4)
 }
 if(silhouetteMode)check(sourceOpaque>0&&sourceOpaque<width*height,'Silhouette preservation requires both opaque artwork and genuinely transparent pixels')
 let projectedTexels=0,distinctSampled=0
 // Target/source pixel edges are integers; evaluate each target pixel center
 // with doubled integer numerators to avoid floating boundary instability.
 for(let v=0;v<h;v++)for(let u=tx;u<tx+ux;u++){
  const q=2*(u-tx)+1,r=(2*(v-ty)+1)*ux-uy*q
  if(r<0||r>=2*ux*height)continue
  const i=v*w+u,at=i*4
  check(!guard?.data[at+3]&&!others.data[at+3],'Projected face would overlap protected or other visible artwork')
  check(sourceMask[i]||(silhouetteMode?raw.data.readUInt32BE(at)===0:!raw.data[at+3]),'Projected face would overwrite artwork outside the selected source rectangle')
  const sx=structure?structure.retainedColumns[u-tx]:x+Math.floor(q*width/(2*ux)),sy=y+Math.floor(r/(2*ux)),j=sy*w+sx
  const rgba=raw.data.readUInt32BE(j*4)
  check(sourceMask[j]&&((rgba&255)===255||(silhouetteMode&&rgba===0)),'Projection encountered a missing source texel')
  replacement.data.writeUInt32BE(rgba,at)
  if((rgba&255)===255){projectedColors.set(rgba,(projectedColors.get(rgba)||0)+1);projectedOpaque++;if(silhouetteMode)targetSilhouette[i]=1}
  if(silhouetteMode)mapping.push([j,i])
  projectedTexels++;if(!sampled[j]){sampled[j]=1;distinctSampled++}
 }
 check(projectedTexels===ux*height,'Projection does not fill the reviewed target plane')
 let silhouette
 if(silhouetteMode){
  check(distinctSampled===width*height&&projectedOpaque===sourceOpaque,'Silhouette projection must preserve every reviewed native texel exactly')
  silhouette={sourceOpaqueTexels:sourceOpaque,projectedOpaqueTexels:projectedOpaque,
   sourceTransparentTexels:width*height-sourceOpaque,projectedTransparentTexels:projectedTexels-projectedOpaque,
   ...exactTopology(sourceSilhouette,targetSilhouette,mapping,w,h)}
 }
 if(structure){
  let preservedTexelCount=0
  for(const sx of structure.preserveColumns)for(let sy=y;sy<y+height;sy++)preservedTexelCount+=sampled[sy*w+sx]
  check(preservedTexelCount===structure.preservedColumnCount*height,'Required source column would lose native texels')
  structure.preservedTexelCount=preservedTexelCount
 }
 check([...sourceColors.keys()].every(n=>projectedColors.has(n)),'Projection would remove an entire source color; choose a less compressed or different face')
 const after=c.store.render(a,0,undefined,new Map([[layer.id,replacement]]))
 let changedPixels=0
 for(let at=0;at<raw.data.length;at+=4){
  const differs=raw.data.readUInt32BE(at)!==replacement.data.readUInt32BE(at)
  check(differs===(before.data.readUInt32BE(at)!==after.data.readUInt32BE(at)),
   'Projected face would change hidden or non-contributing pixels')
  if(differs){changed.data[at+3]=255;changedPixels++}
 }
 check(changedPixels>0,'The visible plane would not change')
 const loss=new Map(),lostMask=bitmap(w,h)
 for(let i=0;i<sourceMask.length;i++)if(sourceMask[i]&&!sampled[i]){
  const n=raw.data.readUInt32BE(i*4);lostMask.data[i*4+3]=255;loss.set(n,(loss.get(n)||0)+1)
 }
 const lostColors=[...loss].map(([n,lostTexels])=>({color:rgbHex(n),sourceTexels:sourceColors.get(n),lostTexels,projectedTexels:projectedColors.get(n)}))
  .sort((a,b)=>b.lostTexels-a.lostTexels||a.color.localeCompare(b.color))
 const rare=lostColors.filter(r=>r.sourceTexels<=3)
 const metrics={sourceTexels:width*height,projectedTexels,distinctSourceTexelsSampled:distinctSampled,droppedSourceTexels:width*height-distinctSampled,
  sampleFraction:distinctSampled/(width*height),transparentHoles:0,sourceColors:sourceColors.size,projectedColors:projectedColors.size,
  entireColorsLost:0,lostColorSummary:lostColors.slice(0,16),lostColorOmitted:Math.max(0,lostColors.length-16),
  rareColorTexelsLost:rare.reduce((n,r)=>n+r.lostTexels,0),rareColorLoss:rare.slice(0,16),rareColorOmitted:Math.max(0,rare.length-16),
  lostSourceBounds:bounds(lostMask),changedPixels,changedBounds:bounds(changed)}
 const metadata={sourceRect:rect,target:o.target,fourth:g.fourth,metadataNeedsReview:true,projection:'visible-upright-planar-face',selectionScope:'explicit-source-rectangle',
  existingSelectionUnchanged:!!a.selection,
  metrics,outputSha256:digest(after.data),...(structure?{structure}:{}),...(silhouette?{silhouette}:{})}
 const fp=createHash('sha256').update(JSON.stringify(['reference-plane-v1',a.id,layer.id,c.row.version,metadata,a.protectedRegions]))
  .update(raw.data).update(before.data).update(others.data).update(replacement.data).update(after.data).digest('hex')
 return {a,layer,replacement,before,after,changed,lostMask,metadata,fingerprint:fp}
}
register('reference_plane.preview',
 'Review a user-declared upright flat rectangular visible face using three integer target edge anchors. Native nearest-neighbor inverse sampling preserves exact existing colors, upright height and 80–100% width, with bounded horizontal shear. Rejects transparent source by default, hidden/overlapping/protected artwork, clipping, total source color loss and unchanged results. The explicit source rectangle defines scope independently of any active selection, which stays unchanged. Reports discarded texels and mandatory spatial metadata review. Optional preserveColumns pins explicitly selected absolute native X columns to prevent structural detail loss; reports retained/dropped columns and actual retained pinned texels. Opt-in preserveSilhouette:true preserves explicit isolated opaque and genuinely empty transparent texels at original native width, including each connected component and enclosed hole; partial alpha, compression and topology changes reject. No automatic feature detection. No hidden face or full object perspective inference. Optional includeLostMask returns the exact binary discarded-source-pixel mask in original canvas coordinates.',
 {...shape,includeLostMask:z.boolean().optional()},example,(c,o)=>{
 const r=plan(c,o);return {mimeType:'image/png',before:enc(r.before),after:enc(r.after),changedMask:enc(r.changed),
  ...(o.includeLostMask?{lostMask:enc(r.lostMask)}:{}),...r.metadata,fingerprint:r.fingerprint,reviewedVersion:c.row.version}
},'read')
register('reference_plane.apply',
 'Save exact reviewed visible planar projection as one editable duplicate in one Undo. Source, unrelated native pixels and existing asset metadata remain unchanged; spatial gameplay metadata needs manual review. Requires explicit planar declaration, approval, version and fingerprint.',
 {...shape,name:label.optional(),approved:z.literal(true),fingerprint},{...example,approved:true,fingerprint:'0'.repeat(64)},(c,o)=>{
 const r=plan(c,o);check(r.fingerprint===o.fingerprint,'Visible plane review changed; preview again','CONFLICT')
 const {assetId}=tools.get('asset.duplicate').run(c,{assetId:r.a.id,name:o.name??r.a.name.slice(0,72)+' · projected face'})
 const copy=findAsset(c.p,assetId)
 findLayer(copy,r.layer.id).pixels=c.store.put(r.replacement)
 check(c.store.render(copy).data.equals(r.after.data),'Saved planar projection differs from reviewed pixels')
 return {...result(copy,[r.layer.id]),...r.metadata,fingerprint:r.fingerprint}
})
