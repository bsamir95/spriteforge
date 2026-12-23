import {studio} from '../../../sdk.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]??'sample/asset-production-pro/pilot17-native-warm',proof=JSON.parse(readFileSync(join(dir,'proof.json')))
const app=studio({database:':memory:'})
const projectId=(await app.call('project.import_file',{data:readFileSync(join(dir,'material-studies.spriteforge')).toString('base64')})).result.id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const specs=[
 {key:'marker',stamp:'stone-stamp',targetLayer:1,selection:{x:11,y:14,width:19,height:29},colors:['#ADA49A','#8A8580'],points:[[21,16],[26,21],[26,38],[17,40]],spacing:10,rotation:0},
 {key:'shelter',stamp:'cloth-stamp',targetLayer:3,selection:{x:8,y:16,width:23,height:27},colors:['#D9A36A','#EAC58A'],points:[[24,20],[19,29],[15,39]],spacing:8,rotation:270}
]
const results={}
for(const s of specs){
 const as=proof.assets[s.key],ss=proof.assets[s.stamp],assetId=as.assetId,layerId=as.layers[s.targetLayer].id
 await go('selection.create_mask',{assetId,mode:'rectangle',...s.selection})
 const maskRequest={assetId,layerIds:[layerId],colors:s.colors,combine:'intersect'}
 const mp=await call('material_masks.preview',maskRequest)
 const saved=await call('material_masks.save',{...maskRequest,name:'Native target '+s.key,fingerprint:mp.result.fingerprint,expectedVersion:mp.version})
 await go('selection.create_mask',{assetId,mode:'clear'})
 await go('material_masks.activate',{assetId,maskId:saved.result.maskId})
 writeFileSync(join(dir,s.key+'-named-mask.png'),Buffer.from(mp.result.mask,'base64'))
 writeFileSync(join(dir,s.key+'-named-mask-overlay.png'),Buffer.from(mp.result.data,'base64'))
 console.log(s.key,'named mask',mp.result.selectedPixels,'activated',saved.result.maskId)

 const before=(await go('render.preview',{assetId})).data,source=(await go('render.preview',{assetId:ss.assetId})).data
 const request={assetId,layerId,baseColors:s.colors,sourceAssetId:ss.assetId,sourceLayerId:ss.layers[0].id,sourceRect:{x:0,y:0,width:13,height:11},points:s.points,spacing:s.spacing,rotation:s.rotation,variation:'fixed',seed:0,margin:1}
 const p=await call('material_brush.preview',request),r=p.result
 writeFileSync(join(dir,s.key+'-brush-before.png'),Buffer.from(r.before,'base64'));writeFileSync(join(dir,s.key+'-brush-after.png'),Buffer.from(r.after,'base64'));writeFileSync(join(dir,s.key+'-brush-mask.png'),Buffer.from(r.changedMask,'base64'))
 assert.equal(r.before,before);assert.equal((await go('render.preview',{assetId})).data,before)
 if(r.metrics.changedPixels){
  await call('material_brush.apply',{...request,expectedVersion:p.version,fingerprint:r.fingerprint})
  assert.equal((await go('render.preview',{assetId})).data,r.after)
  assert.equal((await go('render.preview',{assetId:ss.assetId})).data,source)
  await go('history.undo');assert.equal((await go('render.preview',{assetId})).data,before)
  await go('history.redo');assert.equal((await go('render.preview',{assetId})).data,r.after)
 }
 results[s.key]={request:request,namedMask:{id:saved.result.maskId,pixels:mp.result.selectedPixels},metrics:r.metrics,fingerprint:r.fingerprint,previewVersion:p.version,sourceUnchanged:true}
 console.log(s.key,r.metrics)
}
const archive=(await go('project.export_file')).data
writeFileSync(join(dir,'material-named-mask-brushed.spriteforge'),Buffer.from(archive,'base64'))
const reopened=(await app.call('project.import_file',{data:archive})).result.id
for(const s of specs){
 const a=proof.assets[s.key].assetId
 assert.equal((await app.call('render.preview',{projectId:reopened,assetId:a})).result.data,(await go('render.preview',{assetId:a})).data)
 const zip=(await go('editable_asset.export',{assetId:a})).data;writeFileSync(join(dir,s.key+'-brushed.sfasset.zip'),Buffer.from(zip,'base64'))
}
writeFileSync(join(dir,'mask-brush-proof.json'),JSON.stringify(results,null,2));app.close()
