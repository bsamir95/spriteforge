import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {decode,get,hex} from '../core/raster.js'
import {digest} from '../core/store.js'
import {unzipSync} from 'fflate'
const river={width:256,height:224,seed:81,rivers:[[[0,110,48],[128,110,48],[256,110,48]]],lakes:[]}
const bridge={from:[128,64],to:[128,158],width:24}
test('legacy waterway default bytes stay exact',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const r=(await app.call('terrain.waterway.preview',{})).result
 assert.deepEqual(r.metadata.sha256,{png:'e6f173fe04290c7841129cefa6cb33e33d51339b15a28734e8d732e91f2a3f22',waterMask:'8a6b6684ba301aa043256351712b6defc99f2eab07f4e572b1dbe0c0fa41e1c7'})
 assert.equal(r.metadata.crossings,undefined)
})
test('validated timber bridge has exact dry-to-dry route, unchanged water mask and bank pixels',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(name,recipe)=>(await app.call(name,{recipe})).result
 const base=await call('terrain.waterway.preview',river)
 const recipe={...river,bridges:[bridge]}
 const preview=await call('terrain.waterway.preview',recipe)
 const repeat=await call('terrain.waterway.preview',recipe)
 assert.equal(preview.data,repeat.data)
 assert.equal(preview.metadata.sha256.waterMask,base.metadata.sha256.waterMask)
 assert.deepEqual(preview.metadata.stats,base.metadata.stats)
 const a=preview.metadata.crossings[0]
 assert.equal(a.axis,'vertical');assert.equal(a.clearWidth,20)
 assert.equal(a.passablePixels,95*20)
 const f=unzipSync(Buffer.from((await call('terrain.waterway.export',recipe)).data,'base64'))
 for(const [key,name] of [['png','waterway.png'],['bridgeMask','bridge-mask.png'],['routingMask','routing-mask.png'],['waterMask','water-mask.png']])
   assert.equal(digest(Buffer.from(f[name])),preview.metadata.sha256[key])
 const [art,water,deck,routing]=['waterway.png','water-mask.png','bridge-mask.png','routing-mask.png'].map(key=>decode(Buffer.from(f[key])))
 const prior=decode(Buffer.from(base.data,'base64'))
 let wetUnder=0,inkCount=0,shadowPixels=0
 for(let i=0;i<art.data.length;i+=4){
   const visible=deck.data[i]===255
   if(visible && water.data[i]===255) wetUnder++
   if(visible)inkCount++
   else {
     if(!art.data.subarray(i,i+4).equals(prior.data.subarray(i,i+4))){
       assert.equal(water.data[i],255)
       const x=(i/4)%art.w,y=Math.floor(i/4/art.w)
       assert.ok(x>=140&&x<=142&&y>=64&&y<=158)
       shadowPixels++
     }
     assert.equal(routing.data[i],water.data[i])
   }
   assert.ok(preview.metadata.palette.includes(hex(art.data.subarray(i,i+4))))
 }
 assert.equal(wetUnder,a.wetPixelsUnderDeck)
 assert.equal(shadowPixels,a.shadowPixels);assert.ok(shadowPixels>0)
 assert.equal(inkCount,a.bounds.width*a.bounds.height)
 for(let y=64;y<=158;y++){
   assert.equal(get(routing,128,y)[0],0)
   assert.equal(get(routing,116,y)[0],255)
 }
 assert.equal(get(water,128,110)[0],255)
 for(const [x,y] of a.landings)assert.equal(get(water,x,y)[0],0)
})
test('horizontal bridge works, unsafe and duplicate crossings rejected',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async recipe=>(await app.call('terrain.waterway.preview',{recipe})).result
 const vertical={...river,rivers:[[[128,0,48],[128,110,48],[128,224,48]]]}
 const horizontal={from:[80,110],to:[176,110],width:20}
 const valid=await call({...vertical,bridges:[horizontal]})
 assert.equal(valid.metadata.crossings[0].axis,'horizontal')
 for(const bridges of [[{...bridge,from:[128,100]}],[{from:[20,32],to:[180,32],width:24}], [{from:[128,40],to:[150,160],width:24}], [{from:[0,64],to:[0,158],width:24}],[bridge,bridge],[{from:[20,110],to:[180,110],width:20}]])
   await assert.rejects(call({...river,bridges}))
 // Two separate runs with dry island between them must reject.
 const split={...river,rivers:[[[0,65,28],[256,65,28]],[[0,150,28],[256,150,28]]]}
 await assert.rejects(call({...split,bridges:[{from:[128,20],to:[128,200],width:18}]}))
})
