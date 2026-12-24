import {studio} from '../../sdk.js'
import {decode,bitmap,png,blit,resize} from '../../core/raster.js'
import {oklab,rgbNumber} from '../../core/adaptive-palette.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,dir),b)
const app=studio({database:':memory:'})
try {
 const base=readFileSync('sample/asset-production-pro/pilot2/willow-market.spriteforge'),projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const run=async(t,o={})=>{const r=await app.call(t,{...o,projectId});assert.ok(r.ok,r.error?.message);return r},go=async(t,o={})=>(await run(t,o)).result,v=async()=> (await run('workspace.inspect')).version
 const original=readFileSync(new URL('../reference-visible-surface/sarcophagus-sealed.png',dir)),verified=JSON.parse(readFileSync(new URL('../reference-visible-surface/sarcophagus-proof.json',dir)))
 const asset=(await go('image.import',{name:'CC0 ornamental sarcophagus',png:original.toString('base64')})).asset,assetId=asset.id,layerId=asset.layers[0].id
 const before=(await go('render.preview',{assetId})).data,source=decode(Buffer.from(before,'base64'))
 const recipe={assetId,layerIds:[layerId],colors:verified.colors},maskPreview=await go('material_masks.preview',recipe)
 const mask=decode(Buffer.from(maskPreview.mask,'base64')),reviewed=decode(readFileSync(new URL('../reference-visible-surface/sarcophagus-mask.png',dir)))
 assert.deepEqual(mask,reviewed);assert.equal(maskPreview.selectedPixels,292)
 const saved=await go('material_masks.save',{...recipe,name:'Reviewed ochre detail',fingerprint:maskPreview.fingerprint,expectedVersion:await v()})
 await go('material_masks.activate',{assetId,maskId:saved.maskId})
 const splitReq={assetId,layerId,name:'Ochre detail',expectedVersion:await v()}
 const splitPrev=await go('reference_component.preview',splitReq),split=await go('reference_component.apply',{...splitReq,fingerprint:splitPrev.fingerprint})
 assert.equal((await go('render.preview',{assetId:split.assetId})).data,before)
 const style=(await go('style_profile.export')).profile
 const detail=['#342a32','#694936','#896047','#b18b52','#d9a36a','#e0b969','#eac58a','#f1d79a']
 const ramp=[detail[1],detail[3],detail[5],detail[7]]
 assert.ok(detail.every(c=>style.style.palette.includes(c)))
 assert.ok(detail.every((c,i)=>!i||oklab(rgbNumber(c))[0]>oklab(rgbNumber(detail[i-1]))[0]))
 // The operator assigns metal role as a color ramp only (no claim about actual material).
 await go('style.update',{patch:{materials:{...style.style.materials,metal:ramp}}})
 const request={assetId:split.assetId,parts:[{layerId:split.layerId,projectMaterial:'metal',mode:'relative-lightness',detailPalette:detail}],expectedVersion:await v()}
 const old=await go('reference_style.adapt_preview',request); request.parts[0].preserveContacts=true;const preview=await go('reference_style.adapt_preview',request)
 const applied=await go('reference_style.adapt_apply',{...request,approved:true,fingerprint:preview.fingerprint})
 const after=(await go('render.preview',{assetId:applied.assetId})).data
 assert.equal(after,preview.after)
 const result=decode(Buffer.from(after,'base64')),colors=new Set();let changed=0,unselected=0
 for(let i=0;i<source.data.length;i+=4){
  assert.equal(source.data[i+3],result.data[i+3])
  if(!mask.data[i+3]){assert.deepEqual(source.data.subarray(i,i+4),result.data.subarray(i,i+4));unselected++}
  else {const c='#'+result.data.subarray(i,i+3).toString('hex');assert.ok(detail.includes(c));colors.add(c);if(!source.data.subarray(i,i+4).equals(result.data.subarray(i,i+4)))changed++}
 }
 assert.equal((await go('render.preview',{assetId})).data,before);assert.equal((await go('render.preview',{assetId:split.assetId})).data,before)
 const board=bitmap(104,32);blit(board,source,0,0);blit(board,decode(Buffer.from(old.after,'base64')),36,0);blit(board,result,72,0)
 put('sarcophagus-same-ramp-contact-1x.png',png(board));put('sarcophagus-same-ramp-contact-4x.png',png(resize(board,416,128)));put('sarcophagus-same-ramp-contact-after.png',png(result))
 const proof={oldCollapsed:old.collapsedEdges.count,oldReversed:old.reversedEdges.count,contactContrast:preview.parts[0].contactContrast,exactMaskPixels:292,changed,unselectedExactPixels:unselected,alphaExact:true,sourceUnchanged:true,splitUnchanged:true,allPaletteColorsInWillow:true,usedColors:[...colors],selectedSourceColors:verified.colors,requestedTargetColors:detail,detailContrast:preview.parts[0].detailContrast,wholeImageCollapsedEdges:preview.collapsedEdges.count,wholeImageReversedEdges:preview.reversedEdges.count,mapping:preview.parts[0].mappingSummary}
 put('sarcophagus-same-ramp-contact-proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(proof,null,2))
}finally{app.close()}
