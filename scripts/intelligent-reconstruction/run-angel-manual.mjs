import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fixtures=new URL('../../sample/intelligent-reconstruction/',import.meta.url)
const reviewed=new URL('reviewed/',fixtures)
const output=resolve(process.argv[2]||'intelligent-reconstruction-output');mkdirSync(output,{recursive:true})
const dir=pathToFileURL(output+'/')
const get=n=>{for(const source of [dir,fixtures,reviewed]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
const colors={a:'#51505b',b:'#8a8580',c:'#ada49a',d:'#d1c5b0'}
const palette=['#342a32','#503c42','#694936','#896047','#b47b52','#d9a36a','#eac58a','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d','#79a15a','#a9bc72','#633e49','#94534d','#bd7459','#de9b70','#31535a','#47777c','#70a2a0','#a4c7b8','#b18b52','#e0b969','#f1d79a']
const mask=decode(get('angel-right-wing-mask.png'))
const strokes=JSON.parse(get('angel-manual-strokes.json'))
try{
 await call('style.update',{patch:{palette,materials:{stone:Object.values(colors)},locked:true}})
 const data=get('angel-role-reviewed.sfasset.zip').toString('base64'),p=await call('editable_asset.preview',{data}),r=await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
 const a=r.result.asset,orig=(await call('render.preview',{assetId:a.id})).result.data,layer=a.layers.find(l=>l.name==='Reviewed right wing stone')
 assert.ok(layer)
 const args={assetId:a.id,parts:[{layerId:layer.id,projectMaterial:'stone'}],expectedVersion:r.version}
 const preview=await call('reference_style.adapt_preview',args),baseSave=await call('reference_style.adapt_apply',{...args,fingerprint:preview.result.fingerprint,approved:true,name:'Wing four-tone base'})
 const baseId=baseSave.result.assetId,base=(await call('render.preview',{assetId:baseId})).result.data
 assert.deepEqual(decode(Buffer.from(base,'base64')).data,decode(get('angel-four-tone.png')).data)
 // Intentionally partial reference: foreign original tones preserved elsewhere, so unlock only this sandbox project before reviewed manual plane edits.
 await call('style.update',{patch:{locked:false}})
 const d=await call('asset.duplicate',{assetId:baseId,name:'Reviewed local wing planes'}),id=d.result.assetId
 const steps=strokes.map(s=>({tool:'draw.stroke',args:{assetId:id,layerId:layer.id,kind:'line',inkMode:'alpha-lock',color:colors[s.tone],points:[s.from,s.to]}}))
 const q=await call('workflow.preview',{steps,expectedVersion:d.version})
 assert.ok(q.result.reviewToken,q.result.validation.errors.join(';'));assert.equal((await call('render.preview',{assetId:id})).result.data,base)
 const b=decode(Buffer.from(base,'base64')),o=decode(Buffer.from(orig,'base64')),after=decode(Buffer.from(q.result.data,'base64'))
 let changed=0,origChanged=0,changedOutside=0
 for(let i=0;i<after.data.length;i+=4){
  assert.equal(after.data[i+3],o.data[i+3])
  if(!after.data.subarray(i,i+4).equals(b.data.subarray(i,i+4))){changed++;if(!mask.data[i+3])changedOutside++}
  if(!after.data.subarray(i,i+4).equals(o.data.subarray(i,i+4))){origChanged++;assert.ok(mask.data[i+3])}
 }
 assert.equal(changedOutside,0);assert.equal((await call('render.preview',{assetId:a.id})).result.data,orig)
 put('angel-manual-preview.png',Buffer.from(q.result.data,'base64'))
 let archiveExact=false,undoExact=false
 if(process.argv.includes('--save')){
  const done=await call('workflow.batch',{steps,reviewToken:q.result.reviewToken,expectedVersion:d.version})
  const final=(await call('render.preview',{assetId:id})).result.data;assert.equal(final,q.result.data)
  assert.equal((await call('render.preview',{assetId:baseId})).result.data,base)
  const zip=(await call('editable_asset.export',{assetId:id})).result.data;assert.equal((await call('editable_asset.preview',{data:zip})).result.data,final);archiveExact=true
  put('angel-manual-reviewed.sfasset.zip',Buffer.from(zip,'base64'))
  await call('history.undo');assert.equal((await call('render.preview',{assetId:id})).result.data,base);undoExact=true
 }
 put('angel-manual-metrics.json',JSON.stringify({changedBaseline:changed,changedOriginal:origChanged,changedOutside,alphaExact:true,sourceExact:true,baseExact:true,previewReadOnly:true,archiveExact,undoExact,strokeCount:steps.length,workflowQA:q.result.validation},null,2))
 console.log('manual changed',changed,'orig',origChanged,'outside',changedOutside,q.result.validation)
}finally{app.close()}
