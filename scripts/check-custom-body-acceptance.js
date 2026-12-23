import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {Engine} from '../core/index.js'
import {bitmap,blit,png,get} from '../core/raster.js'
import {framePlacements} from '../core/layer-placement.js'
import {skeletonPixel,skeletonToLocal,skeletonContacts} from '../core/skeleton.js'

const engine=new Engine(':memory:')
const call=(tool,args)=>{const result=engine.call(tool,args);assert.ok(result.ok,tool+': '+result.error?.message);return result.result}
const read=id=>engine.store.load('woodland').p.assets[id]
const directions=['down','up','right','left'], tags=['idle','walk','run','jump','attack','ko','chop','water','carry-walk','mine','scythe','fish-wait','dig']
const interesting=/boot|glove|can|axe|basket|hoe|seeds|beet|prop|sword|scythe|rod|line|shovel|helmet|pauldrons/i
const sheet=bitmap(tags.length*3*32,directions.length*32)
const crop=[], report=[]
try{
 for(const [row,facing] of directions.entries()){
  const {assetId}=call('generator.create_character',{archetype:'orc',motion:'modular-study',facing,hairstyle:'long',handProp:'parcel'})
  const source=read(assetId)
  const {assetId:variantId}=call('skeleton.retarget_dimensions',{assetId,scaleX:.88,scaleY:.91,name:'Custom orc '+facing})
  const a=read(variantId)
  assert.deepEqual(read(assetId),source)
  assert.deepEqual(a.anchor,source.anchor)
  assert.deepEqual(a.clips,source.clips)
  assert.deepEqual(a.frames.map(({tag,duration,event})=>[tag,duration,event]),source.frames.map(({tag,duration,event})=>[tag,duration,event]))
  let contactCount=0,sampled=0
  for(const [index,frame] of a.frames.entries()){
   for(const {error} of skeletonContacts(a.skeleton,frame)){contactCount++;assert.ok(error<1e-5,facing+' '+frame.tag+' '+index)}
  }
  for(const [column,tag] of tags.entries()){
   const ids=a.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
   assert.ok(ids.length>=2,tag)
   for(const [slot,index] of [ids[0],ids[Math.floor(ids.length/2)],ids.at(-1)].entries()){
    sampled++
    const frame=a.frames[index]
    blit(sheet,engine.store.render(a,index),(column*3+slot)*32,row*32)
    // Use exactly the renderer's inverse pixel sampling, beyond the output
    // canvas, to distinguish edge contact from real cropped equipment/boots.
    for(const {layer,over,bone,x,y,mesh} of framePlacements(a,frame)){
     if(!interesting.test(layer.name)||!layer.visible||layer.opacity*(over.opacity??1)===0)continue
     assert.ok(bone&&!mesh,'Audit covers rigid bone equipment only')
     const src=engine.store.pixels(a,over.pixels||layer.pixels)
     let outside=0
     for(let v=-16;v<48;v++)for(let u=-16;u<48;u++){
      if(u>=0&&u<32&&v>=0&&v<32)continue
      const [px,py]=skeletonToLocal(bone,u,v)
      if(get(src,...skeletonPixel(px-x,py-y,bone.mirrorX))[3])outside++
     }
     if(outside)crop.push({facing,index,tag,layer:layer.name,outside})
    }
   }
  }
  report.push({facing,frames:a.frames.length,clips:a.clips.length,contactCount,sampled})
 }
 const out=resolve('output','custom-body-acceptance')
 mkdirSync(out,{recursive:true})
 writeFileSync(join(out,'native-frames.png'),png(sheet))
 writeFileSync(join(out,'report.json'),JSON.stringify({profile:[.88,.91],tags,directions,report,crop},null,2))
 console.log(JSON.stringify({report,crop},null,2))
 assert.deepEqual(crop,[],'Rigid equipment or foot pixels clipped beyond the 32 px canvas')
}finally{engine.store.db.close()}
