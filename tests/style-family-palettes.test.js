import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, get } from '../core/raster.js'

const data=(name,style)=>({name,style,layers:[{name:'Body',paths:[{id:'body',role:'base',d:'M10 11 H51 V49 H10 Z'}]}]})
const tool=(e,projectId)=>(name,args={})=>{
  const r=e.call(name,{projectId,...args}); assert.ok(r.ok,JSON.stringify(r.error));return r
}
test('shared palettes update all matching styles and caches, round-trip as recipe, and undo in one step',()=>{
  const e=new Engine(':memory:')
  const root=tool(e,'woodland')
  const p1=root('project.create',{name:'Project 1'}).result.id
  const p2=root('project.create',{name:'Project 2'}).result.id
  const A=tool(e,p1),B=tool(e,p2)
  const a=A('style_family.create',data('a','cartoon')).result.assetId
  const b=A('style_family.create',data('b','cartoon')).result.assetId
  const c=B('style_family.create',data('c','cartoon')).result.assetId
  const px=(run,assetId,style='cartoon')=>run('style_family.preview',{assetId,style}).result.data
  const main=(run,assetId)=>run('render.preview',{assetId}).result.data
  const old=px(A,a), flat=px(A,a,'flat')
  assert.equal(old,px(B,c))
  const set=A('style_family.palette_set',{style:'cartoon',colors:{base:'#224477'}})
  assert.equal(set.result.updated,2)
  const next=px(A,a)
  assert.notEqual(next,old)
  assert.equal(px(A,b),next)
  assert.equal(main(A,a),next)
  assert.equal(main(A,b),next)
  assert.equal(px(A,a,'flat'),flat)
  assert.equal(px(B,c),old)
  const recipe=A('style_family.palette_export').result.recipe
  assert.deepEqual(recipe.palettes,{cartoon:{base:'#224477'}})
  A('history.undo')
  assert.equal(main(A,a),old)
  assert.equal(px(A,a),old)
  A('history.redo')
  assert.equal(main(A,a),next)
  B('style_family.palette_import',{recipe})
  assert.equal(main(B,c),next)
  const file=A('project.export_file').result.data
  const imported=root('project.import_file',{data:file}).result.id
  assert.equal(main(tool(e,imported),a),next)
  assert.deepEqual(tool(e,imported)('style_family.palette_export').result.recipe,recipe)
  const rejected=e.call('style_family.palette_set',{projectId:p1,style:'cartoon',colors:{bogus:'#224477'}})
  assert.equal(rejected.error.code,'VALIDATION')
  // A project-wide change must not bypass a real asset's protected review.
  B('asset.approve',{assetId:c,approved:true,confirm:true})
  const protectedChange=e.call('style_family.palette_set',{projectId:p2,style:'neon',colors:{base:'#226655'}})
  assert.equal(protectedChange.error.code,'APPROVED')
  assert.equal(main(B,c),next)
  assert.deepEqual(B('style_family.palette_export').result.recipe,recipe)
})

test('an SVG-style even-odd hole survives five style raster renders and editable project round-trip',()=>{
  const e=new Engine(':memory:')
  const run=tool(e,'woodland')
  const {assetId}=run('style_family.create',{name:'Donut ring',origin:'svg',layers:[{name:'Ring',
    paths:[{id:'ring',role:'base',fillRule:'evenodd',d:'M4 4 H60 V60 H4 Z M20 20 H44 V44 H20 Z'}]}]}).result
  const batch=run('style_family.previews',{assetId}).result
  assert.equal(batch.items.length,5)
  for(const {data,style} of batch.items){
    const pic=decode(Buffer.from(data,'base64'))
    assert.equal(get(pic,32,32)[3],0,style)
    assert.ok(get(pic,12,12)[3]>0,style)
    const svg=Buffer.from(run('style_family.export',{assetId,format:'svg',style}).result.data,'base64').toString()
    assert.match(svg,/fill-rule="evenodd"/)
  }
  const file=run('project.export_file').result.data
  const imported=run('project.import_file',{data:file}).result.id
  assert.equal(tool(e,imported)('style_family.inspect',{assetId}).result.layers[0].paths[0].fillRule,'evenodd')
})
