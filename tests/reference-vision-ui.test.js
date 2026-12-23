import test from 'node:test'
import assert from 'node:assert/strict'
import {parseVisionProposal,packetPrompt,overlapDiagnostic,visionProviderConsent,visionProviderUsage} from '../public/reference-vision-panel.js'

const fingerprint='3'.repeat(64)
const parts=[{name:'Wheel',regionIds:['r-a'],materialHint:'unknown'},
  {name:'Frame',geometry:[{op:'add',shape:'rect',x:1,y:2,width:3,height:4}]}]
test('proposal preserves native geometry and binds to reviewed packet',()=>{
 const text=JSON.stringify({packetFingerprint:fingerprint,parts})
 assert.deepEqual(parseVisionProposal(text,fingerprint),parts)
 assert.throws(()=>parseVisionProposal(text,'4'.repeat(64)),/different packet/)
})
test('oversized, invalid, executable and out-of-scope proposal wrappers refuse',()=>{
 for(const text of ['a'.repeat(100001),'not JSON','```json\n{}\n```','[]','null','{"parts":[]}','{"packetFingerprint":"'+fingerprint+'","parts":[],"command":"apply"}'])
  assert.throws(()=>parseVisionProposal(text,fingerprint))
 for(const invalid of [[],[parts[0]],Array(7).fill(parts[0])])
  assert.throws(()=>parseVisionProposal(JSON.stringify({packetFingerprint:fingerprint,parts:invalid}),fingerprint),/two and six/)
})
test('prompt requires exact fingerprint, native coordinates, abstention and user-review',()=>{
 const prompt=packetPrompt({packetFingerprint:fingerprint})
 assert.match(prompt,new RegExp(fingerprint))
 assert.match(prompt,/Uncertain pixels must remain unassigned/)
 assert.match(prompt,/integer native pixel-edge coordinates/)
 assert.match(prompt,/user will inspect/)
 assert.match(prompt,/Never return executable code/)
})

test('overlap diagnostics summarize native pair coordinates without losing the raw message',()=>{
 const message='Selected part regions overlap: '+JSON.stringify({uniquePixels:3,pairs:[{parts:['Lens','Frame'],count:3,first:[7,8],runs:[{y:8,x:7,width:3}]}]})
 assert.deepEqual(overlapDiagnostic(message),{uniquePixels:3,pairs:[{parts:['Lens','Frame'],count:3,first:[7,8],runs:[{y:8,x:7,width:3}]}]})
 assert.equal(overlapDiagnostic('Selected part regions overlap'),null)
 assert.equal(overlapDiagnostic('Selected part regions overlap: x'),null)
})

test('provider consent is explicit and bound to displayed startup destination/model',()=>{
 const provider={enabled:true,provider:'openai-compatible',model:'configured-model',destinationHost:'localhost:8080',key:'never forward'}
 assert.deepEqual(visionProviderConsent(provider,true),{provider:'openai-compatible',model:'configured-model',destinationHost:'localhost:8080',confirm:true})
 assert.throws(()=>visionProviderConsent(provider,false))
 assert.throws(()=>visionProviderConsent({...provider,enabled:false},true))
 assert.throws(()=>visionProviderConsent({...provider,destinationHost:''},true))
 assert.equal(visionProviderUsage({input_tokens:10,output_tokens:3,total_tokens:13,hidden:'secret',random:5}),'input_tokens: 10 · output_tokens: 3 · total_tokens: 13')
})
