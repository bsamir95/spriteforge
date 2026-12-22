import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {decode,hex} from '../core/raster.js'
test('optional natural art changes pixels, retains legacy and all crossing masks',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async (n,args={})=>(await app.call(n,args)).result
 const first=await call('terrain.waterway.preview')
 const recipe={...first.metadata.recipe,bridges:[{from:[238,137],to:[238,237],width:24}]}
 const legacy=await call('terrain.waterway.export',{recipe})
 const explicit=await call('terrain.waterway.export',{recipe:{...recipe,artRevision:1}})
 const next=await call('terrain.waterway.export',{recipe:{...recipe,artRevision:2}})
 assert.equal(legacy.metadata.sha256.png,explicit.metadata.sha256.png)
 assert.notEqual(next.metadata.sha256.png,legacy.metadata.sha256.png)
 for(const k of ['waterMask','bridgeMask','routingMask'])assert.equal(next.metadata.sha256[k],legacy.metadata.sha256[k])
 assert.deepEqual(next.metadata.stats,legacy.metadata.stats)
 const repeat=await call('terrain.waterway.export',{recipe:{...recipe,artRevision:2}})
 assert.deepEqual(next.metadata.sha256,repeat.metadata.sha256)
 const im=decode(Buffer.from(unzipSync(Buffer.from(next.data,'base64'))['waterway.png']))
 for(let i=0;i<im.data.length;i+=4)assert.ok(next.metadata.palette.includes(hex(im.data.subarray(i,i+4))))
})
