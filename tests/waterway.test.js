import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { decode, get, hex } from '../core/raster.js'
import { digest } from '../core/store.js'
import { unzipSync } from 'fflate'
const recipe={width:320,height:256,seed:71,
 rivers:[[[0,65,26],[100,65,36],[190,90,62],[320,100,70]],[[120,0,26],[130,30,30],[100,65,36]]],
 lakes:[[[30,145],[75,130],[110,168],[85,215],[38,215]]]}
test('waterway preview/export deterministic; curve widths, tributary, independent lake and water mask',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async (name,args)=> (await app.call(name,args)).result
 const preview=await call('terrain.waterway.preview',{recipe})
 const second=await call('terrain.waterway.preview',{recipe})
 assert.equal(preview.data,second.data)
 assert.notEqual(preview.data,(await call('terrain.waterway.preview',{recipe:{...recipe,seed:72}})).data)
 const pack=await call('terrain.waterway.export',{recipe})
 const files=unzipSync(Buffer.from(pack.data,'base64'))
 const meta=JSON.parse(Buffer.from(files['waterway.json']))
 assert.equal(digest(Buffer.from(files['waterway.png'])),meta.sha256.png)
 assert.equal(Buffer.from(files['waterway.png']).toString('base64'),preview.data)
 assert.equal(digest(Buffer.from(files['water-mask.png'])),meta.sha256.waterMask)
 assert.equal(meta.width,320);assert.equal(meta.height,256)
 assert.equal(Object.values(meta.stats).reduce((a,b)=>a+b),320*256)
 assert.ok(meta.stats.shallow>1000&&meta.stats.deep>1000)
 const mask=decode(Buffer.from(files['water-mask.png'])), visual=decode(Buffer.from(files['waterway.png']))
 const wet=(x,y)=>get(mask,x,y)[0]===255
 for(const [x,y] of [[3,65],[100,65],[190,90],[315,100],[120,4],[130,30],[65,180]])assert.ok(wet(x,y),`waterway break ${x},${y}`)
 for(const [x,y] of [[10,15],[170,170],[319,250],[170,10]])assert.ok(!wet(x,y))
 const breadth=x=>Array.from({length:128},(_,i)=>wet(x,i+10)).filter(Boolean).length
 assert.ok(breadth(285)>breadth(15)+20)
 let wetCount=0
 for(let i=0;i<mask.data.length;i+=4){
   assert.ok(mask.data[i]===0||mask.data[i]===255)
   assert.equal(mask.data[i+3],255)
   assert.ok(meta.palette.includes(hex(visual.data.subarray(i,i+4))))
   assert.equal(visual.data[i+3],255)
   wetCount+=mask.data[i]===255
 }
 assert.equal(wetCount,meta.stats.deep+meta.stats.shallow)
})
test('invalid waterway recipes fail without writing project or generating fake empty water',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const invalid of [{...recipe,rivers:[],lakes:[]},{...recipe,rivers:[[[1,1,3],[100,100,25]]]},{...recipe,lakes:[[[1,1],[1,1],[1,1]]]},{...recipe,rivers:[[[5,5,21],[5,5,21]]]}, {width:128,height:128,seed:0,lakes:[],rivers:[[[220,220,20],[240,240,20]]]}])
  await assert.rejects(app.call('terrain.waterway.preview',{recipe:invalid}))
})
