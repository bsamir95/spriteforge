import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {projectGroundShadow} from '../core/ground-shadow.js'
import {bitmap,decode,get,set,blit} from '../core/raster.js'

const shape=()=>{const b=bitmap(82,32);for(let y=9;y<22;y++)for(let x=4;x<78;x++)set(b,x,y,[112,84,47,255]);return b}
const options={sourceAnchor:[41,23],height:5,profile:'low-profile',light:'top-left',color:'#282127',opacity:70}
test('ground-profile cast length is authored, deterministic and bounded, unlike source silhouette span',()=>{
 const source=shape(),r=projectGroundShadow(source,options),again=projectGroundShadow(source,options)
 assert.deepEqual(r.shadow.data,again.shadow.data)
 assert.deepEqual(r.metadata.nativeOffset,[-8,-8]);assert.deepEqual(r.metadata.anchor,[49,31])
 assert.ok(r.metadata.shadowBounds[2] <= 78+8+5)
 assert.deepEqual(get(r.after,4+8,9+8),get(source,4,9))
 const reverse=projectGroundShadow(source,{...options,light:'top-right'})
 assert.ok(reverse.metadata.shadowBounds[0]<r.metadata.shadowBounds[0])
 const taller=projectGroundShadow(source,{...options,height:24})
 assert.ok(taller.metadata.shadowBounds[2]-taller.metadata.anchor[0]>r.metadata.shadowBounds[2]-r.metadata.anchor[0])
})
test('ground preview uses all visible layers and creates independent editable companion, anchor and archive exact',t=>{
 const e=new Engine(':memory:'),fresh=new Engine(':memory:');t.after(()=>{e.store.db.close();fresh.store.db.close()})
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const {assetId,asset}=run('asset.create',{name:'Ground log',width:82,height:32}).result,layerId=asset.layers[0].id
 run('canvas.write_region',{assetId,layerId,x:0,y:0,width:82,height:32,rgba:shape().data.toString('base64')})
 const second=run('layer.create',{assetId,name:'Broken branch'}).result.layerId
 run('draw.set_pixel',{assetId,layerId:second,x:79,y:7,color:'#282127'})
 const state=()=>e.store.load('woodland').p, original=structuredClone(state().assets[assetId]),source=e.store.render(original)
 const request={assetId,layerId,effect:{type:'ground-shadow',...options}}
 const preview=run('pixel_effect.preview',request),metadata=preview.result.groundShadow
 assert.deepEqual(state().assets[assetId],original)
 assert.equal(metadata.sourcePixelCount,74*13+1)
 assert.match(e.call('pixel_effect.apply',request).error.message,/Preview/)
 const comp=run('pixel_effect.apply',{...request,expectedVersion:preview.version}).result,companion=state().assets[comp.assetId]
 assert.equal(companion.layers.length,1);assert.equal(companion.references[0],assetId)
 assert.deepEqual(companion.anchor.map((v,i)=>Math.round(v*[companion.width,companion.height][i])),metadata.anchor)
 assert.deepEqual(state().assets[assetId],original)
 const composed=blit({w:companion.width,h:companion.height,data:Buffer.from(e.store.render(companion).data)},source,-metadata.nativeOffset[0],-metadata.nativeOffset[1])
 assert.deepEqual(composed.data,decode(Buffer.from(preview.result.after,'base64')).data)
 assert.equal(e.call('pixel_effect.apply',{...request,expectedVersion:preview.version}).error.code,'CONFLICT')
 const exported=run('project.export_file').result.data,imp=fresh.call('project.import_file',{data:exported});assert.ok(imp.ok,imp.error?.message)
 const p=fresh.store.load(imp.result.id).p;assert.deepEqual(fresh.store.render(p.assets[comp.assetId]).data,e.store.render(companion).data)
 assert.deepEqual(fresh.store.render(p.assets[assetId]).data,source.data)
})
test('ground shadow rejects invalid anchor, translucent artwork and locked color without edits',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
 const {assetId,asset}=run('asset.create',{name:'Small log',width:10,height:10}),layerId=asset.layers[0].id
 run('draw.set_pixel',{assetId,layerId,x:5,y:5,color:'#282127'})
 const request={assetId,layerId,effect:{type:'ground-shadow',...options,sourceAnchor:[5,9]}}
 assert.match(e.call('pixel_effect.preview',{...request,effect:{...request.effect,sourceAnchor:[11,9]}}).error.message,/anchor/)
 run('layer.update',{assetId,layerId,patch:{opacity:.5}})
 assert.match(e.call('pixel_effect.preview',request).error.message,/opaque/)
 run('layer.update',{assetId,layerId,patch:{opacity:1}})
 run('style.update',{patch:{locked:true,palette:['#ffffff']}})
 assert.match(e.call('pixel_effect.preview',request).error.message,/locked/)
})
