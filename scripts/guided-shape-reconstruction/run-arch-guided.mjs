import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fixtures=new URL('../../sample/guided-shape-reconstruction/arch/',import.meta.url)
const output=resolve(process.argv[2]||'guided-shape-output');mkdirSync(output,{recursive:true})
const dir=pathToFileURL(output+'/')
const get=n=>{for(const source of [dir,fixtures]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const m=JSON.parse(get('frozen-shape-source.json')),target=decode(get('arch-target-mask.png')),groundTruth=decode(get('arch-intact.png'))
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
try{
 const r=await call('image.import',{name:'Controlled damaged CC0 stone arch',png:get('arch-damaged.png').toString('base64'),provenance:m.sourceURL,license:m.license}),a=r.result.asset
 const source=(await call('render.preview',{assetId:a.id})).result.data
 const selectDamage=async()=>{let first=true;for(const [x,y,x1,y1] of m.damageRectsXYXYExclusive){await call('selection.create_mask',{assetId:a.id,mode:'rectangle',combine:first?'replace':'add',x,y,width:x1-x,height:y1-y});first=false}}
 await selectDamage()
 await call('selection.create_mask',{assetId:a.id,mode:'invert'})
 const protection=await call('protected_regions.save',{assetId:a.id,name:'Asymmetric lintel, doorway and all non-target protected'})
 assert.equal(protection.result.regions[0].pixels,954)
 await selectDamage()
 const version=(await call('workspace.inspect')).version
 const args={assetId:a.id,layerId:a.layers[0].id,donorAssetId:a.id,donorLayerId:a.layers[0].id,
 sourceRect:{x:1,y:16,width:8,height:16},destination:{x:24,y:16},transform:'translate',expectedVersion:version}
 const p=await call('reference_repair.preview',args),result=p.result
 assert.equal(result.status,'ready');assert.equal(result.counts.addedPixels,70);assert.equal(result.counts.opaqueContextMatches,58);assert.equal(result.counts.contextMismatches,0)
 assert.equal((await call('workspace.inspect')).version,version)
 assert.equal((await call('render.preview',{assetId:a.id})).result.data,source)
 const after=decode(Buffer.from(result.data,'base64')),damaged=decode(Buffer.from(source,'base64'))
 assert.deepEqual(after.data,groundTruth.data)
 let changed=0
 for(let i=0;i<after.data.length;i+=4)if(!after.data.subarray(i,i+4).equals(damaged.data.subarray(i,i+4))){changed++;assert.ok(target.data[i+3])}
 assert.equal(changed,70)
 const wrongArgs={...args,sourceRect:{...args.sourceRect,x:0}},wrong=await call('reference_repair.preview',wrongArgs)
 assert.equal(wrong.result.status,'abstain');assert.equal(wrong.result.reason,'context-mismatch');assert.equal(wrong.result.data,source);assert.equal(wrong.result.counts.addedPixels,0)
 await assert.rejects(call('reference_repair.apply',{...wrongArgs,fingerprint:wrong.result.fingerprint,approved:true}))
 const flip=await call('reference_repair.preview',{...args,transform:'flipX'})
 assert.equal(flip.result.status,'abstain');assert.equal(flip.result.data,source)
 await assert.rejects(call('reference_repair.apply',{...args,fingerprint:result.fingerprint}))
 await assert.rejects(call('reference_repair.apply',{...args,fingerprint:'0'.repeat(64),approved:true}))
 assert.equal((await call('workspace.inspect')).version,version)
 assert.equal((await call('render.preview',{assetId:a.id})).result.data,source)
 const saved=await call('reference_repair.apply',{...args,fingerprint:result.fingerprint,approved:true}),id=saved.result.assetId
 assert.equal(saved.version,version+1);assert.equal((await call('render.preview',{assetId:id})).result.data,result.data)
 assert.equal((await call('render.preview',{assetId:a.id})).result.data,source)
 const zip=(await call('editable_asset.export',{assetId:id})).result.data
 assert.equal((await call('editable_asset.preview',{data:zip})).result.data,result.data)
 put('arch-guided-repaired.sfasset.zip',Buffer.from(zip,'base64'));put('arch-guided-repaired.png',Buffer.from(result.data,'base64'));put('arch-guided-changed.png',Buffer.from(result.changedMask,'base64'))
 const project=(await call('project.export_file')).result.data;put('arch-guided-repaired.spriteforge',Buffer.from(project,'base64'))
 const reopened=(await call('project.import_file',{data:project})).result.id;assert.equal((await call('render.preview',{projectId:reopened,assetId:id})).result.data,result.data)
 // undo imported project may target active reopened; explicitly undo original project.
 await call('history.undo',{projectId:'woodland'});await assert.rejects(call('asset.inspect',{projectId:'woodland',assetId:id}))
 assert.equal((await call('render.preview',{projectId:'woodland',assetId:a.id})).result.data,source)
 put('arch-guided-metrics.json',JSON.stringify({args,counts:result.counts,supportRatio:result.supportRatio,correct:{changed,rawGroundTruthMismatch:0,changedOutside:0},wrong:{reason:wrong.result.reason,counts:wrong.result.counts,noChanges:true},flip:{reason:flip.result.reason,counts:flip.result.counts,noChanges:true},sourceExact:true,previewReadOnly:true,approvalRequired:true,invalidFingerprintRejected:true,guardPixels:954,archiveExact:true,projectExact:true,undoExact:true},null,2))
 console.log('new guided',result.counts,result.supportRatio,wrong.result.reason,wrong.result.counts,flip.result.reason,flip.result.counts)
}finally{app.close()}
