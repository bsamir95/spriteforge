import assert from 'node:assert/strict'
import {studio} from '../../../sdk.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {decode} from '../../../core/raster.js'
const dir=new URL('./',import.meta.url),read=name=>readFileSync(new URL(name,dir)),put=(name,data)=>writeFileSync(new URL(name,dir),data)
const proof=JSON.parse(read('proof.json')),app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:read('worker-motion.spriteforge').toString('base64')})).result.id
 for(const [direction,tag] of [['right','walk'],['down','water']])for(const scale of [1,4]){
  const r=(await app.call('export.asset',{projectId,assetId:proof.group[direction],tag,format:'gif',scale})).result
  put(direction+'-'+tag+'-'+scale+'x.gif',Buffer.from(r.data,'base64'))
 }
 const im=decode(read('motion-native-1x.png'))
 const allowed=new Set(Object.values(proof.palette).map(x=>x.slice(1))),seen=new Set()
 for(let i=0;i<im.data.length;i+=4){
  assert.ok([0,255].includes(im.data[i+3]))
  if(im.data[i+3])seen.add(im.data.subarray(i,i+3).toString('hex'))
 }
 assert.ok([...seen].every(x=>allowed.has(x)))
 const edges=[],maxIK={},contactDrift={}
 for(const [d,r] of Object.entries(proof.reports)){
  edges.push(...r.frames.filter(f=>f.bounds.x===0||f.bounds.y===0||f.bounds.x+f.bounds.w===32||f.bounds.y+f.bounds.h===32).map(f=>({direction:d,tag:f.tag,frame:f.frame})))
  maxIK[d]=Math.max(...r.frames.map(x=>x.maxIK))
  contactDrift[d]=proof.contactsByView[d].after.map(x=>x.drift)
 }
 assert.deepEqual(edges,[])
 assert.ok(Object.values(maxIK).every(x=>x<=.01))
 assert.ok(Object.values(contactDrift).flat().every(x=>x<=.01))
 put('review.json',JSON.stringify({walkSpeed:proof.speed.walk,runSpeed:proof.speed.run,paletteColors:seen.size,alpha:'binary',edges,maxIK,contactDrift,limitation:'Edge-contact-free render does not prove no off-canvas disconnected art. Contact checks at frame starts only. Water animation is a pose-and-can demonstration without liquid FX; axial leg posing compresses silhouette at several fast poses, so visual acceptance is not professional-grade.'},null,2))
}finally{app.close()}
