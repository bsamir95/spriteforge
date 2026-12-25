import test from 'node:test'
import assert from 'node:assert/strict'
import {isReferenceGuideAsset} from '../public/reference-guide-target.js'

const raster=(id,source,rest={})=>({id,source,category:'Props',frames:[{}],layers:[{}],...rest})
test('Reference Quick Start admits real imports/reviewed outputs, independent of mutable category',()=>{
  for(const source of [
    'Prepared reference PNG','Prepared reference JPEG','Import','Exact pixel grid recovery',
    'Reviewed approximate pixel grid recovery','Visible surface rectification','Visible face assembly',
  ])assert.equal(isReferenceGuideAsset(raster(source,source)),true,source)
  assert.equal(isReferenceGuideAsset(raster('sample','Sample artwork',{category:'Imported'})),false)
  const source=raster('source','Prepared reference PNG',{category:'Imported'})
  const copy=raster('copy','Duplicate',{references:['source']})
  const copy2=raster('copy2','Duplicate',{category:'Other',references:['copy']})
  assert.equal(isReferenceGuideAsset(copy2,[source,copy,copy2]),true)
  assert.equal(isReferenceGuideAsset(copy2,[copy2]),false)
  const cycle=raster('cycle','Duplicate',{references:['cycle']})
  assert.equal(isReferenceGuideAsset(cycle,[cycle]),false)
})
test('Reference Quick Start does not route maps, animation, skeletal, vector-only or empty sprites into the static reference flow',()=>{
  for(const rest of [{grid:['0']},{frames:[{},{}]},{skeleton:{}},{sceneStage:{}},{layers:[{vector:{}}]},{layers:[]},{tileset:{}},{directionSet:{}},{styleFamily:{}}])
    assert.equal(isReferenceGuideAsset(raster('not-static','Import',rest)),false,JSON.stringify(rest))
  assert.equal(isReferenceGuideAsset(undefined),false)
  // A genuine native multilayer face assembly remains exportable even when
  // the active raster is not editable (e.g. layer lock; edit separately gated).
  assert.equal(isReferenceGuideAsset(raster('faces','Visible face assembly',{layers:[{locked:true},{locked:false}]})),true)
})
