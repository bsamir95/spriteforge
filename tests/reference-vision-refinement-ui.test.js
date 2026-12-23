import test from 'node:test'
import assert from 'node:assert/strict'
import {nativeEdgePoint,draftGeometry,createVisionDraft} from '../public/reference-vision-refinement.js'

test('native pixel edges are consistent at 1x, 2x, 4x and 8x',()=>{
 for(const zoom of [1,2,4,8]){
  const r={left:23.5,top:41.25,width:32*zoom,height:24*zoom}
  assert.deepEqual(nativeEdgePoint(r.left+9*zoom,r.top+7*zoom,r,32,24),[9,7])
  assert.deepEqual(nativeEdgePoint(r.left+r.width,r.top+r.height,r,32,24),[32,24])
  assert.deepEqual(nativeEdgePoint(r.left-30,r.top+r.height+10,r,32,24),[0,24])
 }
 assert.throws(()=>nativeEdgePoint(0,0,{left:0,top:0,width:0,height:24},32,24),/not visible/)
})
test('rectangles normalize reversed native corners and reject zero area',()=>{
 assert.deepEqual(draftGeometry('subtract','rect',[[7,10],[4,8]],32,24),{op:'subtract',shape:'rect',x:4,y:8,width:3,height:2})
 assert.throws(()=>draftGeometry('add','rect',[[7,10],[7,11]],32,24),/non-zero/)
 assert.throws(()=>draftGeometry('add','rect',[[0,0],[33,24]],32,24),/inside/)
})
test('polygon shape uses exact original vertices and rejects impossible operations',()=>{
 const points=[[0,0],[5,1],[8,5],[2,10]]
 const g=draftGeometry('add','polygon',points,32,24)
 assert.deepEqual(g,{op:'add',shape:'polygon',points})
 points[0][0]=9;assert.equal(g.points[0][0],0)
 assert.throws(()=>draftGeometry('add','polygon',[[0,0],[2,2],[4,4]],32,24),/non-zero/)
 assert.throws(()=>draftGeometry('add','polygon',[[0,0],[2,2],[0,0]],32,24),/distinct/)
 assert.throws(()=>draftGeometry('add','polygon',Array.from({length:33},(_,i)=>[i,0]),32,24))
})
test('per-part draft undo is global and retains original model geometry/region IDs',()=>{
 const original=[{name:'A',regionIds:['region-1'],geometry:[{op:'add',shape:'rect',x:0,y:0,width:2,height:2}]},{name:'B',regionIds:['region-2']}]
 const before=structuredClone(original),draft=createVisionDraft(original)
 draft.append(0,draftGeometry('subtract','rect',[[0,0],[1,1]],8,8))
 draft.append(1,draftGeometry('add','rect',[[0,0],[1,1]],8,8))
 assert.equal(draft.undoCount,2);assert.equal(draft.parts[0].geometry.length,2)
 assert.equal(draft.parts[1].geometry.length,1);assert.deepEqual(original,before)
 draft.undo();assert.equal(draft.parts[1].geometry,undefined);assert.equal(draft.parts[0].geometry.length,2)
 draft.reset();assert.deepEqual(draft.parts,before);assert.equal(draft.undoCount,0)
 const exposed=draft.parts;exposed[0].regionIds.push('wrong');assert.deepEqual(draft.parts,before)
})
test('geometry cap and malformed part do not mutate the draft',()=>{
 const g={op:'add',shape:'rect',x:0,y:0,width:1,height:1},draft=createVisionDraft([{name:'A',geometry:Array(16).fill(g)},null])
 const before=draft.parts
 assert.throws(()=>draft.append(0,g),/16 geometry/)
 assert.throws(()=>draft.append(1,g),/Choose a proposed part/)
 assert.deepEqual(draft.parts,before);assert.equal(draft.undoCount,0)
})
