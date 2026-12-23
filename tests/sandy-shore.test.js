import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {decode,hex} from '../core/raster.js'
import {unzipSync} from 'fflate'
const lake = [
 '11111111111111111111','11111111111111111111','11100000000000001111',
 '11000000000000000111','11000000111000000111','11000001111000000111',
 '11000001111000000111','11000000000000000111','11100000000000001111',
 '11110000000000011111','11111111111111111111','11111111111111111111',
]
test('sandy shore uses separate depth palette, all masks and seam-safe variants; deterministic across save, paint and ZIP', async t=>{
 const app=studio({database:':memory:'}); t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 const opts={surface:'sandy', system:'blob47', seed:71, grid:lake}
 const old=await call('tileset.preview',{...opts,surface:'natural'})
 const a=await call('tileset.preview',opts)
 const again=await call('tileset.preview',{recipe:a.tileset.recipe,grid:lake})
 assert.equal(a.tileset.recipe.rendererRevision,8)
 assert.equal(a.validation.status,'Passed',JSON.stringify(a.validation))
 assert.equal(a.validation.pairsChecked,338)
 assert.equal(a.validation.variants.pairsChecked,512)
 assert.equal(a.validation.seams,0)
 assert.equal(a.validation.variants.seams,0)
 assert.equal(a.validation.unique,47)
 assert.equal(a.tileset.waterTileId,48)
 assert.deepEqual(a.tileset.lookup,old.tileset.lookup)
 assert.notEqual(a.data,old.data)
 assert.equal(a.data,again.data); assert.equal(a.atlasData,again.atlasData)
 const pixels=decode(Buffer.from(a.data,'base64')).data
 const counts={}
 for(let i=0;i<pixels.length;i+=4){const c=hex(pixels.subarray(i,i+4)); counts[c]=(counts[c]||0)+1}
 for(const c of ['#95845a','#4c8b87','#397480']) assert.ok(counts[c]>200,`Missing depth band ${c}`)
 const {assetId}=await call('tileset.save',opts)
 const linked=await call('tileset.preview',{assetId})
 assert.equal(linked.data,a.data)
 await call('tilemap.paint',{assetId,terrain:1,points:[[8,3]]})
 const painted=await call('tileset.preview',{assetId})
 const grid=[...lake];grid[3]=grid[3].slice(0,8)+'1'+grid[3].slice(9)
 assert.equal(painted.data,(await call('tileset.preview',{recipe:a.tileset.recipe,grid})).data)
 const zip=await call('tileset.export',{assetId})
 const f=unzipSync(Buffer.from(zip.data,'base64'))
 assert.ok(f['project.godot']&&f['tiled.tmj']&&f['atlas.png'])
 const re=(await call('tileset.import',{data:zip.data})).assetId
 assert.equal((await call('tileset.preview',{assetId:re})).data,painted.data)
})
test('sandy shoreline rejects non-Blob or non-water, respects locked project palette',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 for(const args of [{system:'edge16'},{edgeStyle:'classic'},{materialPair:'grass-stone'}])
   await assert.rejects(call('tileset.preview',{surface:'sandy',...args}))
 const palette=['#385842','#698949','#849854','#795b32','#a88d65','#254a57','#367481','#519a99']
 await call('style.update',{patch:{palette,locked:true}})
 const a=await call('tileset.preview',{surface:'sandy',preset:'project'})
 assert.equal(a.validation.status,'Passed')
 assert.ok(a.tileset.palette.every(c=>palette.includes(c)))
})
