import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {renderWorld} from '../core/terrain-world.js'
import {waterway} from '../core/waterway-art.js'
import {png} from '../core/raster.js'
import {villageWorld} from './fixtures/village-world.js'

const dir=resolve(process.argv[2]??'output/terrain-art-quality')
mkdirSync(dir,{recursive:true})
const before={...villageWorld,elevation:{...villageWorld.elevation,artRevision:3}}
delete before.pathArt
const after={...before,pathArt:'natural',elevation:{...before.elevation,artRevision:4}}
const artOnly={...before,elevation:after.elevation}
const pathOnly={...before,pathArt:after.pathArt}
const [a,b,e,p]=[before,after,artOnly,pathOnly].map(renderWorld)
assert.deepEqual(b.routing.data,a.routing.data)
assert.deepEqual(b.metadata.links,a.metadata.links)
assert.deepEqual(b.metadata.anchors,a.metadata.anchors)
assert.deepEqual(b.metadata.crossings,a.metadata.crossings)
assert.deepEqual(b.materialEligible,a.materialEligible)
assert.deepEqual(b.elevatedPathMask.data,a.elevatedPathMask.data)
assert.deepEqual(b.decorationMask.data,a.decorationMask.data)
const {worldWidth:w,worldHeight:h,originY:pad}=a.metadata
const water=waterway({...before.water,width:w,height:h,seed:before.elevation.seed})
let changed=0,wetCompared=0
for(let i=0;i<a.image.data.length;i+=4){
  assert.equal(b.image.data[i+3],a.image.data[i+3],'alpha changed')
  if(a.image.data.readUInt32LE(i)!==b.image.data.readUInt32LE(i)){
    assert.ok(e.image.data.readUInt32LE(i)!==a.image.data.readUInt32LE(i)||p.image.data.readUInt32LE(i)!==a.image.data.readUInt32LE(i),'unrelated pixel changed')
    changed++
  }
}
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,z=((y+pad)*w+x)*4
  if(water.mask.data[i]||water.deckMask?.data[i]){
    assert.equal(b.image.data.readUInt32LE(z),a.image.data.readUInt32LE(z),'water or bridge differs')
    wetCompared++
  }
}
assert.ok(changed>1000)
assert.deepEqual(b.image.data,renderWorld(after).image.data)
for(const [name,image] of [['before',a.image],['after',b.image],['ramp-cliff',e.image],['trail',p.image]])writeFileSync(join(dir,name+'.png'),png(image))
writeFileSync(join(dir,'proof.json'),JSON.stringify({changed,wetCompared,links:b.metadata.links.length,crossings:b.metadata.crossings.length,recipe:after},null,2))
console.log('ART_QUALITY_PASS',JSON.stringify({changed,wetCompared,links:b.metadata.links.length,crossings:b.metadata.crossings.length}))
