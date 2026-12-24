import {studio} from '../../../sdk.js'
import {decode,bitmap,png,blit,resize} from '../../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,folder),b)
const app=studio({database:':memory:'})
try{
 const base=readFileSync('sample/asset-production-pro/pilot2/willow-market.spriteforge'),projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const run=async(t,o={})=>{const r=await app.call(t,{...o,projectId});assert.ok(r.ok,r.error?.message);return r},go=async(t,o={})=>(await run(t,o)).result,v=async()=> (await run('workspace.inspect')).version
 const original=readFileSync('sample/reference-visible-surface/mangrove2.png')
 const a=(await go('image.import',{name:'CC0 unseen mangrove',png:original.toString('base64')})).asset
 const src=(await go('render.preview',{assetId:a.id})).data,source=decode(Buffer.from(src,'base64'))
 const wood=new Set(),excluded=[],counts={}
 for(let y=0;y<source.h;y++)for(let x=0;x<source.w;x++){
 const i=(y*source.w+x)*4,[r,g,b,alpha]=source.data.subarray(i,i+4)
 if(alpha!==255)continue
 const c='#'+source.data.subarray(i,i+3).toString('hex')
 if(r===0&&g===0&&b===0)excluded.push({x,y})
 else if(r>g)wood.add(c)
 counts[c]=(counts[c]||0)+1}
 // Manually reviewed hue class from reference: all warm trunk/branch swatches
 // are eligible except one near-canopy swatch kept unchanged as precaution.
 wood.delete('#3b4220')
 const seg={assetId:a.id,layerId:a.layers[0].id,excluded,parts:[{name:'Warm trunk',seeds:[{x:16,y:23},{x:16,y:19},{x:21,y:26}],allowedColors:[...wood]},{name:'Canopy',seeds:[{x:11,y:8},{x:25,y:10}]}],expectedVersion:await v(),includeContactSheet:true}
 const s=await go('reference_segmentation.preview',seg);assert.ok(s.canApply,JSON.stringify(s.counts))
 put('segmentation.png',Buffer.from(s.contactSheet,'base64'))
 const saved=await go('reference_segmentation.apply',{...seg,approved:true,fingerprint:s.fingerprint})
 assert.equal((await go('render.preview',{assetId:saved.assetId})).data,src)
 const beforeStyle=(await go('style_profile.export')).profile
 const ramp=['#342a32','#503c42','#694936','#896047']
 const detail=['#342a32','#503c42','#694936','#896047','#b47b52']
 assert.ok(detail.every(c=>beforeStyle.style.palette.includes(c)))
 // Explicitly register existing Willow swatches as wood ramp in duplicate only.
 await go('style.update',{patch:{materials:{...beforeStyle.style.materials,wood:ramp}}})
 const part={layerId:saved.parts[0].layerId,projectMaterial:'wood'},recipe={assetId:saved.assetId,parts:[part],expectedVersion:await v()}
 const normal=await go('reference_style.adapt_preview',recipe)
 const enhancedRecipe={...recipe,parts:[{...part,detailPalette:detail}]}
 const enhanced=await go('reference_style.adapt_preview',enhancedRecipe)
 const apply=await go('reference_style.adapt_apply',{...enhancedRecipe,approved:true,fingerprint:enhanced.fingerprint})
 const after=(await go('render.preview',{assetId:apply.assetId})).data
 assert.equal(after,enhanced.after)
 assert.equal((await go('render.preview',{assetId:a.id})).data,src)
 assert.equal((await go('render.preview',{assetId:saved.assetId})).data,src)
 const changed=decode(Buffer.from(after,'base64')),n=decode(Buffer.from(normal.after,'base64'))
 let protectedPixels=0,edited=0,eligible=0
 for(let i=0;i<source.data.length;i+=4){
 assert.equal(changed.data[i+3],source.data[i+3]);const c='#'+source.data.subarray(i,i+3).toString('hex')
 if(!wood.has(c)||source.data[i+3]!==255){assert.deepEqual(changed.data.subarray(i,i+4),source.data.subarray(i,i+4));protectedPixels++}else{eligible++;if(!changed.data.subarray(i,i+4).equals(source.data.subarray(i,i+4)))edited++}}
 const b=bitmap(104,32);blit(b,source,0,0);blit(b,n,36,0);blit(b,changed,72,0)
 put('comparison-1x.png',png(b));put('comparison-8x.png',png(resize(b,832,256)));put('before.png',png(source));put('after.png',png(changed))
 const {after:_,before:__,...review}=enhanced
 const proof={sourceUnchanged:true,segmentedCompositeExact:true,nativeSize:[32,32],alphaExact:true,protectedPixels,eligible,edited,materialRamp:ramp,detailPalette:detail,segmentation:s.counts,normalCollapsedEdges:normal.collapsedEdges.count,detailCollapsedEdges:enhanced.collapsedEdges.count,normalReversedEdges:normal.reversedEdges.count,detailReversedEdges:enhanced.reversedEdges.count,review}
 put('proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify({...proof,review:undefined},null,2))
}finally{app.close()}
