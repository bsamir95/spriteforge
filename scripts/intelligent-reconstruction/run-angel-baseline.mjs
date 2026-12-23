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
const m=JSON.parse(get('frozen-source.json')),orig=decode(get('angel.png')),mask=decode(get('angel-right-wing-mask.png'))
const palette=['#342a32','#503c42','#694936','#896047','#b47b52','#d9a36a','#eac58a','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d','#79a15a','#a9bc72','#633e49','#94534d','#bd7459','#de9b70','#31535a','#47777c','#70a2a0','#a4c7b8','#b18b52','#e0b969','#f1d79a']
const ramp=['#51505b','#8a8580','#ada49a','#d1c5b0']
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
try{
 const imp=await call('image.import',{name:'CC0 angel statue',png:get('angel.png').toString('base64'),provenance:m.sourceURL,license:m.license}),a=imp.result.asset
 const source=(await call('render.preview',{assetId:a.id})).result.data,rendered=decode(Buffer.from(source,'base64'));let hiddenRGBNormalized=0;for(let i=0;i<orig.data.length;i+=4){assert.equal(orig.data[i+3],rendered.data[i+3]);if(orig.data[i+3])assert.deepEqual(orig.data.subarray(i,i+4),rendered.data.subarray(i,i+4));else if(!orig.data.subarray(i,i+4).equals(rendered.data.subarray(i,i+4)))hiddenRGBNormalized++}
 await call('style.update',{patch:{palette,materials:{stone:ramp},locked:true}})
 let first=true;const rows=m.maskReview.userExplicitRowsXYExclusive
 for(const [y,[x,x1]] of Object.entries(rows)){
  await call('selection.create_mask',{assetId:a.id,mode:'rectangle',combine:first?'replace':'add',x,y:Number(y),width:x1-x,height:1});first=false
 }
 const args={assetId:a.id,layerId:a.layers[0].id,colors:m.maskReview.swatches.map(c=>'#'+c)}
 const q=await call('selection.keep_colors_preview',args)
 assert.equal(q.result.matched,93);assert.deepEqual(decode(Buffer.from(q.result.data,'base64')).data,mask.data)
 const sel=await call('selection.keep_colors',args)
 const splitArgs={assetId:a.id,layerId:a.layers[0].id,name:'Reviewed right wing stone',expectedVersion:sel.version}
 const prev=await call('reference_component.preview',splitArgs);assert.equal(prev.result.metrics.selectedPixels,93)
 const sep=await call('reference_component.apply',{...splitArgs,fingerprint:prev.result.fingerprint}),copy=sep.result.assetId
 assert.equal((await call('render.preview',{assetId:copy})).result.data,source)
 const req={assetId:copy,parts:[{layerId:sep.result.layerId,projectMaterial:'stone'}],expectedVersion:sep.version}
 const preview=(await call('reference_style.adapt_preview',req)).result
 const out=decode(Buffer.from(preview.after,'base64'));let changed=0
 for(let i=0;i<out.data.length;i+=4){assert.equal(out.data[i+3],orig.data[i+3]);if(!out.data.subarray(i,i+4).equals(rendered.data.subarray(i,i+4))){changed++;assert.ok(mask.data[i+3])}}
 assert.equal((await call('render.preview',{assetId:a.id})).result.data,source)
 const zip=(await call('editable_asset.export',{assetId:copy})).result.data
 assert.equal((await call('editable_asset.preview',{data:zip})).result.data,source)
 put('angel-role-reviewed.sfasset.zip',Buffer.from(zip,'base64'));put('angel-four-tone.png',Buffer.from(preview.after,'base64'))
 const {before,after,changedMask,...meta}=preview
 put('angel-baseline-metrics.json',JSON.stringify({sourceExact:true,hiddenRGBNormalized,roleMaskExact:true,alphaExact:true,changedOutside:0,archiveExact:true,changed,meta},null,2))
 console.log('baseline',changed,preview.parts[0].mappingSummary,preview.reversedEdges.count,preview.collapseFraction)
}finally{app.close()}
