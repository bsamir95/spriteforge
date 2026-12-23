import '../../../core/native-contour.js'
import {studio} from '../../../sdk.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=process.argv[2]??'sample/asset-production-pro/pilot18-lantern',p=JSON.parse(readFileSync(d+'/edit-proof.json'))
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.create',{name:'Native contour archive QA'})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const data=readFileSync(d+'/lantern-editable.sfasset.zip').toString('base64'),pre=await call('editable_asset.preview',{data})
 const r=await call('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version}),assetId=r.result.assetId
 const asset=(await call('asset.inspect',{assetId})).result.asset,layer=asset.layers.find(l=>l.name==='Editable iron roof curve')
 assert.ok(layer)
 const recipe=(await call('native_contour.inspect',{assetId,layerId:layer.id})).result
 assert.deepEqual(recipe.recipe,p.recipe);assert.ok(recipe.editable)
 assert.deepEqual(Buffer.from((await call('render.preview',{assetId})).result.data,'base64'),readFileSync(d+'/lantern-editable-after.png'))
 console.log('Editable asset archive restore exact PNG, native contour recipe remains editable')
} finally {app.close()}
