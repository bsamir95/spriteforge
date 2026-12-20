import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, list } from '../core/index.js'
test('removable Temple helmet, covered rear Orc scalp and editable head base', () => {
  const e = new Engine(':memory:')
  const run = (tool,args) => {
    const r=e.call(tool,args); assert.ok(r.ok, tool+': '+r.error?.message); return r.result
  }
  try {
    const tool=list().find(v=>v.name.includes('character') && v.inputSchema.properties.motion)
    const make=(name,archetype)=>run(tool.name,{name,revision:2,motion:'modular-study',facing:'up',archetype}).assetId
    const knight=make('Temple', 'temple-knight'), orc=make('Orc','orc'), plain=make('Traveler','male')
    const read=id=>e.store.load('woodland').p.assets[id]
    const find=(id,name)=>read(id).layers.find(l=>l.name===name)
    const before=read(plain)
    run('character.swap_attachment',{assetId:plain,sourceAssetId:knight,slot:'headwear'})
    assert.equal(find(plain,'Temple helmet').visible,true)
    assert.equal(find(plain,'Temple helmet').pixels,find(knight,'Temple helmet').pixels)
    assert.deepEqual(read(plain).frames,before.frames)
    run('character.swap_attachment',{assetId:plain,sourceAssetId:orc,slot:'headwear'})
    assert.equal(find(plain,'Temple helmet').visible,false)
    assert.equal(find(orc,'Hair').visible,false)
    assert.equal(find(orc,'Orc hairline').visible,true)
    const rear = read(orc)
    const rearHead = { ...rear, layers: rear.layers.filter(l=>['Head base','Orc hairline','Tunic'].includes(l.name)) }
    const bitmap = e.store.render(rearHead,0)
    const foreground = (x,y) => bitmap.data[(y*bitmap.w+x)*4+3] > 0
    // A continuous center path from rear scalp to tunic, with no transparent seam.
    for(let y=Math.round(bitmap.h*8/32); y<=Math.round(bitmap.h*18/32); y++) {
      assert.ok([-.06,-.03,0,.03,.06].some(dx=>foreground(Math.floor(bitmap.w*(.5+dx)),y)), 'rear seam at '+y)
    }
    for(const id of [knight,orc,plain]){
      const a=read(id), layer=find(id,'Head base')
      assert.ok(layer && e.store.render(a,0,layer.id).data.some((v,i)=>i%4===3&&v))
      assert.ok(a.skeleton.bindings.some(b=>b.layerId===layer.id&&b.boneId==='head'))
    }
  } finally {e.store.db.close()}
})
