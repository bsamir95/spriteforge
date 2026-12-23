import test from 'node:test'
import assert from 'node:assert/strict'
import { worldCellAt } from '../public/terrain-world-panel.js'
test('logical terrain hit testing is independent of zoom and rejects outside',()=>{
  const rect={left:10,top:20,width:400,height:200}
  assert.deepEqual(worldCellAt({clientX:11,clientY:21},rect,20,10),[0,0])
  assert.deepEqual(worldCellAt({clientX:409,clientY:219},rect,20,10),[19,9])
  assert.equal(worldCellAt({clientX:410,clientY:220},rect,20,10),null)
  assert.deepEqual(worldCellAt({clientX:205,clientY:125},{left:5,top:5,width:800,height:400},20,10),[5,3])
})

import { raisedTrailFromPoints } from '../public/terrain-world-panel.js'
import { elevatedPathsSchema } from '../core/world-elevated-paths.js'
import { renderWorld, worldExample } from '../core/terrain-world.js'
test('raised trail control values obey the core recipe contract and shared validation',()=>{
  const p=raisedTrailFromPoints([[112,80],[176,80]],1,12)
  assert.deepEqual(elevatedPathsSchema.parse([p]),[p])
  assert.equal(p.points[0].x,112)
  assert.ok(renderWorld({...worldExample,elevatedPaths:[p]}).metadata.elevatedPath.paintedPixels>0)
  assert.throws(()=>renderWorld({...worldExample,elevatedPaths:[{...p,level:3}]}))
  assert.throws(()=>raisedTrailFromPoints([[112,80],[176,80]],0,12))
  assert.throws(()=>raisedTrailFromPoints([[112,80],[176,80]],1,65))
  assert.throws(()=>raisedTrailFromPoints([[112,80]],1,12))
})
