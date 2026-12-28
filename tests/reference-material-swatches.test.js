import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {bitmap,decode,png,set,region} from '../core/raster.js'
import {materialPreviewArgs,parseReviewedSwatches} from '../public/reference-material-panel.js'
const swatches=[{material:'bark',colors:['#805237','#282127']},{material:'snow',colors:['#dce1d6','#282127']},{material:'wood',colors:['#cb9562','#805237']}]
test('reviewed source colors: exclusive selected pixels, shared across unselected materials, unknown and partially transparent retained, exact duplicate and Undo',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const art=bitmap(16,16)
 const colors=[[128,82,55,255],[40,33,39,255],[220,225,214,255],[203,149,98,255],[99,99,99,255],[220,225,214,128]]
 for(let y=2;y<10;y++)for(let x=2;x<14;x++)set(art,x,y,colors[(x-2)%6])
 const src=call('image.import',{name:'Native evidence',png:png(art).toString('base64')}).result.asset
 const args={assetId:src.id,layerId:src.layers[0].id,method:'reviewed-swatches',materials:['bark','snow','wood'],swatches,expectedVersion:call('workspace.inspect').version}
 const p=call('reference_material.preview',args).result
 assert.equal(p.status,'ready')
 assert.equal(p.counts.classifiedPixels,32);assert.equal(p.counts.abstainedSharedPixels,32);assert.equal(p.counts.abstainedUncertainPixels,16);assert.equal(p.counts.unsafePixels,16);assert.equal(p.counts.residualPixels,64)
 assert.deepEqual(p.groups.map(g=>[g.material,g.pixels]),[['snow',16],['wood',16]])
 const sheet=decode(Buffer.from(p.data,'base64'));const rem=p.layout.cells[1];let residual=region(sheet,rem.x,rem.y,rem.width,rem.height)
 for(let i=0;i<art.data.length;i+=4)if(art.data[i+3]&&art.data.readUInt32BE(i)!==0xdce1d6ff&&art.data.readUInt32BE(i)!==0xcb9562ff)assert.equal(residual.data.readUInt32BE(i),art.data.readUInt32BE(i))
 assert.equal(e.call('reference_material.apply',{...args,fingerprint:p.fingerprint,approved:true,swatches:[...swatches].reverse()}).error.code,'CONFLICT')
 assert.equal(e.call('reference_material.preview',{...args,method:'appearance-v2'}).ok,false)
 assert.equal(e.call('reference_material.preview',{...args,swatches:swatches.slice(0,2)}).ok,false)
 const only=call('reference_material.preview',{...args,materials:['bark','snow']}).result
 assert.equal(only.canApply,false);assert.equal(only.counts.abstainedSharedPixels,32);assert.equal(only.counts.excludedMaterialsPixels,16)
 const r=call('reference_material.apply',{...args,fingerprint:p.fingerprint,approved:true})
 assert.equal(r.version,args.expectedVersion+1)
 assert.equal(call('render.preview',{assetId:r.result.assetId}).result.data,png(art).toString('base64'))
 assert.deepEqual(call('asset.inspect',{assetId:src.id}).result.asset,src)
 call('history.undo');assert.equal(e.call('asset.inspect',{assetId:r.result.assetId}).ok,false)
 assert.equal(call('render.preview',{assetId:src.id}).result.data,png(art).toString('base64'))
})
test('reviewed color UI parser does not infer role or need trained examples',()=>{
 const eligibility={reviewedVersion:3,supportedMaterials:['bark','wood','snow']}
 const r=materialPreviewArgs({assetId:'a',layerId:'b',eligibility,optIn:true,method:'reviewed-swatches',swatches:'bark #805237 #282127\nsnow #dce1d6, #282127'})
 assert.equal(r.method,'reviewed-swatches');assert.deepEqual(r.materials,['bark','snow'])
 assert.throws(()=>parseReviewedSwatches('bark #xyz\nsnow #123456',eligibility.supportedMaterials))
 assert.throws(()=>parseReviewedSwatches('bark #123456\nbark #223344',eligibility.supportedMaterials))
})
