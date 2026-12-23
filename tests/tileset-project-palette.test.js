import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'

const basic = ['#19384a','#35566b','#588893','#95d8c4','#324937','#527247','#7ea166','#a7bc74','#d3d796']
function palette(count) {
  const colors = new Set(basic)
  for (let n=0; colors.size<count; n++) colors.add('#'+((n*7919+17)&0xffffff).toString(16).padStart(6,'0'))
  return [...colors]
}

test('large project palette supports native tileset replay without increasing the atlas color budget', async t => {
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const call=async(tool,args={})=>(await app.call(tool,args)).result
  for (const [count,locked,surface] of [[190,true,'natural'],[256,false,'sandy']]) {
    const colors=palette(count)
    await call('style.update',{patch:{palette:colors,locked}})
    const opts={system:'blob47',preset:'project',surface,seed:42,grid:['0000','0110','0010','0000']}
    const preview=await call('tileset.preview',opts)
    assert.equal(preview.validation.status,'Passed',JSON.stringify(preview.validation))
    assert.equal(preview.tileset.recipe.profile.palette.length,count)
    assert.ok(preview.tileset.palette.length<=64)
    if(locked) assert.ok(preview.tileset.palette.every(c=>colors.includes(c)))
    const {assetId}=await call('tileset.save',opts)
    const reopened=await call('tileset.preview',{assetId})
    assert.equal(reopened.data,preview.data)
    assert.equal(reopened.atlasData,preview.atlasData)
    const archive=await call('tileset.export',{assetId})
    const restored=await call('tileset.import',{data:archive.data})
    const imported=await call('tileset.preview',{assetId:restored.assetId})
    assert.equal(imported.data,preview.data)
    assert.equal(imported.atlasData,preview.atlasData)
  }
})
