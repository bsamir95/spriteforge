// Pure logical footprint geometry. No raster, projection, style or engine
// dependency: renderers convert these integer cell coordinates at native scale.
import { z } from 'zod'
import { BUILDING_ROOF_FORMS, BUILDING_ROOF_COVERS } from './building-architecture.js'
const sideMax=8
const integer=(lo,hi)=>z.int().min(lo).max(hi)
const roomId=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).refine(v=>v!=='__proto__','Reserved room ID')
export const buildingRoomSchema=z.strictObject({
  id:roomId,x:integer(0,sideMax-1),y:integer(0,sideMax-1),
  width:integer(1,sideMax),height:integer(1,sideMax),
  roof:z.enum(BUILDING_ROOF_FORMS),
  roofCover:z.enum(BUILDING_ROOF_COVERS).optional(),
  facade:z.enum(['timber','plaster','stone']).optional(),
  kind:z.enum(['room','porch','terrace']).default('room'),
  wallHeight:integer(12,48).default(34)
})
export const buildingPlanSchema=z.strictObject({
  width:integer(1,sideMax),height:integer(1,sideMax),
  rooms:z.array(buildingRoomSchema).min(1).max(sideMax*sideMax)
})
const directions=[
  {side:'n',dx:0,dy:-1},{side:'e',dx:1,dy:0},
  {side:'s',dx:0,dy:1},{side:'w',dx:-1,dy:0}
]
function requirePlan(ok,message){
  if(!ok)throw Object.assign(new Error(message),{code:'INVALID_ARGUMENT'})
}
const idCompare=(a,b)=>a<b?-1:a>b?1:0
const rectOrder=(a,b)=>a.y-b.y||a.x-b.x||a.width-b.width||a.height-b.height
function flood(width,height,permitted,starts){
  const seen=new Set(),queue=[]
  function add(x,y){
    if(x<0||y<0||x>=width||y>=height)return
    const i=y*width+x
    if(seen.has(i)||!permitted(i))return
    seen.add(i);queue.push([x,y])
  }
  for(const [x,y] of starts)add(x,y)
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i]
    for(const {dx,dy} of directions)add(x+dx,y+dy)
  }
  return seen
}
// Merge successive equal horizontal runs. Deterministic and disjoint,
// exactly covers the mask; never replaces an L shape with a bounding box.
// This is not a promise of minimum rectangle cardinality.
function disjointRectangles(width,height,occupied){
  let active=new Map()
  const finished=[]
  for(let y=0;y<height;y++){
    const next=new Map()
    for(let x=0;x<width;){
      if(!occupied(x,y)){x++;continue}
      const start=x
      while(x<width&&occupied(x,y))x++
      const runWidth=x-start,key=start+':'+runWidth
      const previous=active.get(key)
      if(previous){previous.height++;next.set(key,previous)}
      else next.set(key,{x:start,y,width:runWidth,height:1})
    }
    for(const [key,r] of active)if(!next.has(key))finished.push(r)
    active=next
  }
  finished.push(...active.values())
  return finished.sort(rectOrder)
}
/**
 * Validate an authored set of non-overlapping room rectangles and normalize
 * the union. North is -y, east +x. All positions and rectangle dimensions
 * are logical cells, not projected native pixels. Porches and terraces are
 * part of the visual footprint but not solid room collision.
 *
 * A declared room owns its roof; no ambiguous overlap, corner-only
 * connection, enclosed hole or guessed roof geometry is allowed.
 */
export function normalizeBuildingPlan(input){
  const {width,height,rooms:proposed}=buildingPlanSchema.parse(input)
  const rooms=proposed.slice().sort((a,b)=>a.y-b.y||a.x-b.x||idCompare(a.id,b.id))
  const occupied=Array(width*height).fill(null),names=new Set()
  for(const room of rooms){
    requirePlan(!names.has(room.id),'Duplicate building room ID')
    names.add(room.id)
    requirePlan(room.kind!=='terrace'||!room.roofCover,'Terrace has no roof covering')
    requirePlan(room.kind==='room'||!room.facade,'Facade material requires an enclosed room')
    requirePlan(room.x+room.width<=width&&room.y+room.height<=height,'Building room extends outside the footprint canvas')
    for(let y=room.y;y<room.y+room.height;y++)for(let x=room.x;x<room.x+room.width;x++){
      const i=y*width+x
      requirePlan(occupied[i]===null,'Building rooms overlap; use adjoining rectangles with unambiguous roof ownership')
      occupied[i]={x,y,roomId:room.id,kind:room.kind,wallHeight:room.wallHeight,roof:room.roof,
        ...(room.roofCover?{roofCover:room.roofCover}:{}),...(room.facade?{facade:room.facade}:{})}
    }
  }
  const cells=occupied.filter(Boolean)
  const connected=flood(width,height,i=>Boolean(occupied[i]),[[cells[0].x,cells[0].y]])
  requirePlan(connected.size===cells.length,'Building footprint must be one four-connected union; corner-only contact is not enough')
  const border=[]
  for(let x=0;x<width;x++)border.push([x,0],[x,height-1])
  for(let y=0;y<height;y++)border.push([0,y],[width-1,y])
  const exterior=flood(width,height,i=>occupied[i]===null,border)
  requirePlan(exterior.size===width*height-cells.length,'Building footprint contains an enclosed hole; courtyards are not supported by this pilot')
  const lookup=(x,y)=>x>=0&&y>=0&&x<width&&y<height?occupied[y*width+x]:null
  const edges=[],joins=[]
  for(const cell of cells){
    for(const {side,dx,dy} of directions){
      const neighbor=lookup(cell.x+dx,cell.y+dy)
      if(!neighbor)edges.push({...cell,side})
      else if((side==='e'||side==='s')&&cell.roomId!==neighbor.roomId)
        joins.push({...cell,side,neighbor:{...neighbor}})
    }
  }
  const footprintRects=disjointRectangles(width,height,(x,y)=>Boolean(lookup(x,y)))
  const collisionRects=disjointRectangles(width,height,(x,y)=>lookup(x,y)?.kind==='room')
  const x0=Math.min(...cells.map(c=>c.x)),y0=Math.min(...cells.map(c=>c.y))
  const x1=Math.max(...cells.map(c=>c.x)),y1=Math.max(...cells.map(c=>c.y))
  return {width,height,rooms,cells,edges,joins,footprintRects,collisionRects,
    bounds:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1}}
}
