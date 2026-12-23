import { z,int } from './registry.js'
import { check,color,set } from './raster.js'
export const materialMapSchema=z.array(z.string().regex(/^[gsvft]{4,24}$/)).min(4).max(24)
export const materialStrokeSchema=z.strictObject({kind:z.enum(['grass','soil','gravel','flagstone','tilled']),points:z.array(z.tuple([int(0,23),int(0,23)])).min(1).max(400),radius:int(0,2).default(0),selection:z.enum(['stroke','fill']).default('stroke')})
const codes={grass:'g',soil:'s',gravel:'v',flagstone:'f',tilled:'t'}
export function materialRows(recipe){
 const h=recipe.elevation.heights,w=h[0].length
 const rows=recipe.materials??h.map(()=> 'g'.repeat(w))
 check(rows.length===h.length&&rows.every(r=>r.length===w),'Material map dimensions differ from elevation')
 return rows
}
// Conservatively exclude entire cells touching water, shore, bridge, terrain projection.
export function materialEligibility(w,h,altered,water){
 const cols=w/32,rows=h/32,ok=new Uint8Array(cols*rows).fill(1)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const n=y*w+x,b=n*4
  if(altered[n]||water?.mask.data[b]||water?.deckMask?.data[b]||water?.routing?.data[b]){
   // Buffer protects shoreline and bridge contact shadows from replacement.
   for(let cy=Math.max(0,(y-8)>>5);cy<=Math.min(rows-1,(y+8)>>5);cy++)for(let cx=Math.max(0,(x-8)>>5);cx<=Math.min(cols-1,(x+8)>>5);cx++)ok[cy*cols+cx]=0
  }
 }
 return ok
}
export function validateMaterials(rows,ok){
 const cols=rows[0].length
 for(let y=0;y<rows.length;y++)for(let x=0;x<cols;x++)if(rows[y][x]!=='g')check(ok[y*cols+x],'Material overlaps water, bridge, shore or projected terrain')
}
export function editMaterialStroke(recipe,strokeInput,ok){
 const s=materialStrokeSchema.parse(strokeInput),rows=materialRows(recipe).map(r=>[...r]),w=rows[0].length,h=rows.length
 const inside=(x,y)=>x>=0&&x<w&&y>=0&&y<h
 check(s.points.every(([x,y])=>inside(x,y)),'Material stroke outside map')
 const selected=new Set(),target=codes[s.kind]
 const add=(x,y)=>{if(inside(x,y))selected.add(y*w+x)}
 if(s.selection==='fill'){
  check(s.points.length===1&&s.radius===0,'Material fill requires one point and radius zero')
  const [x,y]=s.points[0],n=y*w+x,base=rows[y][x],queue=[n]
  check(ok[n]||target==='g','Material fill starts on a blocked cell')
  selected.add(n)
  for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const cx=queue[i]%w+dx,cy=(queue[i]/w|0)+dy,k=cy*w+cx
   if(inside(cx,cy)&&!selected.has(k)&&rows[cy][cx]===base&&(ok[k]||target==='g')){selected.add(k);queue.push(k)}
  }
 }else{
  const stamp=(x,y)=>{for(let dy=-s.radius;dy<=s.radius;dy++)for(let dx=-s.radius;dx<=s.radius;dx++)if(dx*dx+dy*dy<=s.radius*s.radius)add(x+dx,y+dy)}
  const line=([x,y],[xx,yy])=>{let dx=Math.abs(xx-x),dy=-Math.abs(yy-y),sx=x<xx?1:-1,sy=y<yy?1:-1,e=dx+dy;while(true){stamp(x,y);if(x===xx&&y===yy)break;const p=2*e;if(p>=dy){e+=dy;x+=sx}if(p<=dx){e+=dx;y+=sy}}}
  stamp(...s.points[0]);for(let i=1;i<s.points.length;i++)line(s.points[i-1],s.points[i])
 }
 check([...selected].every(n=>ok[n]||target==='g'),'Material stroke overlaps water, bridge, shore or projected terrain')
 let changed=0;for(const n of selected){const x=n%w,y=n/w|0;if(rows[y][x]!==target){changed++;rows[y][x]=target}}
 const next={...recipe,materials:rows.map(r=>r.join(''))}
 if(next.materials.every(r=>/^g+$/.test(r)))delete next.materials
 return {recipe:next,selectedCells:selected.size,changedCells:changed}
}
const ramps={s:['#776045','#896e4d','#957956','#a6875d','#aa8e65'],v:['#77745f','#89856d','#97927a','#aaa48b','#bbb69a'],f:['#777463','#8b8773','#a19d86','#b1ab90','#c3bca1']}
const palettes=Object.fromEntries(Object.entries(ramps).map(([k,v])=>[k,v.map(color)]))
function hash(x,y,seed){let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
function texture(m,x,y,seed){
 const p=palettes[m],wave=Math.sin(x*.07+y*.04)+.6*Math.sin(y*.13-x*.08)
 if(m==='s'){
  const jx=x>>3,jy=y>>3,rx=x%8,ry=y%8,n=hash(jx,jy,seed)
  if(n>.46&&rx>=2&&rx<=4&&ry===4)return p[0]
  if(n>.46&&rx>=1&&rx<=3&&ry===3)return p[4]
  return p[wave>.8?3:wave<-.8?1:2]
 }
 if(m==='v'){
  const bx=x>>3,by=y>>3,rx=x%8,ry=y%8,n=hash(bx,by,seed)
  const px=1+Math.floor(n*6),py=1+Math.floor(hash(bx,by,seed+1)*6),d=Math.abs(rx-px)+Math.abs(ry-py)
  return p[n<.22?1:d===0?4:d===1?(ry<py||rx<px?3:0):wave>.8?2:1]
 }
 const row=Math.floor(y/10),yy=y%10,offset= row%2?7:0,xx=(x+offset)%14,col=Math.floor((x+offset)/14),n=hash(col,row,seed)
 if(yy===9||xx===13)return p[0]
 if(yy===0||xx===0)return p[3]
 return p[n<.33?1:n<.76?2:3]
}
// Continuous world-pixel textures; irregular grass fringe retreats within selected cells only.
export function drawWorldMaterial(output,x,y,pad,rows,seed,art){
 const cx=x>>5,cy=y>>5,m=rows[cy]?.[cx]
 if(!m||m==='g')return
 if(m==='t'){const ink=tilledMaterial(rows,cx,cy,x,y,seed);if(ink)set(output,x,y+pad,ink);return !!ink}
 if(art==='landscape'){
  const ink=landscapeMaterial(rows,cx,cy,x,y,m,seed)
  if(ink)set(output,x,y+pad,ink)
  return !!ink
 }
 if(art==='organic'&&m!=='f'){
  const painted=organicBoundary(rows,cx,cy,x,y,m,seed)
  if(painted)set(output,x,y+pad,organicMaterial(m,x,y,seed))
  return painted
 }
 const ix=x&31,iy=y&31
 const edge=(u,v,d)=>rows[v]?.[u]!==m?d:32
 const d=Math.min(edge(cx-1,cy,ix),edge(cx+1,cy,31-ix),edge(cx,cy-1,iy),edge(cx,cy+1,31-iy))
 const fringe=1+Math.floor(2*(.5+.5*Math.sin(x*.19+y*.13+seed)) + hash(x>>1,y>>1,seed))
 if(d<fringe)return
 // Rounded outer corners and irregular grass clusters reduce grid-shaped edges.
 for(const [sx,sy] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
  if(rows[cy]?.[cx+sx]===m||rows[cy+sy]?.[cx]===m)continue
  const u=sx<0?ix:31-ix,v=sy<0?iy:31-iy
  if(u<6&&v<6&&Math.hypot(6-u,6-v)>5+hash(x,y,seed))return
 }
 set(output,x,y+pad,d===fringe?palettes[m][0]:texture(m,x,y,seed))
 return true
}

// Coherent lattice value noise, not a repeated tile pattern.
function field(x,y,seed,scale){
 const gx=Math.floor(x/scale),gy=Math.floor(y/scale),fx=x/scale-gx,fy=y/scale-gy
 const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),a=hash(gx,gy,seed),b=hash(gx+1,gy,seed),c=hash(gx,gy+1,seed),d=hash(gx+1,gy+1,seed)
 return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v
}
const organicTones={
 s:['#88704f','#8d7452','#907754','#947a56','#806849','#a58b62'].map(color),
 v:['#817d64','#8a866d','#908c75','#77745e','#a6a18a'].map(color)
}
function organicMaterial(m,x,y,seed){
 const p=organicTones[m],macro=field(x,y,seed+11,31),micro=field(x,y,seed+23,9),tone=.42*macro+.58*micro
 // Original, world-space jittered clusters. No alignment to 32px cell boundaries.
 const size=m==='s'?12:7,bx=Math.floor(x/size),by=Math.floor(y/size)
 let best
 for(let cy=by-1;cy<=by+1;cy++)for(let cx=bx-1;cx<=bx+1;cx++){
  const n=hash(cx,cy,seed+51);if(n<(m==='s'?.48:.34))continue
  const px=cx*size+1+Math.floor(hash(cx,cy,seed+61)*(size-2)),py=cy*size+1+Math.floor(hash(cx,cy,seed+71)*(size-2))
  const dx=x-px,dy=y-py,d=Math.abs(dx)+(m==='s'?2:1)*Math.abs(dy)
  if(!best||d<best.d)best={dx,dy,d,n}
 }
 if(best&&best.d<=(m==='s'?2+(best.n>.83):1+(best.n>.85))){
  if(m==='s')return p[best.dy>0?4:5]
  return p[best.dy>0||best.dx>0?3:4]
 }
 if(m==='s')return p[tone<.29?0:tone<.62?1:tone<.81?2:3]
 return p[tone<.3?0:tone<.7?1:2]
}
function organicBoundary(rows,cx,cy,x,y,m,seed){
 const same=(x,y)=>rows[y]?.[x]===m,ix=x&31,iy=y&31
 const noise=field(x,y,seed+101,12)*.6+field(x,y,seed+111,4)*.4
 const retreat=2.3+noise*5.8
 let distance=32
 // Distance to each nearby exterior cell rectangle; no external pixels can be painted.
 for(let ny=cy-1;ny<=cy+1;ny++)for(let nx=cx-1;nx<=cx+1;nx++){
  if(same(nx,ny))continue
  const dx=Math.max(0,nx*32-x,x-(nx*32+31)),dy=Math.max(0,ny*32-y,y-(ny*32+31))
  distance=Math.min(distance,Math.hypot(dx,dy))
 }
 if(distance<=retreat)return false
 // Round convex corners. This supplements the distance field (which otherwise leaves a square corner).
 for(const [sx,sy] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
  if(same(cx+sx,cy)||same(cx,cy+sy))continue
  const radius=13+noise*5,u=sx<0?ix:31-ix,v=sy<0?iy:31-iy
  if(u<radius&&v<radius&&Math.hypot(radius-u,radius-v)>radius-retreat)return false
 }
 // Keep some grass intrusions near the edge, coherent in world space.
 if(distance<retreat+3&&field(x,y,seed+121,5)>.73)return false
 return true
}


const landscapeTones={
 s:['#70583e','#826747','#8d724d','#977e55','#a58a60','#b39a70'].map(color),
 v:['#666653','#797962','#888871','#97967e','#acaa92','#bdb9a2'].map(color),
 f:['#656454','#777765','#8b8974','#9e9b82','#b4b19a','#c1bea8'].map(color)
}
// Signed local distance to the outside of the authored non-grass region.
// Different painted materials share solid edges, while the outer edge retreats
// inward only; nothing can paint a pixel outside the already validated cells.
function landscapeMaterial(rows,cx,cy,x,y,m,seed){
 const at=(u,v)=>rows[v]?.[u]??'g',ix=x&31,iy=y&31
 const broad=field(x,y,seed+201,22),fine=field(x,y,seed+203,7)
 const retreat=m==='f'?1.5:1.7+8.2*broad+2.4*fine
 let distance=48
 for(let ny=cy-1;ny<=cy+1;ny++)for(let nx=cx-1;nx<=cx+1;nx++){
  if(at(nx,ny)!=='g')continue
  const dx=Math.max(0,nx*32-x,x-(nx*32+31)),dy=Math.max(0,ny*32-y,y-(ny*32+31))
  distance=Math.min(distance,Math.hypot(dx,dy))
 }
 if(distance<retreat)return null
 if(m!=='f')for(const [sx,sy] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
  if(at(cx+sx,cy)!=='g'||at(cx,cy+sy)!=='g')continue
  const radius=10+9*broad,u=sx<0?ix:31-ix,v=sy<0?iy:31-iy
  if(u<radius&&v<radius&&Math.hypot(radius-u,radius-v)>radius+.5)return null
 }
 const p=landscapeTones[m],edge=distance-retreat
 if(edge<1.5) return p[1]
 // Broad subtle tint variation plus sparse small clusters of compacted earth
 // or loose stone. Jittered cluster origins produce no repeating 32px motif.
 const tone=.62*field(x,y,seed+209,46)+.38*field(x,y,seed+211,13)
 // The worn flagstones remain regular enough to read as intentional paving;
 // each masonry row has a stagger and small deterministic edge chips.
 if(m==='f'){
  const row=Math.floor(y/11),yy=y-row*11,offset=row&1?7:0,xx=(x+offset)%15
  const col=Math.floor((x+offset)/15),n=hash(col,row,seed+227)
  if(yy===10||xx===14)return p[0]
  if((yy===0||xx===0)&&!(n>.82&&xx>10))return p[4]
  return p[n<.25?2:n<.78?3:4]
 }
 const size=m==='s'?12:7,bx=Math.floor(x/size),by=Math.floor(y/size)
 let best=null
 for(let cy=by-1;cy<=by+1;cy++)for(let cx=bx-1;cx<=bx+1;cx++){
  const n=hash(cx,cy,seed+231)
  if(n<(m==='s'?.56:.28))continue
  const px=cx*size+1+Math.floor(hash(cx,cy,seed+233)*(size-2)),py=cy*size+1+Math.floor(hash(cx,cy,seed+239)*(size-2))
  const dx=x-px,dy=y-py,rx=m==='s'?2+(n>.92):1+(n>.58),ry=m==='s'?1:1+(n>.85)
  const d=Math.abs(dx)/rx+Math.abs(dy)/ry
  if(!best||d<best.d)best={dx,dy,d,n}
 }
 if(best&&best.d<=1){
  if(m==='s')return p[best.dy>0?1:best.n>.85?5:3]
  return p[best.dy>0||best.dx>0?1:4]
 }
 const nearOther=[[-1,0,ix],[1,0,31-ix],[0,-1,iy],[0,1,31-iy]].some(([dx,dy,d])=>d<3&&at(cx+dx,cy+dy)!=='g'&&at(cx+dx,cy+dy)!==m)
 if(nearOther&&fine>.76)return p[4]
 return p[tone<.23?1:tone<.65?2:3]
}

// Optional tilled field: deliberate rectangular cultivation, not natural trail
// erosion. Furrow bands live in world coordinates, so internal tile borders
// are invisible. A compact soil rim stops rows cleanly at authored boundaries.
const tilledTones=['#634932','#725236','#7d5b3c','#896444','#936c48','#9c754e','#aa8157'].map(color)
function tilledMaterial(rows,cx,cy,x,y,seed){
 const same=(u,v)=>rows[v]?.[u]==='t',ix=x&31,iy=y&31
 let d=48
 for(let ny=cy-1;ny<=cy+1;ny++)for(let nx=cx-1;nx<=cx+1;nx++){
  if(same(nx,ny))continue
  const dx=Math.max(0,nx*32-x,x-(nx*32+31)),dy=Math.max(0,ny*32-y,y-(ny*32+31))
  d=Math.min(d,Math.hypot(dx,dy))
 }
 // The rim and clipped corners are intentional; no terrain outside the
 // selected cells is changed, including adjacent paths, water and cliffs.
 if(d<2)return null
 for(const [sx,sy] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
  if(same(cx+sx,cy)||same(cx,cy+sy))continue
  const u=sx<0?ix:31-ix,v=sy<0?iy:31-iy
  if(u+v<7)return null
 }
 const broad=field(x,y,seed+302,37),fine=field(x,y,seed+303,8)
 if(d<5)return tilledTones[broad>.7?4:fine<.3?2:3]
 const row=Math.floor(y/8),band=y-row*8
 // A dark groove, warm upper-left ridge face, and lower falloff.
 // Small flecks share the ridge alignment; they cannot break its silhouette.
 const bases=[1,2,3,5,4,3,2,2]
 let tone=bases[band]
 if((band===2||band===3)&&fine>.68)tone=Math.min(6,tone+1)
 if(band===3&&fine<.43)tone--
 if(band===4&&fine<.28)tone--
 if((band===1||band===6)&&hash(x>>2,row,seed+310)>.9)tone--
 if(broad<.18&&band>=2&&band<=5)tone--
 return tilledTones[tone]
}
