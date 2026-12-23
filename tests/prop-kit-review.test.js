import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'

test('prop kit diagnostic measures opaque visible tile scale, flags metadata/palette and never mutates',t=>{
 const engine=new Engine(':memory:');t.after(()=>engine.store.db.close())
 const call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=call('project.create',{name:'Scale and palette check'}).result.id
 const invoke=(tool,args={})=>call(tool,{projectId,...args})
 invoke('style.update',{patch:{palette:['#58804D','#342A32'],locked:false,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const add=(name,w,h,points,color)=>{
  const a=invoke('asset.create',{name,width:w,height:h}).result.asset
  invoke('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'rectangle',filled:true,color,points})
  return a
 }
 const tree=add('Tree',64,80,[[10,4],[45,69]],'#58804d')
 const stone=add('stone',40,32,[[8,6],[31,24]],'#aa7733')
 // Translucent ground shadow must not inflate height/width.
 const shadow=invoke('layer.create',{assetId:tree.id,name:'Shadow'}).result.layerId
 invoke('draw.stroke',{assetId:tree.id,layerId:shadow,kind:'rectangle',filled:true,color:'#342A32',points:[[3,70],[51,76]]})
 invoke('layer.update',{assetId:tree.id,layerId:shadow,patch:{opacity:.35}})
 invoke('asset.update',{assetId:stone.id,patch:{worldScale:16,pixelScale:2}})
 const before=invoke('project.export_file').version
 const review=invoke('quality.review_prop_kit',{items:[{assetId:tree.id,heightTiles:[2,3]},{assetId:stone.id,widthTiles:[1,2]}]})
 assert.equal(review.version,before)
 assert.equal(review.result.validation.status,'Warning')
 assert.equal(review.result.validation.visual,'Human Review Required')
 assert.deepEqual(review.result.items[0].opaqueBounds,{x:10,y:4,width:36,height:66})
 assert.deepEqual(review.result.items[0].visibleTiles,{width:1.125,height:2.063})
 assert.equal(review.result.items[0].partialAlphaPixels,343)
 assert.equal(review.result.items[0].outsidePalettePixels,0)
 assert.ok(review.result.items[1].issues.includes('Visible width outside requested tile range'))
 assert.ok(review.result.items[1].issues.includes('worldScale differs from project'))
 assert.equal(review.result.items[1].outsidePalettePixels,24*19)
 assert.equal(invoke('project.export_file').version,before)
 const repeat=invoke('quality.review_prop_kit',{items:[{assetId:tree.id,heightTiles:[2,3]}]})
 assert.equal(repeat.result.validation.status,'Passed')
 const bad=engine.call('quality.review_prop_kit',{projectId,items:[{assetId:tree.id},{assetId:tree.id}]})
 assert.equal(bad.ok,false)
 assert.equal(invoke('project.export_file').version,before)
})
