import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'
const read=data=>decode(Buffer.from(data,'base64'))
function fixture(t){
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const src=bitmap(20,16)
  for(let y=2;y<14;y++) for(let x=2;x<18;x++){
    const inPane=y>=5&&y<=10&&((x>=5&&x<=7)||(x>=12&&x<=14))
    set(src,x,y,color(inPane?'#303040':'#25252f'))
  }
  const {asset}=call('image.import',{name:'Repeated small panes',png:png(src).toString('base64')}).result
  const key={assetId:asset.id,layerId:asset.layers[0].id}
  return {e,call,asset,key,args:{...key,from:'#303040',to:'#718aa2',threshold:24}}
}
test('native detail review preserves alpha and repeated unselected material; copy matches and undoes',t=>{
  const {e,call,key,args,asset}=fixture(t)
  call('style.update',{patch:{palette:['#303040','#25252f','#718aa2'],locked:true}})
  const selected=call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:4,y:4,width:5,height:8})
  const preview=call('detail_contrast.preview',args)
  assert.equal(preview.version,selected.version)
  const m=preview.result.metrics
  assert.deepEqual([m.visiblePixels,m.edges,m.weakBefore,m.weakAfter,m.worsened],[18,18,18,0,0])
  assert.equal(e.call('detail_contrast.apply',{...args,fingerprint:preview.result.fingerprint}).ok,false)
  const accepted=call('detail_contrast.apply',{...args,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  assert.equal(accepted.version,preview.version+1)
  assert.notEqual(accepted.result.assetId,asset.id)
  const a=read(preview.result.before),b=read(preview.result.after)
  for(let y=0;y<16;y++)for(let x=0;x<20;x++){
    assert.equal(get(a,x,y)[3],get(b,x,y)[3])
    if(x<5||x>7||y<5||y>10)assert.deepEqual(get(a,x,y),get(b,x,y))
  }
  assert.equal(call('render.preview',{assetId:accepted.result.assetId}).result.data,preview.result.after)
  assert.equal(call('render.preview',{assetId:key.assetId}).result.data,preview.result.before)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:accepted.result.assetId}).ok,false)
})
test('detail preview rejects invalid scope, locked palette and stale selection',t=>{
  const {e,call,args,asset}=fixture(t)
  assert.match(e.call('detail_contrast.preview',args).error.message,/Select/)
  const s=call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:4,y:4,width:5,height:8})
  const p=call('detail_contrast.preview',args)
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:11,y:4,width:5,height:8})
  assert.equal(e.call('detail_contrast.apply',{...args,fingerprint:p.result.fingerprint,expectedVersion:s.version}).error.code,'CONFLICT')
  call('style.update',{patch:{palette:['#303040','#25252f'],locked:true}})
  assert.match(e.call('detail_contrast.preview',args).error.message,/locked/)
})
test('hidden parts cannot be relit through the contrast tool',t=>{
  const {e,call,args,asset}=fixture(t)
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:4,y:4,width:5,height:8})
  const top=call('layer.create',{assetId:asset.id,name:'Opaque cover'}).result.layerId
  call('draw.stroke',{assetId:asset.id,layerId:top,kind:'rectangle',filled:true,
    color:'#303040',points:[[4,4],[8,11]]})
  assert.match(e.call('detail_contrast.preview',args).error.message,/No visible pixels/)
})
