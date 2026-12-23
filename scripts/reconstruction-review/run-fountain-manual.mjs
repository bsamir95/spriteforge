import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fixtures=new URL('../../sample/reconstruction-holdouts/',import.meta.url)
const reviewed=new URL('reviewed/',fixtures)
const output=resolve(process.argv[2]||'reconstruction-review-output');mkdirSync(output,{recursive:true})
const dir=pathToFileURL(output+'/')
const get=n=>{if(n==='frozen-sources.json')return readFileSync(new URL('sources.json',fixtures));for(const source of [dir,fixtures,reviewed]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
const colors={a:'#51505b',b:'#6b6870',c:'#8a8580',d:'#ada49a'}
const palette=['#342a32','#503c42','#694936','#896047','#b47b52','#d9a36a','#eac58a','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d','#79a15a','#a9bc72','#633e49','#94534d','#bd7459','#de9b70','#31535a','#47777c','#70a2a0','#a4c7b8','#b18b52','#e0b969','#f1d79a']
const mask=decode(get('fountain-stone-mask.png')),orig=decode(get('fountain.png'))
const all=JSON.parse(get('fountain-manual-strokes.json'))
try{
 await call('style.update',{patch:{palette,materials:{stone:Object.values(colors)},locked:true}})
 const data=get('fountain-role-reviewed.sfasset.zip').toString('base64'),p=await call('editable_asset.preview',{data}),r=await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
 const a=r.result.asset,original=(await call('render.preview',{assetId:a.id})).result.data,layer=a.layers.find(l=>l.name==='Reviewed masonry')
 assert.ok(layer)
 const args={assetId:a.id,parts:[{layerId:layer.id,projectMaterial:'stone'}],expectedVersion:r.version}
 const s=await call('reference_style.adapt_preview',args),d=await call('reference_style.adapt_apply',{...args,fingerprint:s.result.fingerprint,approved:true,name:'Masonry 4-tone base'})
 const baseId=d.result.assetId,base=(await call('render.preview',{assetId:baseId})).result.data
 assert.deepEqual(decode(Buffer.from(base,'base64')).data,decode(get('fountain-four-tone.png')).data)
 await call('style.update',{patch:{locked:false}}) // intentional partial reference; selected stone colors remain from exact Willow ramp
 const dup=await call('asset.duplicate',{assetId:baseId,name:'Manual carved stone reviewed finish'})
 const id=dup.result.assetId,steps=all.map(x=>({tool:'draw.stroke',args:{assetId:id,layerId:layer.id,kind:'line',inkMode:'alpha-lock',color:colors[x.tone],points:[x.from,x.to]}}))
 const wf=await call('workflow.preview',{steps,expectedVersion:dup.version})
 put('fountain-manual-preview.png',Buffer.from(wf.result.data,'base64'))
 assert.equal((await call('render.preview',{assetId:id})).result.data,base)
 console.log('workflow preview QA',wf.result.validation)
 if(!wf.result.reviewToken){console.log('Do not commit: review token absent');returnIfFailed()}
 function returnIfFailed(){throw new Error('Preview did not pass technical QA')}
 const done=await call('workflow.batch',{steps,reviewToken:wf.result.reviewToken,expectedVersion:dup.version})
 const final=(await call('render.preview',{assetId:id})).result.data
 assert.equal(final,wf.result.data)
 const originalRaster=decode(Buffer.from(original,'base64')),baseRaster=decode(Buffer.from(base,'base64')),finalRaster=decode(Buffer.from(final,'base64'))
 let changed=0,originalChanged=0,changedOutside=0
 for(let i=0;i<finalRaster.data.length;i+=4){
  assert.equal(finalRaster.data[i+3],orig.data[i+3]);if(!finalRaster.data.subarray(i,i+4).equals(baseRaster.data.subarray(i,i+4))){changed++;if(!mask.data[i+3])changedOutside++}
  if(!finalRaster.data.subarray(i,i+4).equals(orig.data.subarray(i,i+4))){originalChanged++;assert.ok(mask.data[i+3])}
 }
 assert.equal(changedOutside,0);assert.equal((await call('render.preview',{assetId:a.id})).result.data,original)
 assert.equal((await call('render.preview',{assetId:baseId})).result.data,base)
 const zip=(await call('editable_asset.export',{assetId:id})).result.data;assert.equal((await call('editable_asset.preview',{data:zip})).result.data,final)
 put('fountain-manual-candidate.sfasset.zip',Buffer.from(zip,'base64'));put('fountain-manual-candidate.png',Buffer.from(final,'base64'))
 await call('history.undo');assert.equal((await call('render.preview',{assetId:id})).result.data,base)
 put('fountain-manual-metrics.json',JSON.stringify({strokeCount:steps.length,changed,originalChanged,changedOutside,alphaExact:true,sourceExact:true,baseExact:true,archiveExact:true,undoExact:true,workflowQA:wf.result.validation},null,2))
 console.log('manual changed baseline',changed,'original',originalChanged,'outside',changedOutside)
}finally{app.close()}
