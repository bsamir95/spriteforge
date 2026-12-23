import test from 'node:test'
import assert from 'node:assert/strict'
import {parseVisionCorrection} from '../public/reference-vision-panel.js'
const packet='a'.repeat(64),review='b'.repeat(64)
const parts=[{name:'Wood',regionIds:['region-1']},{name:'Glass',geometry:[{op:'add',shape:'rect',x:0,y:0,width:2,height:2}]}]
test('revised vision proposal binds exact review and original packet, returns draft only',()=>{
 const raw=JSON.stringify({packetFingerprint:packet,reviewFingerprint:review,parts})
 assert.deepEqual(parseVisionCorrection(raw,packet,review),parts)
 assert.throws(()=>parseVisionCorrection(raw,packet,'c'.repeat(64)),/different reviewed separation/)
 assert.throws(()=>parseVisionCorrection(raw,'c'.repeat(64),review),/different packet/)
 assert.throws(()=>parseVisionCorrection(JSON.stringify({packetFingerprint:packet,reviewFingerprint:review,parts,approved:true}),packet,review),/must contain/)
 assert.throws(()=>parseVisionCorrection(JSON.stringify({packetFingerprint:packet,parts}),packet,review),/must contain/)
 assert.throws(()=>parseVisionCorrection('x'.repeat(100001),packet,review),/too large/)
})
