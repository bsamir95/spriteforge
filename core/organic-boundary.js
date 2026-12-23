import {z} from 'zod'
import {check} from './raster.js'
import {roundedDistance} from './terrain.js'

const size=32,last=size-1,count=size*size
const color=z.string().regex(/^#[\da-fA-F]{6}$/)
const contactAccent=z.strictObject({color,facing:z.enum(['light','shadow','both'])})
const contactProfile=z.strictObject({
  light:z.enum(['nw','ne','sw','se']),
  density:z.enum(['sparse','balanced']),
  foreground:contactAccent.optional(),
  background:contactAccent.optional(),
}).refine(p=>p.foreground||p.background,'Choose at least one material contact accent')
export const organicBoundarySchema=z.strictObject({
  mode:z.literal('organic'),
  strength:z.int().min(1).max(3),
  seed:z.int().min(0).max(2147483647).default(0),
  foregroundGuideColors:z.array(color).max(8).optional(),
  backgroundGuideColors:z.array(color).max(8).optional(),
  contact:z.strictObject({side:z.enum(['foreground','background']),color}).optional(),
  contactProfile:contactProfile.optional(),
}).refine(o=>!(o.contact&&o.contactProfile),'Choose a single contact color or a material contact profile, not both')

// Persist compact normalized provenance with the baked source atlas. On
// importing that atlas we do not claim to recover original texture layers.
export function normalizeOrganicBoundary(input){
  const o=organicBoundarySchema.parse(input)
  const result={mode:o.mode,strength:o.strength,seed:o.seed}
  for(const role of ['foreground','background']){
    const key=role+'GuideColors',colors=o[key]?.map(c=>c.toLowerCase()).sort()??[]
    check(new Set(colors).size===colors.length,'Duplicate '+role+' guide color')
    if(colors.length)result[key]=colors
  }
  if(o.contact)result.contact={side:o.contact.side,color:o.contact.color.toLowerCase()}
  if(o.contactProfile){
    const p=o.contactProfile
    result.contactProfile={light:p.light,density:p.density}
    for(const side of ['foreground','background'])if(p[side])
      result.contactProfile[side]={color:p[side].color.toLowerCase(),facing:p[side].facing}
  }
  return result
}
const rgbNumber=c=>parseInt(c.slice(1),16)
function materialColors(tiles){
  const colors=new Set()
  for(const tile of tiles)for(let i=0;i<tile.data.length;i+=4)colors.add(tile.data.readUIntBE(i,3))
  return colors
}
export function validateOrganicPalette(boundary,foreground,background){
  for(const [role,tiles] of [['foreground',foreground],['background',background]]){
    const colors=materialColors(tiles)
    for(const ink of boundary[role+'GuideColors']??[]){
      check(colors.has(rgbNumber(ink)),role+' guide color '+ink+' is not in the authored material')
    }
    if(boundary.contact?.side===role)check(colors.has(rgbNumber(boundary.contact.color)),role+' contact color is not in the authored material')
    const accent=boundary.contactProfile?.[role]
    if(accent)check(colors.has(rgbNumber(accent.color)),role+' contact profile color is not in the authored material')
  }
}
const smoothstep=t=>t*t*(3-2*t)
const taper=(x,y)=>smoothstep(Math.min(1,Math.min(x,y,last-x,last-y)/5))
function phase(seed,key){
  let n=seed^Math.imul(key+1,0x9e3779b1)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296*2*Math.PI
}
function field(x,y,seed,variant){
  const p=phase(seed,variant*3),q=phase(seed,variant*3+1)
  // One broadly bending field per 32px tile, with a smaller divergent
  // component. Low spatial frequencies avoid serrating straight edges.
  return .76*Math.sin(x*.17+y*.13+p)+.24*Math.sin(x*.09-y*.28+q)
}
function contactField(x,y,seed,variant){
  const p=phase(seed,variant*3),q=phase(seed,variant*3+1)
  return .7*Math.sin(x*.47+y*.36+p)+.3*Math.sin(x*.25-y*.61+q)
}
// Recalculate the corner arcs with a broader radius while retaining the
// legacy straight inset. Only the *interior* delta is applied, leaving the
// canonical join pixels unchanged.
function broadCornerDistance(mask,edge,strength){
  const inset=size*.22,radius=size*.21+strength*1.8,inner=inset+strength*.65
  let distance=size
  for(let k=0;k<4;k++){
    const next=(k+1)%4,a=edge[k],b=edge[next]
    const side=mask&(1<<k),other=mask&(1<<next)
    if(!side)distance=Math.min(distance,a-inset)
    if(!side&&!other){
      const center=inset+radius
      distance=Math.min(distance,radius-Math.hypot(Math.max(0,center-a),Math.max(0,center-b)))
    }
    if(side&&other&&!(mask&(16<<k)))distance=Math.min(distance,Math.hypot(a,b)-inner)
  }
  return distance
}
function guideDensity(tile,ink,x,y){
  if(!ink.size)return 0
  let hit=0,total=0
  // Weight nearby pixels more strongly than remote ones. A single
  // isolated speck never dictates the contour of a whole material.
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const u=Math.max(0,Math.min(last,x+dx)),v=Math.max(0,Math.min(last,y+dy))
    const weight=3-Math.max(Math.abs(dx),Math.abs(dy))
    total+=weight
    if(ink.has(tile.data.readUIntBE((v*size+u)*4,3)))hit+=weight
  }
  return hit/total
}
function labels(bits,value){
  const result=new Int16Array(count).fill(-1),queue=new Int16Array(count)
  let components=0
  for(let start=0;start<count;start++){
    if(bits[start]!==value||result[start]!==-1)continue
    let head=0,tail=1
    queue[0]=start;result[start]=components
    while(head<tail){
      const i=queue[head++],x=i%size,y=Math.floor(i/size)
      for(const next of [x>0?i-1:-1,x<last?i+1:-1,y>0?i-size:-1,y<last?i+size:-1]){
        if(next<0||bits[next]!==value||result[next]!==-1)continue
        result[next]=components;queue[tail++]=next
      }
    }
    components++
  }
  return {result,components}
}
// Both materials preserve 4-connected component identities, not merely the
// aggregate count (which could conceal a split and merge in the same tile).
function topologyMatches(canonical,candidate){
  for(const value of [0,1]){
    const before=labels(canonical,value),after=labels(candidate,value)
    if(before.components!==after.components)return false
    const left=new Int16Array(before.components).fill(-1),right=new Int16Array(after.components).fill(-1)
    for(let i=0;i<count;i++){
      const a=before.result[i],b=after.result[i]
      if(a<0||b<0)continue
      if(left[a]!==-1&&left[a]!==b||right[b]!==-1&&right[b]!==a)return false
      left[a]=b;right[b]=a
    }
    if(left.includes(-1)||right.includes(-1))return false
  }
  return true
}
function perimeter(bits){
  let result=0
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x
    if(x<last&&bits[i]!==bits[i+1])result++
    if(y<last&&bits[i]!==bits[i+size])result++
  }
  return result
}
export function organicBoundaryMask(mask,foreground,background,boundary,variant=0){
  const distance=new Float64Array(count),delta=new Float64Array(count),canonical=new Uint8Array(count)
  const fgInk=new Set((boundary.foregroundGuideColors??[]).map(rgbNumber)),bgInk=new Set((boundary.backgroundGuideColors??[]).map(rgbNumber))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,edge=[y,last-x,last-y,x],d=roundedDistance(mask,edge,size,'blob47')
    distance[i]=d;canonical[i]=d>=0?1:0
    if(Math.abs(d)>boundary.strength||x===0||y===0||x===last||y===last)continue
    const guide=guideDensity(foreground,fgInk,x,y)-guideDensity(background,bgInk,x,y)
    const wave=field(x,y,boundary.seed,variant)
    const corner=broadCornerDistance(mask,edge,boundary.strength)-d
    const motion=corner+boundary.strength*(.56*wave+.52*guide)
    delta[i]=taper(x,y)*Math.max(-boundary.strength,Math.min(boundary.strength,motion))
  }
  let bits=canonical
  // Topology is invariant. If a stronger perturbation would split an island
  // or close a passage, try a weaker bounded field, then retain canonical.
  const basePerimeter=perimeter(canonical),limit=basePerimeter+Math.ceil(basePerimeter*[0,.12,.18,.22][boundary.strength])
  for(const scale of [1,.75,.5,.25]){
    const candidate=new Uint8Array(count)
    for(let i=0;i<count;i++)candidate[i]=distance[i]+delta[i]*scale>=0?1:0
    if(perimeter(candidate)<=limit&&topologyMatches(canonical,candidate)){bits=candidate;break}
  }
  const accents=new Uint8Array(count)
  if(boundary.contact&&mask!==255){
    const side=boundary.contact.side==='foreground'?1:0
    for(let y=2;y<last-1;y++)for(let x=2;x<last-1;x++){
      const i=y*size+x
      if(bits[i]!==side||[i-1,i+1,i-size,i+size].every(j=>bits[j]===side))continue
      // One native pixel only, with clustered gaps: no full dark outline
      // and never a color fabricated from a procedural tint.
      const ink=side===1?fgInk:bgInk,material=side===1?foreground:background
      if(ink.size&&ink.has(material.data.readUIntBE(i*4,3)))continue
      if(contactField(x+7,y-3,boundary.seed,variant+23)>.28)accents[i]=1
    }
  }
  if(boundary.contactProfile&&mask!==255){
    const profile=boundary.contactProfile
    const lx=profile.light[1]==='w'?-1:1,ly=profile.light[0]==='n'?-1:1
    const threshold=profile.density==='sparse'?.5:.22
    // Contiguous, sparse contact accents: use the actual signed material
    // direction, and a low-frequency clustered field shared by both sides.
    // Never affect mask geometry or the exact canonical seam pixels.
    for(let y=2;y<last-1;y++)for(let x=2;x<last-1;x++){
      const i=y*size+x,side=bits[i]
      const accent=side?profile.foreground:profile.background
      if(!accent||[i-1,i+1,i-size,i+size].every(j=>bits[j]===side))continue
      let nx=0,ny=0
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(bits[i+dy*size+dx]!==side){nx+=dx;ny+=dy}
      }
      const dot=nx*lx+ny*ly
      if((accent.facing==='light'&&dot<=0)||(accent.facing==='shadow'&&dot>=0))continue
      const ink=side?fgInk:bgInk,material=side?foreground:background
      const source=material.data.readUIntBE(i*4,3)
      if(ink.has(source)||source===rgbNumber(accent.color))continue
      const p=phase(boundary.seed,variant*3+107),q=phase(boundary.seed,variant*3+108)
      const cluster=.78*Math.sin(x*.34+y*.29+p)+.22*Math.sin(x*.19-y*.41+q)
      if(cluster>threshold)accents[i]=side?2:3
    }
  }
  return {bits,accents}
}
