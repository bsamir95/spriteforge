import {bitmap,blit,check} from './raster.js'
import {terrainSurfaceNeighborChoice} from './terrain.js'
import {continuousPathDistance,pathProjectionBudget} from './continuous-path-geometry.js'
import {validatePathContact} from './continuous-path-materials.js'

const mix=(a,b,t)=>a+(b-a)*t
function hash(x,y,s){
  let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1274126177)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
function field(x,y,size,seed){
  const u=x/size,v=y/size,a=Math.floor(u),b=Math.floor(v)
  let p=u-a,q=v-b
  p=p*p*(3-2*p);q=q*q*(3-2*q)
  return mix(mix(hash(a,b,seed),hash(a+1,b,seed),p),mix(hash(a,b+1,seed),hash(a+1,b+1,seed),p),q)
}
function labelComponents(bits,width,height,value){
  const tagged=new Int32Array(bits.length).fill(-1),queue=new Int32Array(bits.length)
  let count=0
  for(let i=0;i<bits.length;i++){
    if(bits[i]!==value||tagged[i]!==-1)continue
    let head=0,tail=1
    queue[0]=i;tagged[i]=count
    while(head<tail){
      const at=queue[head++],x=at%width,y=Math.floor(at/width)
      const add=j=>{if(bits[j]===value&&tagged[j]===-1){tagged[j]=count;queue[tail++]=j}}
      if(x>0)add(at-1)
      if(x+1<width)add(at+1)
      if(y>0)add(at-width)
      if(y+1<height)add(at+width)
    }
    count++
  }
  return {tagged,count}
}
function sameTopology(before,after){
  if(before.count!==after.count)return false
  const a=new Int32Array(before.count).fill(-1),b=new Int32Array(after.count).fill(-1)
  for(let i=0;i<before.tagged.length;i++){
    const x=before.tagged[i],y=after.tagged[i]
    if(x<0||y<0)continue
    if(a[x]>=0&&a[x]!==y||b[y]>=0&&b[y]!==x)return false
    a[x]=y;b[y]=x
  }
  return !a.includes(-1)&&!b.includes(-1)
}
// A local removal/addition is safe only when all direct neighbors of
// each material are still joined through the eight surrounding pixels.
// This conservative 4-neighbor test refuses single-pixel topology changes.
function localGroups(bits,width,height,i,value){
  const x=i%width,y=Math.floor(i/width),local=new Int8Array(9).fill(-1)
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue
    const u=x+dx,v=y+dy
    if(u>=0&&v>=0&&u<width&&v<height&&bits[v*width+u]===value)local[(dy+1)*3+dx+1]=0
  }
  let count=0
  for(const start of [1,3,5,7]){
    if(local[start]!==0)continue
    count++
    local[start]=1
    const stack=[start]
    while(stack.length){
      const j=stack.pop(),u=j%3,v=Math.floor(j/3)
      for(const k of [u>0?j-1:-1,u<2?j+1:-1,v>0?j-3:-1,v<2?j+3:-1]){
        if(k>=0&&local[k]===0){local[k]=1;stack.push(k)}
      }
    }
  }
  return count
}
function filterSafeMotion(canonical,candidate,width,height){
  const safe=new Uint8Array(canonical),changed=[]
  for(let i=0;i<safe.length;i++)if(safe[i]!==candidate[i])changed.push(i)
  let applied=0
  // Two deterministic sweeps allow an adjacent safe move made on the first
  // pass to unblock a second pixel. This is not an unbounded flood search.
  for(let pass=0;pass<2;pass++)for(const i of changed){
    if(safe[i]===candidate[i])continue
    if(localGroups(safe,width,height,i,0)===1&&localGroups(safe,width,height,i,1)===1){
      safe[i]=candidate[i];applied++
    }
  }
  return {safe,applied,filtered:changed.length-applied}
}
function coverage(recipe,distance){
  const {width,height,seed,edgeStrength}=recipe
  const canonical=Uint8Array.from(distance,d=>d>=0?1:0)
  const fg=labelComponents(canonical,width,height,1)
  check(fg.count>0,'Path has no visible pixels')
  if(!edgeStrength)return {mask:canonical,edgeStrengthApplied:0,edgeAdjustedPixels:0,topologyFilteredPixels:0,components:fg.count}
  const bg=labelComponents(canonical,width,height,0)
  const motion=new Float32Array(distance.length)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x
    if(Math.abs(distance[i])>edgeStrength)continue
    // Low-frequency field only: map-continuous shoulder changes, ≤2 native
    // pixels. No scattered noise or 32px mask-local edge phase.
    motion[i]=edgeStrength*(.84*(2*field(x,y,37,seed+31)-1)+.16*(2*field(x,y,19,seed+71)-1))
  }
  for(const scale of [1,.5]){
    const mask=Uint8Array.from(distance,(d,i)=>d+scale*motion[i]>=0?1:0)
    const matches=candidate=>sameTopology(fg,labelComponents(candidate,width,height,1))&&sameTopology(bg,labelComponents(candidate,width,height,0))
    if(matches(mask)){
      let changed=0
      for(let i=0;i<mask.length;i++)if(mask[i]!==canonical[i])changed++
      return {mask,edgeStrengthApplied:edgeStrength*scale,edgeAdjustedPixels:changed,topologyFilteredPixels:0,components:fg.count}
    }
    const filtered=filterSafeMotion(canonical,mask,width,height)
    if(filtered.applied&&matches(filtered.safe))return {mask:filtered.safe,edgeStrengthApplied:edgeStrength*scale,
      edgeAdjustedPixels:filtered.applied,topologyFilteredPixels:filtered.filtered,components:fg.count}
  }
  return {mask:canonical,edgeStrengthApplied:0,edgeAdjustedPixels:0,topologyFilteredPixels:0,components:fg.count}
}
export function renderContinuousPath(recipe,materials){
  validatePathContact(recipe,materials)
  const {width,height,seed,paths}=recipe
  const {distance,projectedSamples}=continuousPathDistance(recipe)
  const {mask,edgeStrengthApplied,edgeAdjustedPixels,topologyFilteredPixels,components}=coverage(recipe,distance)
  const ground=bitmap(width,height),path=bitmap(width,height)
  const columns=Math.ceil(width/32),rows=Math.ceil(height/32)
  const choices={}
  for(const [role,tiles] of Object.entries(materials.families)){
    const salt=role==='foreground'?0x6a09e667:0xbb67ae85
    choices[role]=Array.from({length:rows},(_,y)=>Array.from({length:columns},(_,x)=>
      tiles[terrainSurfaceNeighborChoice(x,y,seed^salt,tiles.length)]))
  }
  const contact=recipe.contact?parseInt(recipe.contact.color.slice(1),16):null
  let paintedPixels=0,contactPixels=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,at=i*4,tileAt=((y%32)*32+x%32)*4
    const bx=Math.floor(x/32),by=Math.floor(y/32)
    choices.background[by][bx].data.copy(ground.data,at,tileAt,tileAt+4)
    if(!mask[i])continue
    paintedPixels++
    choices.foreground[by][bx].data.copy(path.data,at,tileAt,tileAt+4)
    // Sparse connected shoulder accent, not a solid outlined tube. Only
    // foreground-owned pixels, no expansion of the transparent path layer.
    if(contact!==null&&x>0&&y>0&&x+1<width&&y+1<height&&
      (!mask[i-1]||!mask[i+1]||!mask[i-width]||!mask[i+width])&&field(x,y,12,seed+103)>.72){
      const ink=contact*256+255
      if(path.data.readUInt32BE(at)!==ink){path.data.writeUInt32BE(ink,at);contactPixels++}
    }
  }
  return {ground,path,image:blit(blit(bitmap(width,height),ground),path),validation:{
    rendererRevision:1,tileSize:32,pixelScale:1,paths:paths.length,
    controlPoints:paths.reduce((n,path)=>n+path.length,0),
    paintedPixels,contactPixels,components,edgeStrengthApplied,edgeAdjustedPixels,topologyFilteredPixels,
    projectedSamples,projectionBudget:pathProjectionBudget,
    topologyPreserved:true,nativeTileMap:false,collisionGenerated:false,colors:materials.colors,
  }}
}
