import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const d=process.argv[2]??'sample/asset-production-pro/pilot19-world-props',p=JSON.parse(readFileSync(join(d,'proof.json')))
const app=studio({database:':memory:'})
const palette=new Set(['342a32','503c42','694936','896047','b47b52','d9a36a','eac58a','51505b','6b6870','8a8580','ada49a','d1c5b0','28483d','3e6548','58804d','79a15a','a9bc72','633e49','94534d','bd7459','de9b70','31535a','47777c','70a2a0','a4c7b8','b18b52','e0b969','f1d79a'])
try{
 const projectId=(await app.call('project.create',{name:'World prop archive QA'})).result.id,call=(tool,args={})=>app.call(tool,{projectId,...args})
 for(const [key,v] of Object.entries(p.assets)){
  const data=readFileSync(join(d,key+'.sfasset.zip')).toString('base64'),pre=await call('editable_asset.preview',{data})
  const restored=await call('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version}),assetId=restored.result.assetId
  const a=(await call('asset.inspect',{assetId})).result.asset
  assert.deepEqual([a.width,a.height],[v.width,v.height]);assert.deepEqual(a.pivot,v.pivot);assert.deepEqual(a.anchor,v.pivot);assert.deepEqual(a.collision??null,v.collision)
  const bytes=Buffer.from((await call('render.preview',{assetId})).result.data,'base64')
  assert.deepEqual(bytes,readFileSync(join(d,key+'.png')))
  const pixels=decode(bytes);for(let i=0;i<pixels.data.length;i+=4){const alpha=pixels.data[i+3];assert.ok(alpha===0||alpha===255);if(alpha)assert.ok(palette.has(pixels.data.subarray(i,i+3).toString('hex')))}
  assert.equal(a.layers.length,v.layers.length);console.log(key,a.width,a.height,'native archive exact, palette and binary alpha, anchor/collision exact')
 }
}finally{app.close()}
