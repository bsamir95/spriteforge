import test from 'node:test'
import assert from 'node:assert/strict'
import {renderWorld} from '../core/terrain-world.js'
import {get} from '../core/raster.js'

test('natural dirt routes meet authored flagstone and tilled materials without painting a cap on them',()=>{
 const base={version:1,elevation:{version:1,heights:Array(5).fill('00000'),seed:42,rise:18,ramps:[],rock:'granite',relief:'organic',artRevision:3},materials:['ggggg','ggfgg','ggtgg','ggggg','ggggg'],materialArt:'landscape'}
 const paths=[[{x:12,y:48,width:12},{x:80,y:48,width:12}],[{x:12,y:80,width:12},{x:80,y:80,width:12}]]
 const plain=renderWorld(base),legacy=renderWorld({...base,paths}),natural=renderWorld({...base,paths,pathArt:'natural'})
 const pad=plain.metadata.originY
 for(const y of [48,80]){
  // Paths must still reach grass near the authored material.
  assert.notDeepEqual(get(natural.image,32,pad+y),get(plain.image,32,pad+y))
  // Painted centers are kept instead of rounded dirt stubs.
  assert.notDeepEqual(get(legacy.image,80,pad+y),get(plain.image,80,pad+y))
  assert.deepEqual(get(natural.image,80,pad+y),get(plain.image,80,pad+y))
 }
 assert.deepEqual(natural.routing.data,legacy.routing.data)
 assert.deepEqual(natural.metadata.links,legacy.metadata.links)
 assert.deepEqual(natural.materialEligible,legacy.materialEligible)
})
