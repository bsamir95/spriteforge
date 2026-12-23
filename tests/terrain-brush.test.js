import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { terrainStamp, terrainFill } from '../public/draw-geometry.js'

test('diamond geometry clips and connected fill separates diagonals and collects before mutation',()=>{
 const grid=['01000','10010','00010','11100']
 const points=[]
 terrainStamp(grid,0,0,2,(x,y)=>points.push([x,y]))
 assert.deepEqual(points,[[0,0],[1,0],[2,0],[0,1],[1,1],[0,2]])
 const fill=[]
 terrainFill(grid,1,0,0,(x,y)=>fill.push([x,y]))
 assert.deepEqual(fill,[[1,0]])
})
test('saved map brush radius and connected fill match full render, with legacy default unchanged',()=>{
 const e=new Engine(':memory:')
 function call(tool,args){const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
 const grid=['0000000','0000000','0000000','0000000','0000000','0000000','0000000']
 const saved=call('tileset.save',{system:'blob47',grid})
 const ref={assetId:saved.assetId}
 const paint=(args)=>call('tilemap.paint',{...ref,...args})
 const snapshot=()=>call('tileset.preview',ref)
 const expected=(rows)=>call('tileset.preview',{...ref,grid:rows})
 const compare=rows=>{const a=snapshot(),b=expected(rows);assert.deepEqual(a.map.grid,rows);assert.equal(a.data,b.data);assert.deepEqual(a.map.cells,b.map.cells)}
 paint({points:[[0,0],[2,0]],continuous:true,terrain:1,radius:1})
 compare(['1111000','1110000',...grid.slice(2)])
 paint({points:[[0,0]],terrain:0,mode:'fill'})
 compare(grid)
 paint({points:[[3,3]],terrain:1,radius:2})
 compare(['0000000','0001000','0011100','0111110','0011100','0001000','0000000'])
 paint({points:[[3,3]],terrain:0})
 compare(['0000000','0001000','0011100','0110110','0011100','0001000','0000000'])
 const old=snapshot()
 const bad=e.call('tilemap.paint',{...ref,points:[[0,0],[1,1]],terrain:1,mode:'fill'})
 assert.equal(bad.ok,false);assert.deepEqual(snapshot(),old)
 const outside=e.call('tilemap.paint',{...ref,points:[[0,0],[7,7]],terrain:1,radius:2})
 assert.equal(outside.ok,false);assert.deepEqual(snapshot(),old)
})
