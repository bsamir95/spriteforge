import {studio} from '../../../sdk.js'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {decode} from '../../../core/raster.js'
import assert from 'node:assert/strict'
const d=process.argv[2]??'sample/asset-production-pro/pilot21-bridge',p=JSON.parse(readFileSync(join(d,'proof.json')))
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.create',{name:'Native bridge archive QA'})).result.id,call=(tool,args={})=>app.call(tool,{projectId,...args})
 const data=readFileSync(join(d,'bridge.sfasset.zip')).toString('base64'),pre=await call('editable_asset.preview',{data})
 const r=await call('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version}),assetId=r.result.assetId
 const a=(await call('asset.inspect',{assetId})).result.asset
 assert.deepEqual([a.width,a.height],[100,42]);assert.deepEqual(a.pivot,p.anchor);assert.deepEqual(a.anchor,p.anchor);assert.equal(a.collision??null,null)
 assert.equal(a.layers.length,6)
 const before=(await call('render.preview',{assetId})).result.data
 assert.deepEqual(Buffer.from(before,'base64'),readFileSync(join(d,'bridge.png')))
 const shadow=a.layers.find(l=>l.name==='Water contact shadow')
 await call('layer.update',{assetId,layerId:shadow.id,patch:{visible:false}})
 const b=decode(Buffer.from((await call('render.preview',{assetId})).result.data,'base64'))
 for(let i=3;i<b.data.length;i+=4)assert.ok(b.data[i]===0||b.data[i]===255)
 for(let y=12;y<=28;y++)for(let x=4;x<=95;x++)assert.equal(b.data[(y*b.w+x)*4+3],255)
 await call('history.undo',{projectId});assert.equal((await call('render.preview',{assetId})).result.data,before)
 console.log('Bridge native archive exact, anchor and six layers, binary shadow-off alpha, solid actual deck, no collider')
}finally{app.close()}
