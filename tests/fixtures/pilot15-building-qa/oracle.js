import assert from 'node:assert/strict'

// Independent occupancy enumeration. This code deliberately imports no
// constructor geometry/renderer, and compares unordered keyed sets.
const key=(x,y)=>`${x},${y}`
const edges=[['n',0,-1],['e',1,0],['s',0,1],['w',-1,0]]
export function expectedPlan(plan){
 const occupied=new Map(),roomById=new Map(plan.rooms.map(r=>[r.id,r]))
 for(const room of plan.rooms){
  for(let dy=0;dy<room.height;dy++)for(let dx=0;dx<room.width;dx++){
   const x=room.x+dx,y=room.y+dy,k=key(x,y)
   assert.ok(!occupied.has(k),`fixture itself overlaps at ${k}`)
   occupied.set(k,{x,y,roomId:room.id,kind:room.kind??'room',wallHeight:room.wallHeight??24,roof:room.roof})
  }
 }
 const exterior=new Set(),joins=new Set(),enclosed=new Set()
 for(const c of occupied.values()){
  if(c.kind==='room')enclosed.add(key(c.x,c.y))
  for(const [side,dx,dy] of edges){
   const n=occupied.get(key(c.x+dx,c.y+dy))
   if(!n)exterior.add(`${key(c.x,c.y)},${side}`)
   else if(n.roomId!==c.roomId&&(side==='e'||side==='s'))joins.add(`${key(c.x,c.y)},${side}:${key(n.x,n.y)}`)
  }
 }
 return {occupied,exterior,joins,enclosed,roomById}
}
export function exactRects(rects){
 const result=new Set()
 for(const r of rects){
  assert.ok(Number.isInteger(r.x)&&Number.isInteger(r.y)&&Number.isInteger(r.width)&&Number.isInteger(r.height)&&r.width>0&&r.height>0,'rectangle not native positive integral')
  for(let dy=0;dy<r.height;dy++)for(let dx=0;dx<r.width;dx++){
   const k=key(r.x+dx,r.y+dy);assert.ok(!result.has(k),`rectangle overlap ${k}`);result.add(k)
  }
 }
 return result
}
export function assertLogicalPlan(actual,expectedInput){
 const e=expectedPlan(expectedInput)
 assert.equal(actual.width,expectedInput.width);assert.equal(actual.height,expectedInput.height)
 assert.equal(actual.rooms.length,expectedInput.rooms.length)
 assert.equal(actual.cells.length,e.occupied.size)
 for(const a of actual.cells){const c=e.occupied.get(key(a.x,a.y));assert.ok(c,'unexpected cell');for(const f of ['x','y','roomId','kind','wallHeight','roof'])assert.equal(a[f],c[f],`cell ${key(a.x,a.y)} ${f}`)}
 assert.deepEqual(new Set(actual.cells.map(c=>key(c.x,c.y))),new Set(e.occupied.keys()))
 const edgeKeys=actual.edges.map(c=>`${key(c.x,c.y)},${c.side}`)
 assert.equal(edgeKeys.length,e.exterior.size);assert.deepEqual(new Set(edgeKeys),e.exterior,'exterior includes interior edge or omits boundary')
 const joinKeys=actual.joins.map(c=>`${key(c.x,c.y)},${c.side}:${key(c.neighbor.x,c.neighbor.y)}`)
 assert.equal(joinKeys.length,e.joins.size);assert.deepEqual(new Set(joinKeys),e.joins,'shared room joins differ')
 assert.deepEqual(exactRects(actual.footprintRects),new Set(e.occupied.keys()))
 assert.deepEqual(exactRects(actual.collisionRects),e.enclosed)
 return e
}
