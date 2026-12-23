import '../../../core/native-contour.js'
import {studio} from '../../../sdk.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const d=process.argv[2]??'sample/asset-production-pro/pilot18-lantern',initial=JSON.parse(readFileSync(join(d,'proof.json')))
const app=studio({database:':memory:'}),projectId=(await app.call('project.import_file',{data:readFileSync(join(d,'lantern.spriteforge')).toString('base64')})).result.id
const assetId=initial.assetId,cap=initial.layers[3].id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const original=(await go('render.preview',{assetId})).data
assert.deepEqual(Buffer.from(original,'base64'),readFileSync(join(d,'lantern.png')))
const untouched={}
for(const l of initial.layers)untouched[l.id]=(await go('render.preview',{assetId,layerId:l.id})).data
const old=initial.roofRecipe
const common={assetId,contours:old.contours,fill:'#51505B',stroke:{color:'#342A32',startWidth:1,endWidth:1}}
await go('layer.update',{assetId,layerId:cap,patch:{visible:false}})
async function previewApply(request){
 const version=(await call('workspace.inspect')).version
 const pre=await call('native_contour.preview',{...request,expectedVersion:version})
 assert.equal(pre.version,version)
 const apply=await call('native_contour.apply',{...request,expectedVersion:version,fingerprint:pre.result.fingerprint})
 assert.equal(apply.version,version+1)
 assert.equal((await go('render.preview',{assetId})).data,pre.result.data)
 return {pre,apply,layerId:apply.result.layerId}
}
const create=await previewApply({...common,name:'Editable iron roof curve'})
assert.equal(create.pre.result.layerData,untouched[cap])
const layerId=create.layerId
// Insert behind the authored upper shade/trim layers. Old raster remains as hidden original reference.
await go('layer.update',{assetId,layerId,patch:{index:3}})
const same=(await go('render.preview',{assetId})).data
assert.equal(same,original)
const inspect=(await go('native_contour.inspect',{assetId,layerId}))
assert.ok(inspect.editable)
const contours=structuredClone(inspect.recipe.contours)
// One meaningful shape change: more rounded high dome, wider top, existing lower eave fixed.
contours[0].segments[1].control1=[17,23]
contours[0].segments[1].control2=[18,18]
contours[0].segments[1].to=[24,17]
contours[0].segments[2].control=[30,17]
contours[0].segments[2].to=[33,22]
const beforeLayer=(await go('render.preview',{assetId,layerId})).data
const changed=await previewApply({assetId,layerId,...inspect.recipe,contours})
const after=(await go('render.preview',{assetId})).data
assert.notEqual(after,original)
for(const l of initial.layers)if(l.id!==cap)assert.equal((await go('render.preview',{assetId,layerId:l.id})).data,untouched[l.id])
const updated=await go('native_contour.inspect',{assetId,layerId});assert.ok(updated.editable);assert.deepEqual(updated.recipe.contours,contours)
await go('history.undo');assert.equal((await go('render.preview',{assetId})).data,original);assert.equal((await go('render.preview',{assetId,layerId})).data,beforeLayer)
await go('history.redo');assert.equal((await go('render.preview',{assetId})).data,after)
writeFileSync(join(d,'lantern-editable-before.png'),Buffer.from(original,'base64'));writeFileSync(join(d,'lantern-editable-after.png'),Buffer.from(after,'base64'))
writeFileSync(join(d,'cap-before.png'),Buffer.from(beforeLayer,'base64'));writeFileSync(join(d,'cap-after.png'),Buffer.from(changed.pre.result.layerData,'base64'))
const data=(await go('project.export_file')).data
writeFileSync(join(d,'lantern-editable.spriteforge'),Buffer.from(data,'base64'))
const reopened=(await app.call('project.import_file',{data})).result.id
assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,after)
assert.deepEqual((await app.call('native_contour.inspect',{projectId:reopened,assetId,layerId})).result,updated)
const zip=(await go('editable_asset.export',{assetId})).data;writeFileSync(join(d,'lantern-editable.sfasset.zip'),Buffer.from(zip,'base64'))
const proof={createMetrics:create.pre.result.metrics,editMetrics:changed.pre.result.metrics,originalCompositeExact:true,allOtherVisibleLayersExact:true,sourceArchiveUnchanged:true,undoRedoExact:true,reopenExact:true,inspectEditable:updated.editable,layerId,recipe:updated.recipe}
writeFileSync(join(d,'edit-proof.json'),JSON.stringify(proof,null,2));console.log(proof);app.close()
