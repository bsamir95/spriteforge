import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { bitmap, color, decode, get, png, region, set } from '../core/raster.js'

const bytes=value=>Buffer.from(value,'base64')
test('Nine-slice preview keeps every asymmetric corner pixel and the export uses unscaled source art',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const call=async (tool,args)=>(await app.call(tool,args)).result
  const a=bitmap(17,13)
  const palette=['#717179','#3e373e','#b58c5d','#dcc086','#925a4d77'].map(color)
  for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++) if(x!==0 || y!==0)
    set(a,x,y,palette[(x*x+y*x+y*y)%palette.length])
  const {assetId}=await call('image.import',{name:'Amberwood panel',png:png(a).toString('base64')})
  const before=await app.call('workspace.inspect')
  const margins={left:3,top:4,right:5,bottom:2}
  const width=47,height=31
  const {metadata,data,sourceData}=await call('nine_slice.preview',{assetId,margins,width,height})
  const source=decode(bytes(sourceData)),large=decode(bytes(data))
  assert.equal((await app.call('workspace.inspect')).version,before.version)
  assert.deepEqual(metadata,{schemaVersion:1,mode:'stretch',margins,source:{width:17,height:13},target:{width,height}})
  assert.deepEqual([large.w,large.h],[width,height])
  for (const [x,y,newX,newY,w,h] of [
    [0,0,0,0,3,4],[12,0,42,0,5,4],[0,11,0,29,3,2],[12,11,42,29,5,2],
  ]) assert.deepEqual(region(large,newX,newY,w,h),region(source,x,y,w,h))
  assert.deepEqual(get(large,3,0),get(source,3,0))
  assert.deepEqual(get(large,41,30),get(source,11,12))
  const small=decode(bytes((await call('nine_slice.preview',{assetId,margins,width:9,height:7})).data))
  assert.deepEqual(region(small,4,5,5,2),region(source,12,11,5,2))
  await assert.rejects(call('nine_slice.preview',{assetId,margins:{...margins,left:13},width,height}),/center pixel/)
  await assert.rejects(call('nine_slice.preview',{assetId,margins,width:8,height}),/combined fixed edges/)
  await assert.rejects(call('nine_slice.export',{assetId,width,height,target:'godot'}),/save four margins/i)
  const saved=await app.call('nine_slice.save',{assetId,margins,expectedVersion:before.version})
  assert.equal(saved.version,before.version+1)
  assert.deepEqual(saved.result.asset.nineSlice,[3,4,5,2])
  assert.equal((await call('render.preview',{assetId})).data,sourceData)
  for(const [target,filename] of [['godot','panel.tscn'],['phaser','phaser-nine-slice.js'],['css','nine-slice.css']]) {
    const args={assetId,width,height,target}
    const bundle=await call('nine_slice.export',args)
    assert.equal(bundle.data,(await call('nine_slice.export',args)).data)
    const zip=unzipSync(bytes(bundle.data))
    assert.ok(zip[filename]?.length)
    assert.deepEqual(Buffer.from(zip['panel.png']),bytes(sourceData))
    assert.deepEqual(JSON.parse(Buffer.from(zip['nine-slice.json'])),metadata)
  }
  await call('history.undo')
  assert.equal((await call('asset.inspect',{assetId})).asset.nineSlice,undefined)
  assert.equal((await call('render.preview',{assetId})).data,sourceData)
})
