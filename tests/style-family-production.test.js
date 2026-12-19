import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bounds, decode } from '../core/raster.js'
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/style-family-shapes.json',import.meta.url)))
const from64=data=>Buffer.from(data,'base64')
const tools=(engine,projectId='woodland')=>(name,args={})=>{
  const r=engine.call(name,{projectId,...args})
  assert.ok(r.ok,JSON.stringify(r.error))
  return r
}
test('legacy linked style geometry and active image stay identical until an explicit undoable upgrade',()=>{
  const e=new Engine(':memory:')
  const initial=tools(e)('project.create',{name:'Linked style upgrade'}).result.id
  const create=tools(e,initial)
  const {result:{assetId}}=create('style_family.create',{...fixtures[0],style:'cartoon'})
  const portable=JSON.parse(from64(create('project.export_file').result.data))
  // Cartoon is unchanged between revisions; this reproduces a previously saved rev-1 asset.
  portable.project.assets[assetId].styleFamily.revision=1
  const projectId=tools(e)('project.import_file',{data:Buffer.from(JSON.stringify(portable)).toString('base64')}).result.id
  const run=tools(e,projectId)
  const state=()=>run('style_family.inspect',{assetId}).result
  const preview=style=>run('style_family.preview',{assetId,style}).result.data
  const before=state(), flat=preview('flat'), old=preview('wash')
  assert.equal(before.rendererRevision,1)
  assert.equal(before.latestRendererRevision,2)
  run('style_family.activate',{assetId,style:'wash'})
  assert.equal(run('render.preview',{assetId}).result.data,old)
  run('style_family.upgrade',{assetId})
  assert.equal(state().rendererRevision,2)
  assert.deepEqual(state().layers,before.layers)
  assert.deepEqual(state().pivot,before.pivot)
  assert.equal(preview('flat'),flat)
  const fresh=preview('wash')
  assert.notEqual(fresh,old)
  assert.equal(run('render.preview',{assetId}).result.data,fresh)
  run('history.undo')
  assert.equal(state().rendererRevision,1)
  assert.equal(run('render.preview',{assetId}).result.data,old)
  run('history.redo')
  assert.equal(preview('wash'),fresh)
})

test('all style packs match individual exports and previews, with identical pivot and transparent margins',()=>{
  const run=tools(new Engine(':memory:'))
  for (const fixture of fixtures) {
    const {assetId}=run('style_family.create',fixture).result
    const a=run('style_family.pack',{assetId})
    const b=run('style_family.pack',{assetId})
    assert.equal(a.version,b.version)
    assert.equal(a.result.data,b.result.data)
    const contents=unzipSync(from64(a.result.data))
    assert.equal(Object.keys(contents).length,11)
    const meta=JSON.parse(Buffer.from(contents['asset.json']))
    assert.equal(meta.rendererRevision,2)
    assert.deepEqual(meta.pivot,{normalized:[.5,.875],px:[32,56]})
    assert.deepEqual(meta.canvas,{width:64,height:64})
    for (const {id:style,png,svg,bounds: box} of meta.styles) {
      const individual=format=>from64(run('style_family.export',{assetId,style,format}).result.data)
      assert.deepEqual(Buffer.from(contents[png]),individual('png'))
      assert.deepEqual(Buffer.from(contents[svg]),individual('svg'))
      const decoded=decode(Buffer.from(contents[png]))
      assert.equal(decoded.data[3],0)
      assert.deepEqual(bounds(decoded),box)
      if (style==='wash') assert.match(Buffer.from(contents[svg]).toString(),/<pattern id="wash-grain"/)
    }
  }
})
