import {studio} from '../../sdk.js'
import {decode,png,resize} from '../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,dir)),put=(n,b)=>writeFileSync(new URL(n,dir),b)
const app=studio({database:':memory:'}),call=app.call.bind(app)
try{
 await call('style.update',{patch:{locked:false}})
 const a=(await call('image.import',{name:'CC0 ornamental sarcophagus',png:read('sarcophagus-sealed.png').toString('base64')})).result.asset
 const before=(await call('render.preview',{assetId:a.id})).result.data,raw=decode(Buffer.from(before,'base64'))
 const version=(await call('workspace.inspect')).version
 // This explicit invalid rectangle spans ornament, curved silhouette and transparent background: not a planar subject.
 const bad={assetId:a.id,layerId:a.layers[0].id,planar:true,source:[[4,0],[28,0],[4,32]],output:{width:24,height:32},expectedVersion:version};let refusal
 try{await call('reference_rectify.preview',bad);assert.fail('should not accept nonopaque bounding rectangle')}catch(e){refusal=e.message;assert.match(refusal,/opaque|isolated|visible/i)}
 assert.equal((await call('workspace.inspect')).version,version)
 // Explicit reviewed yellow ochre pixels only; gray mask, black outer lines remain unchanged.
 const colors=[...new Set(Array.from({length:raw.w*raw.h},(_,i)=>raw.data.subarray(i*4,i*4+4)).filter(([r,g,b,a])=>a===255&&r>g&&g>b&&r-b>=24).map(v=>'#'+v.subarray(0,3).toString('hex')))]
 const req={assetId:a.id,layerIds:[a.layers[0].id],colors},p=(await call('material_masks.preview',req)).result,mask=decode(Buffer.from(p.mask,'base64'))
 let selected=0,foreign=0,missing=0;for(let i=0;i<raw.data.length;i+=4){let [r,g,b,alpha]=raw.data.subarray(i,i+4),eligible=alpha===255&&r>g&&g>b&&r-b>=24;if(mask.data[i+3]){selected++;if(!eligible)foreign++}else if(eligible)missing++}
 assert.equal(foreign,0);assert.equal(missing,0);assert.equal(selected,p.selectedPixels)
 await call('material_masks.save',{...req,name:'Reviewed yellow-ochre visible scope',fingerprint:p.fingerprint,expectedVersion:version});assert.equal(before,(await call('render.preview',{assetId:a.id})).result.data)
 const b=Buffer.from(p.data,'base64');put('sarcophagus-overlay-1x.png',b);put('sarcophagus-overlay-4x.png',png(resize(decode(b),128,128)));put('sarcophagus-mask.png',Buffer.from(p.mask,'base64'))
 put('sarcophagus-proof.json',JSON.stringify({refusedRectangle:bad.source,refusal,colors,selected,foreign,missing,sourceUnchanged:true,notes:'Human review: raised ornament, curved face, gray and ochre details. No legitimate flat whole face; exact scope only, not semantic gold segmentation.'},null,2));console.log({selected,colors:colors.length,refusal})
}finally{app.close()}
