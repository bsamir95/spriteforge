// Actual isolated Head/Hair native pixel translation proof across all 32
// Walk frames. No face regeneration or per-pose head cels.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,bounds} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=read('compact-walk.spriteforge'),proof=JSON.parse(read('walk-art-proof.json'));assert.equal(sha(bytes),proof.projectHash)
const neutral=JSON.parse(read('proof.json')),e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,p=e.store.load(id).p
try{
 const records=[];let layerPairExact=0,totalVisibleEyes=0,maxMarkerError=0
 for(const d of proof.dirs){const a=p.assets[proof.group[d]],headLayer=a.layers.find(l=>l.name==='Head').id,hairLayer=a.layers.find(l=>l.name==='Hair').id,rest=neutral.records[d].solvedJoints.head
  const restLayers=Object.fromEntries([headLayer,hairLayer].map(l=>[l,e.store.render(a,0,l)]))
  for(const f of proof.records[d].frames.filter(f=>f.tag==='walk')){
   const frame=a.frames[f.frame],delta=f.joints.head.map((x,i)=>x-rest[i]),image=e.store.render(a,f.frame),eyes=[]
   for(const layerId of [headLayer,hairLayer]){
    assert.ok(!frame.overrides[layerId]?.pixels)
    const expected=blit(bitmap(16,16),restLayers[layerId],delta[0],delta[1]),actual=e.store.render(a,f.frame,layerId)
    assert.deepEqual(actual.data,expected.data,d+' '+f.frame+' head layer rigid shift');layerPairExact++
   }
   const eye=Buffer.from(proof.palette.eye.slice(1),'hex')
   for(let i=0;i<256;i++)if(image.data[i*4+3]&&image.data.subarray(i*4,i*4+3).equals(eye))eyes.push([i%16,Math.floor(i/16)])
   const expectedEyes=Object.entries(f.headMarkers).filter(([n])=>n.endsWith('eye')).map(([,m])=>m.native)
   assert.deepEqual(eyes.map(x=>x.join(',')).sort(),expectedEyes.map(x=>x.join(',')).sort());totalVisibleEyes+=eyes.length
   maxMarkerError=Math.max(maxMarkerError,...Object.values(f.headMarkers).filter(x=>x.visible).map(x=>Math.hypot(x.native[0]-x.landmark[0],x.native[1]-x.landmark[1])))
   records.push({d,frame:f.frame,delta,eyePixels:eyes,expectedEyes,rigidHeadAndHairExact:true})
  }
 }
 put('head-continuity-proof.json',JSON.stringify({sourceHash:sha(bytes),frames:records.length,layerPairExact,totalVisibleEyes,maxMarkerError,headCelOverrides:0,records,note:'Native rigid head/hair pixel shift exact; continuous physical projection may quantize face landmark differently (measured above). Preserve face identity rather than redraw eyes between bob phases.'},null,2))
 console.log({frames:records.length,layerPairExact,totalVisibleEyes,maxMarkerError})
}finally{e.store.db.close()}
