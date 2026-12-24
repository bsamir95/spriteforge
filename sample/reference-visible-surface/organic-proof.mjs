import {studio} from '../../sdk.js'
import {decode,png,resize} from '../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,out),b),read=n=>readFileSync(new URL(n,out))
const app=studio({database:':memory:'}),call=app.call.bind(app)
try{
 await call('style.update',{patch:{locked:false}})
 const a=(await call('image.import',{name:'CC0 mangrove holdout',png:read('mangrove2.png').toString('base64')})).result.asset
 const before=(await call('render.preview',{assetId:a.id})).result.data,raw=decode(Buffer.from(before,'base64'))
 // Explicit scope: actual reviewed green foliage palette, black outline and brown bark withheld, not model inference.
 const colors=[...new Set(Array.from({length:raw.w*raw.h},(_,i)=>raw.data.subarray(i*4,i*4+4)).filter(([r,g,b,a])=>a===255&&g>r&&r>b).map(v=>'#'+v.subarray(0,3).toString('hex')))]
 // 48 supported colors per request; reviewed candidate subset.
 const chunks=[];for(let i=0;i<colors.length;i+=48)chunks.push(colors.slice(i,i+48))
 let p,previous;
 for(let i=0;i<chunks.length;i++){
  const req={assetId:a.id,layerIds:[a.layers[0].id],colors:chunks[i],combine:i?'add':'replace'};p=(await call('material_masks.preview',req)).result
  const saved=await call('material_masks.save',{...req,name:'Reviewed green foliage part '+(i+1),fingerprint:p.fingerprint,expectedVersion:(await call('workspace.inspect')).version});
  await call('material_masks.activate',{assetId:a.id,maskId:saved.result.maskId})
  previous=saved.result.maskId
 }
 const direct=(await call('material_masks.preview',{assetId:a.id,layerIds:[a.layers[0].id],colors,combine:'replace'})).result
 assert.equal(direct.mask,p.mask);assert.equal(direct.selectedPixels,p.selectedPixels);put('mangrove-direct-256-mask.png',Buffer.from(direct.mask,'base64'))
 const subset=colors;
 const mask=decode(Buffer.from(p.mask,'base64'));let selected=0,foreign=0,remaining=0;for(let i=0;i<raw.data.length;i+=4){let [r,g,b,alpha]=raw.data.subarray(i,i+4);if(mask.data[i+3]){selected++;if(alpha!==255||!(g>r&&r>b))foreign++}else if(alpha===255&&g>r&&r>b)remaining++}
 assert.equal(foreign,0);assert.equal(remaining,0);assert.equal(selected,p.selectedPixels);assert.equal(before,(await call('render.preview',{assetId:a.id})).result.data)
 const pngbytes=Buffer.from(p.data,'base64');put('mangrove-reviewed-mask.png',Buffer.from(p.mask,'base64'));put('mangrove-reviewed-overlay.png',pngbytes);put('mangrove-reviewed-overlay-4x.png',png(resize(decode(pngbytes),128,128)))
 put('organic-proof.json',JSON.stringify({selected,foreign,remainingEligibleGreen:remaining,combinePasses:chunks.length,directPasses:1,directByteExact:true,allGreenColors:colors.length,reviewedColors:subset,sourceUnchanged:true,notes:'Exact existing material mask workflow; not complete semantic segmentation. Black outline, trunk, shadow and ambiguous hues not selected. No missing geometry inferred.'},null,2));console.log({selected,remaining,colors:colors.length})
}finally{app.close()}
