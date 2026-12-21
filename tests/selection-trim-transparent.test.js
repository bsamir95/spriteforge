import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { decode, get } from '../core/raster.js'

test('trim selection by composite alpha on the requested frame, with one Undo and explicit empty result',async t=>{
  const sdk=studio({database:':memory:'})
  t.after(()=>sdk.close())
  const {result:{assetId,asset}}=await sdk.call('asset.create',{name:'Trim',width:8,height:8})
  const layerId=asset.layers[0].id
  const act=(tool,args={})=>sdk.call(tool,{assetId,...args})
  const paint=(x,y,frame,color)=>act('draw.stroke',{layerId,frame,kind:'rectangle',filled:true,color,points:[[x,y],[x,y]]})
  await paint(1,1,0,'#654c2580')
  await act('timeline.frame',{index:0,action:'duplicate'})
  await paint(2,1,1,'#443322')
  const image=async(frame,selection=false)=>(await act('render.preview',{frame,selection})).result.data
  async function exact(points){
    const data=decode(Buffer.from(await image(0,true),'base64'))
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)
      assert.equal(get(data,x,y)[3],points.some(([u,v])=>x===u&&y===v)?255:0)
  }
  const trim=(frame)=>act('selection.trim_transparent',frame===undefined?{}:{frame})
  await assert.rejects(trim(),/Create a selection first/)
  const original=[await image(0),await image(1)]
  await act('selection.create_mask',{mode:'rectangle',x:0,y:0,width:8,height:8})
  const result=await trim(1)
  assert.deepEqual([result.result.frame,result.result.removedPixels,result.result.retainedPixels],[1,62,2])
  await exact([[1,1],[2,1]])
  await assert.rejects(trim(1),/No fully transparent pixels/)
  assert.equal((await sdk.call('workspace.inspect')).version,result.version)
  await sdk.call('history.undo')
  assert.equal((await trim()).result.retainedPixels,1)
  await exact([[1,1]])
  await act('selection.create_mask',{mode:'rectangle',x:7,y:7,width:1,height:1})
  assert.equal((await trim()).result.retainedPixels,0)
  await exact([])
  assert.equal((await act('asset.inspect')).result.asset.hasSelection,true)
  assert.deepEqual([await image(0),await image(1)],original)
})
