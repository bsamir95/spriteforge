import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {renderElevation,elevationRecipe} from '../core/elevation-pilot.js'
import {renderWorld} from '../core/terrain-world.js'
const recipe={version:1,heights:['0000000000','0111111000','0122211000','0122211000','0111111000','0000000000','0000000000'],seed:175,rise:18,rock:'granite',relief:'organic',ramps:[[3,3],[4,4]],lateralRamps:[{x:1,y:4,direction:'west'},{x:6,y:4,direction:'east'}]}
const legacy=['7faa3eadc7f69cf24af83b365e97a3e0e43bb6a0dbbf99596d0d0c02ff053c3a','699cde3b3332cfafdaede149e8feb637ae74a4a4d7fad0537bfed011d0efefa9','88b7d16a42533633d0c84262bb44c60edae664151ab340483fd074c3b6bed2da']
const sha=x=>createHash('sha256').update(x).digest('hex')
test('art revision four leaves all earlier ramp and cliff raster bytes intact',()=>{
 for(const artRevision of [1,2,3]){
  const p=renderWorld({version:1,elevation:{...recipe,artRevision}})
  assert.equal(sha(p.image.data),legacy[artRevision-1])
 }
})
test('new earth and relief art retains multi-level links, anchor position, alpha and material eligibility',()=>{
 for(const rock of ['granite','sandstone'])for(const rise of [12,18,24]){
  const prior={...recipe,rock,rise,artRevision:3},next={...prior,artRevision:4}
  const a=renderElevation(prior), b=renderElevation(next)
  assert.deepEqual(a.metadata,b.metadata)
  let count=0
  for(let i=0;i<a.image.data.length;i+=4){
    assert.equal(a.image.data[i+3],b.image.data[i+3])
    if(a.image.data.readUInt32LE(i)!==b.image.data.readUInt32LE(i))count++
  }
  assert.ok(count>1000)
  const old=renderWorld({version:1,elevation:prior}),current=renderWorld({version:1,elevation:next})
  assert.deepEqual(old.routing.data,current.routing.data);assert.deepEqual(old.metadata,current.metadata)
  assert.deepEqual(old.materialEligible,current.materialEligible)
  assert.deepEqual(renderElevation(next).image.data,b.image.data)
 }
 assert.throws(()=>elevationRecipe({...recipe,lateralRamps:[],relief:undefined,artRevision:4}),/organic/)
})
