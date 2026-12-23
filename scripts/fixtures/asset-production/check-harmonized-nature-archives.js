import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]??'sample/asset-production-pro/pilot20-nature',p=JSON.parse(readFileSync(join(dir,'proof.json')))
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.create',{name:'Independent native nature archive QA'})).result.id,call=(tool,args={})=>app.call(tool,{projectId,...args})
 for(const v of p.assets.filter(v=>v.visibleDiff>0)){
  const data=readFileSync(join(dir,v.key+'.sfasset.zip')).toString('base64'),preview=await call('editable_asset.preview',{data})
  const restored=await call('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version}),assetId=restored.result.assetId
  const a=(await call('asset.inspect',{assetId})).result.asset
  assert.deepEqual([a.width,a.height],[v.width,v.height]);for(const k of ['pivot','anchor','collision'])assert.deepEqual(a[k]??null,v[k]??null)
  const after=Buffer.from((await call('render.preview',{assetId})).result.data,'base64'),b=decode(readFileSync(join(dir,v.key+'-before.png'))),r=decode(after)
  assert.deepEqual(after,readFileSync(join(dir,v.key+'-after.png')))
  let changes=0
  for(let i=0;i<b.data.length;i+=4){assert.equal(b.data[i+3],r.data[i+3]);if(!b.data.subarray(i,i+4).equals(r.data.subarray(i,i+4)))changes++}
  assert.equal(changes,v.visibleDiff)
  console.log(v.name,changes,'changed RGBA, same alpha, anchor, collider, archive exact')
 }
}finally{app.close()}
