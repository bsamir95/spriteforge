import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {renderElevation,organicElevationField,organicGrade,elevationRecipe} from '../core/elevation-pilot.js'
import {renderWorld} from '../core/terrain-world.js'
const relief={version:1,heights:['0000000000','0111110000','0122210110','0122210110','0111110110','0000000000','0000000000'],seed:173,rise:18,rock:'granite',relief:'organic',ramps:[]}
const legacy={
 granite:['7a523c4cce89e11e17bd914b87d803f1275586c4fc11db088bb4905978074254','fd9a4d644b2c206740d3095745b0a967f20772e5f7821a797f5cc0db3285ff4b'],
 sandstone:['c6a89484e2bf48f938ff6865af9a6c975ea6a4d62094cfc3afb2159b750d5a44','36700eacced4e8086526dab35d3dbb6b09d7778b27719d9951f8a9e00470845d']
}
const sha=p=>createHash('sha256').update(p).digest('hex')
test('legacy organic rock appearances remain byte exact for both materials',()=>{
 for(const rock of Object.keys(legacy))for(const artRevision of [1,2]){
  const before=renderWorld({version:1,elevation:{...relief,rock,artRevision}})
  assert.equal(sha(before.image.data),legacy[rock][artRevision-1])
 }
})
test('revision three changes only visible rock-face pixels, preserves terrace routing and eligibility',()=>{
 for(const rock of Object.keys(legacy)){
  const old={...relief,rock,artRevision:2},next={...old,artRevision:3}
  const a=renderElevation(old), b=renderElevation(next), field=organicElevationField(next)
  const {width:w,height:h}=field, pad=b.metadata.originY, grade=organicGrade(elevationRecipe(next),field)
  const face=new Uint8Array(w*(h+pad))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const g=grade(x,y),sy=pad+y-g,drop=Math.max(0,g-grade(x,y+1))
   face[sy*w+x]=0
   for(let d=0;d<drop;d++)face[(sy+1+d)*w+x]=1
  }
  let changed=0
  for(let i=0;i<face.length;i++){
   assert.equal(a.image.data[4*i+3],b.image.data[4*i+3])
   if(a.image.data.readUInt32LE(4*i)!==b.image.data.readUInt32LE(4*i)){assert.equal(face[i],1);changed++}
  }
  assert.ok(changed>1000);assert.deepEqual(a.metadata,b.metadata)
  const aw=renderWorld({version:1,elevation:old}),bw=renderWorld({version:1,elevation:next})
  assert.deepEqual(aw.routing.data,bw.routing.data);assert.deepEqual(aw.metadata,bw.metadata)
  assert.deepEqual(aw.materialEligible,bw.materialEligible)
  assert.deepEqual(b.image.data,renderElevation(next).image.data)
 }
 assert.throws(()=>elevationRecipe({...relief,artRevision:3,relief:undefined}),/organic/)
})
