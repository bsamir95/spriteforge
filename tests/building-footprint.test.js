import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeBuildingPlan} from '../core/building-footprint.js'
const room=(id,x,y,width,height,roof='gable-x',kind='room',wallHeight=34)=>({id,x,y,width,height,roof,kind,wallHeight})
const key=(x,y)=>x+','+y
// Independent set-based oracle: exact ownership, every cell edge and
// every rectangle coverage, neither renderer nor helper geometry reused.
function verify(input,result){
 const cells=new Map()
 for(const r of input.rooms)for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
  assert.ok(!cells.has(key(x,y)))
  cells.set(key(x,y),{x,y,roomId:r.id,roof:r.roof,kind:r.kind??'room',wallHeight:r.wallHeight??34})
 }
 assert.deepEqual(result.cells,[...cells.values()].sort((a,b)=>a.y-b.y||a.x-b.x))
 const dirs=[['n',0,-1],['e',1,0],['s',0,1],['w',-1,0]]
 const edges=new Set(),joins=new Set()
 for(const [k,c] of cells)for(const [side,dx,dy] of dirs){
  const other=cells.get(key(c.x+dx,c.y+dy))
  if(!other)edges.add(k+':'+side)
  else if((side==='e'||side==='s')&&other.roomId!==c.roomId)joins.add(k+':'+side+':'+other.roomId)
 }
 assert.equal(result.edges.length,edges.size)
 assert.deepEqual(new Set(result.edges.map(e=>key(e.x,e.y)+':'+e.side)),edges)
 for(const e of result.edges){const c=cells.get(key(e.x,e.y));const {side,...rest}=e;assert.deepEqual(rest,c)}
 assert.equal(result.joins.length,joins.size)
 assert.deepEqual(new Set(result.joins.map(j=>key(j.x,j.y)+':'+j.side+':'+j.neighbor.roomId)),joins)
 for(const j of result.joins){const {side,neighbor,...c}=j;assert.deepEqual(c,cells.get(key(c.x,c.y)));assert.deepEqual(neighbor,cells.get(key(c.x+(side==='e'?1:0),c.y+(side==='s'?1:0))))}
 const cover=(rects,wanted)=>{
  const actual=new Set()
  for(const r of rects){
   assert.ok(r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.x+r.width<=input.width&&r.y+r.height<=input.height)
   for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
    const k=key(x,y);assert.ok(!actual.has(k),'rectangle overlap');actual.add(k)
   }
  }
  assert.deepEqual(actual,new Set(wanted))
 }
 cover(result.footprintRects,cells.keys())
 cover(result.collisionRects,[...cells.values()].filter(c=>c.kind==='room').map(c=>key(c.x,c.y)))
 assert.deepEqual(normalizeBuildingPlan({...input,rooms:[...input.rooms].reverse()}),result)
}
test('exact square, L, T and asymmetric unions with independent cell/edge/joins/collision checks',()=>{
 const examples=[
  {width:5,height:3,rooms:[room('main',0,0,5,3,'hip')]},
  {width:5,height:4,rooms:[room('main',0,0,5,2),room('wing',0,2,2,2,'gable-y')]},
  {width:5,height:4,rooms:[room('main',0,0,5,2),room('stem',2,2,1,2,'gable-y')]},
  {width:8,height:6,rooms:[
   room('main',2,1,4,2,'hip','room',36),
   room('annex',1,3,3,2,'shed','room',20),
   room('porch',4,3,2,1,'shed','porch',12),
   room('terrace',6,2,2,2,'flat','terrace',12)]}
 ]
 for(const p of examples)verify(p,normalizeBuildingPlan(p))
 const main=normalizeBuildingPlan(examples[0]);assert.equal(main.edges.length,16);assert.equal(main.joins.length,0)
 const l=normalizeBuildingPlan(examples[1]);assert.deepEqual(l.collisionRects,[{x:0,y:0,width:5,height:2},{x:0,y:2,width:2,height:2}])
 const t=normalizeBuildingPlan(examples[2]);assert.deepEqual(t.collisionRects,[{x:0,y:0,width:5,height:2},{x:2,y:2,width:1,height:2}])
})
test('schema defaults, exact margins and open porch/terrace footprints without solid collision',()=>{
 const plan={width:8,height:8,rooms:[{id:'small',x:3,y:3,width:1,height:1,roof:'flat'},room('porch',4,3,2,1,'shed','porch'),room('deck',4,4,2,2,'flat','terrace')]}
 const result=normalizeBuildingPlan(plan);verify(plan,result)
 assert.deepEqual(result.rooms[0],room('small',3,3,1,1,'flat'))
 assert.deepEqual(result.bounds,{x:3,y:3,width:3,height:3})
 assert.deepEqual(result.collisionRects,[{x:3,y:3,width:1,height:1}])
 assert.deepEqual(normalizeBuildingPlan({width:1,height:1,rooms:[room('porch',0,0,1,1,'flat','porch')]}).collisionRects,[])
})
test('reject malformed dimensions, duplicated IDs, overlap, diagonal/disconnected cells and holes',()=>{
 const base={width:4,height:4,rooms:[room('a',0,0,2,2)]}
 assert.throws(()=>normalizeBuildingPlan({...base,width:9}))
 assert.throws(()=>normalizeBuildingPlan({...base,height:0}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],roof:'dome'}]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],kind:'hall'}]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],wallHeight:49}]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],x:0.5}]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],width:0}]}))
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[{...base.rooms[0],x:3}]}),/outside/)
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[base.rooms[0],room('a',2,0,2,2)]}),/Duplicate/)
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[base.rooms[0],room('b',1,1,2,2)]}),/overlap/)
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[base.rooms[0],room('b',2,2,2,2)]}),/four-connected/)
 assert.throws(()=>normalizeBuildingPlan({...base,rooms:[room('a',0,0,1,1),room('b',3,0,1,1)]}),/four-connected/)
 const ring={width:3,height:3,rooms:[room('n',0,0,3,1),room('s',0,2,3,1),room('w',0,1,1,1),room('e',2,1,1,1)]}
 assert.throws(()=>normalizeBuildingPlan(ring),/enclosed hole/)
 verify({...ring,rooms:ring.rooms.filter(r=>r.id!=='e')},normalizeBuildingPlan({...ring,rooms:ring.rooms.filter(r=>r.id!=='e')}))
})
test('all nonempty 3×3 unions classified by independent flood oracle and every accepted geometry verified',()=>{
 const adjacent=(a,b)=>Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3))===1
 function reach(allowed,roots){const out=new Set(roots);let changed=true;while(changed){changed=false;for(const x of allowed)if(!out.has(x)&&[...out].some(y=>adjacent(x,y))){out.add(x);changed=true}}return out}
 let accepted=0,rejected=0
 for(let mask=1;mask<512;mask++){
  const on=[],off=[]
  for(let i=0;i<9;i++)(mask&(1<<i)?on:off).push(i)
  const p={width:3,height:3,rooms:on.map(i=>room('r'+i,i%3,Math.floor(i/3),1,1,'flat'))}
  const connected=reach(on,[on[0]]).size===on.length
  const external=reach(off,off.filter(i=>i!==4)).size===off.length
  if(connected&&external){verify(p,normalizeBuildingPlan(p));accepted++}
  else{assert.throws(()=>normalizeBuildingPlan(p));rejected++}
 }
 assert.equal(accepted+rejected,511);assert.ok(accepted>100&&rejected>100)
})
