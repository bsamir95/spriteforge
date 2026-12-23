// Shared deterministic region-scale grouping for reviewed samples and target proposals.
// Callers establish safe opaque pixels; no inference or material label happens here.
const steps=[[-1,0],[1,0],[0,-1],[0,1]]
function neighbors(i,w,h,visit){
 const x=i%w,y=Math.floor(i/w)
 for(const [dx,dy] of steps){const u=x+dx,v=y+dy;if(u>=0&&u<w&&v>=0&&v<h)visit(v*w+u)}
}
function hue(r,g,b){
 const max=Math.max(r,g,b),min=Math.min(r,g,b),c=max-min
 if(!c)return {angle:0,chroma:0}
 const angle=(max===r?(g-b)/c:max===g?2+(b-r)/c:4+(r-g)/c)*60
 return {angle:(angle+360)%360,chroma:c}
}
function compatible(a,b,limit,angleLimit){
 const diff=Math.max(Math.abs(a.r-b.r),Math.abs(a.g-b.g),Math.abs(a.b-b.b))
 if(diff>limit)return false
 const dist=Math.abs(a.angle-b.angle)
 if(a.chroma>=22&&b.chroma>=22)return Math.min(dist,360-dist)<=angleLimit
 // Avoid a generic neutral outline gluing a colorful material to another.
 if((a.chroma>=22)!==(b.chroma>=22))return diff<=18
 return true
}
// Local color continuity proposes candidate groups, not labels. Anchor limit
// prevents the flood-fill from chaining an arbitrarily long color gradient.
export function groupMaterialPixels(raster,safe){
 const {w,h,data}=raster,colors=new Array(w*h),owner=new Int32Array(w*h).fill(-1),groups=[],cache=new Map()
 for(let i=0;i<safe.length;i++)if(safe[i]){
  const at=i*4,key=data.readUInt32BE(at)
  if(!cache.has(key)){
   const [r,g,b]=data.subarray(at,at+3)
   cache.set(key,{r,g,b,...hue(r,g,b)})
  }
  colors[i]=cache.get(key)
 }
 for(let start=0;start<safe.length;start++){
  if(!safe[start]||owner[start]>=0)continue
  const seed=colors[start],index=groups.length,queue=[start]
  owner[start]=index
  let x0=w,y0=h,x1=0,y1=0
  for(let cursor=0;cursor<queue.length;cursor++){
   const i=queue[cursor],x=i%w,y=Math.floor(i/w)
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   neighbors(i,w,h,j=>{
    if(!safe[j]||owner[j]>=0||!compatible(colors[i],colors[j],42,32)||!compatible(seed,colors[j],76,38))return
    owner[j]=index;queue.push(j)
   })
  }
  const box={x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}
  let thin=0
  for(const i of queue){
   let degree=0;neighbors(i,w,h,j=>{if(owner[j]===index)degree++})
   if(degree<=2)thin++
  }
  groups.push({index,start,queue,bounds:box,thinFraction:thin/queue.length})
 }
 return {groups,owner}
}
