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
const get=n=>{for(const source of [dir,fixtures,reviewed]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const palette=['#342a32','#503c42','#694936','#896047','#b47b52','#d9a36a','#eac58a','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d','#79a15a','#a9bc72','#633e49','#94534d','#bd7459','#de9b70','#31535a','#47777c','#70a2a0','#a4c7b8','#b18b52','#e0b969','#f1d79a']
const water={'#006060':'#31535a','#008080':'#31535a','#00a0a0':'#47777c','#00c0c0':'#70a2a0','#00e0e0':'#70a2a0','#00ffff':'#a4c7b8','#70e0e0':'#a4c7b8','#80ffff':'#a4c7b8','#90c0c0':'#70a2a0','#c0ffff':'#a4c7b8','#ffffff':'#f1d79a'}
const ink={'#000000':'#342a32','#101010':'#342a32','#202020':'#503c42'}
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
try{
 await call('style.update',{patch:{palette,locked:true}})
 const data=get('fountain-manual-candidate.sfasset.zip').toString('base64'),p=await call('editable_asset.preview',{data}),r=await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
 const a=r.result.asset,baseline=(await call('render.preview',{assetId:a.id})).result.data
 const residual=a.layers.find(l=>l.name!=='Reviewed masonry');assert.ok(residual)
 const d=await call('asset.duplicate',{assetId:a.id,name:'Reviewed Willow water and ink'}),id=d.result.assetId
 const steps=[]
 for(const mapping of [water,ink]){
  steps.push({tool:'selection.create_mask',args:{assetId:id,mode:'rectangle',x:0,y:0,width:32,height:32}})
  steps.push({tool:'selection.keep_colors',args:{assetId:id,layerId:residual.id,colors:Object.keys(mapping)}})
  steps.push({tool:'palette.map_layers',args:{assetId:id,layerIds:[residual.id],mapping:Object.entries(mapping).map(([from,to])=>({from,to})),selectionOnly:true,respectProtectedRegions:true}})
 }
 steps.push({tool:'selection.create_mask',args:{assetId:id,mode:'clear'}})
 const preview=await call('workflow.preview',{steps,expectedVersion:d.version}),q=preview.result
 assert.equal((await call('render.preview',{assetId:id})).result.data,baseline)
 const src=decode(Buffer.from(baseline,'base64')),out=decode(Buffer.from(q.data,'base64')),stone=decode(get('fountain-stone-mask.png'))
 let changed=0,waterChanged=0,inkChanged=0,outside=0
 for(let i=0;i<out.data.length;i+=4){
 const orig=src.data.subarray(i,i+4),next=out.data.subarray(i,i+4)
 assert.equal(orig[3],next[3]);if(next[3]&&!palette.includes('#'+next.subarray(0,3).toString('hex')))outside++
 if(!orig.equals(next)){
  changed++;assert.equal(stone.data[i+3],0)
  const c='#'+orig.subarray(0,3).toString('hex'),target='#'+next.subarray(0,3).toString('hex')
  if(water[c]){assert.equal(water[c],target);waterChanged++}
  else {assert.equal(ink[c],target);inkChanged++}
 }
 }
 assert.equal(waterChanged,211);assert.equal(inkChanged,134);assert.equal(outside,0)
 assert.ok(q.reviewToken,q.validation.errors.join(';'))
 put('fountain-water-ink-highlight-preview.png',Buffer.from(q.data,'base64'))
 let archiveExact=false,projectExact=false
 if(process.argv.includes('--save')){
 const done=await call('workflow.batch',{steps,reviewToken:q.reviewToken,expectedVersion:d.version})
 const final=(await call('render.preview',{assetId:id})).result.data
 assert.equal(final,q.data);assert.equal((await call('render.preview',{assetId:a.id})).result.data,baseline)
 const zip=(await call('editable_asset.export',{assetId:id})).result.data;assert.equal((await call('editable_asset.preview',{data:zip})).result.data,final)
 put('fountain-water-ink-highlight-final.sfasset.zip',Buffer.from(zip,'base64'));archiveExact=true
 const project=(await call('project.export_file')).result.data;put('fountain-water-ink-highlight-project.spriteforge',Buffer.from(project,'base64'))
 const reopened=(await call('project.import_file',{data:project})).result.id
 assert.equal((await call('render.preview',{projectId:reopened,assetId:id})).result.data,final);projectExact=true
 }
 put('fountain-water-ink-highlight-metrics.json',JSON.stringify({changed,waterChanged,inkChanged,outside,water,ink,alphaExact:true,sourceExact:true,stoneExact:true,previewReadOnly:true,archiveExact,projectExact,workflowValidation:q.validation},null,2))
 console.log('water',waterChanged,'ink',inkChanged,'palette outside',outside,q.validation)
}finally{app.close()}
