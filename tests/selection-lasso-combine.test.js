import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { decode, get } from '../core/raster.js'

test('native lasso add/subtract keeps existing mask semantics and supports Undo',async t=>{
  const sdk=studio({database:':memory:'})
  t.after(()=>sdk.close())
  const {result:{assetId}}=await sdk.call('asset.create',{name:'Lasso',width:8,height:8})
  await sdk.call('draw.stroke',{assetId,kind:'rectangle',filled:true,color:'#654c25',points:[[0,0],[7,7]]})
  const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
  const lasso=(points,combine)=>sdk.call('selection.polygon',{assetId,points,...(combine?{combine}:{})})
  const png=async selection=>(await sdk.call('render.preview',{assetId,selection})).result.data
  const original=await png(false)
  const count=async (where)=>{
    const mask=decode(Buffer.from(await png(true),'base64'))
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)
      assert.deepEqual(get(mask,x,y),where(x,y)?[255,255,255,255]:[0,0,0,0])
  }
  const rev=(await sdk.call('workspace.inspect')).version
  await assert.rejects(lasso(box(0,0,1,1),'add'),/Create a selection first/)
  await assert.rejects(lasso(box(0,0,1,1),'subtract'),/Create a selection first/)
  assert.equal((await sdk.call('workspace.inspect')).version,rev)
  await lasso(box(1,1,3,3))
  await count((x,y)=>x>=1&&x<4&&y>=1&&y<4)
  await sdk.call('protected_regions.save',{assetId,name:'Keep dark detail'})
  await lasso(box(3,2,7,3),'add')
  const union=(x,y)=>(x>=1&&x<4&&y>=1&&y<4)||(x>=3&&y>=2&&y<5)
  await count(union)
  await lasso(box(2,0,2,8),'subtract')
  await count((x,y)=>union(x,y)&&!(x>=2&&x<4))
  await sdk.call('history.undo')
  await count(union)
  await lasso(box(0,0,8,8),'subtract')
  await count(()=>false)
  await lasso(box(7,7,1,1),'add')
  await count((x,y)=>x===7&&y===7)
  assert.equal(await png(false),original)
  assert.equal((await sdk.call('protected_regions.list',{assetId})).result.regions.length,1)
})
