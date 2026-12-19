import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'

const testPaths=[{d:'M12 22 H51 V51 H12 Z',fill:'#c3895b',stroke:'none'},{d:'M12 23 L32 9 L52 23 Z',fill:'#734252',stroke:'none'}]
test('adoption preserves source, linked draw state is protected, and editable file restores geometry',()=>{
  const e=new Engine(':memory:')
  const check=(name,args={})=>{
    const r=e.call(name,args);assert.ok(r.ok,JSON.stringify(r.error));return r
  }
  const projectId=check('project.create',{name:'Style family proof'}).result.id
  const run=(tool,args={})=>check(tool,{projectId,...args})
  const source=run('asset.create',{name:'Original roof'}).result.assetId
  run('asset.update',{assetId:source,patch:{pivot:[.42,.92]}})
  run('vector.draw',{assetId:source,name:'Roof and walls',paths:testPaths})
  const get=(assetId)=>run('render.preview',{assetId}).result.data
  const before=get(source)
  const {result: adopted}=run('style_family.adopt',{assetId:source})
  const assetId=adopted.assetId
  assert.notEqual(assetId,source)
  assert.deepEqual(adopted.pivot,[.42,.92])
  assert.equal(get(source),before)
  let view=style=>run('style_family.preview',{assetId,style}).result.data
  const flat=view('flat')
  run('style_family.activate',{assetId,style:'flat'})
  assert.equal(get(assetId),flat)
  const revision=run('style_family.inspect',{assetId}).version
  const failed=e.call('draw.set_pixel',{projectId,assetId,x:1,y:1,color:'#FF0000'})
  assert.equal(failed.error.code,'LINKED_GEOMETRY')
  assert.equal(run('style_family.inspect',{assetId}).version,revision)
  assert.equal(get(assetId),flat)
  assert.equal(e.call('style_family.edit',{
    projectId,assetId,pathId:'shape-1-2',d:'M12 23 L34 6 L52 23 Z',expectedVersion:revision-1,
  }).error.code,'CONFLICT')
  assert.equal(e.call('style_family.edit',{
    projectId,assetId,pathId:'shape-1-2',d:'M12 23 path injection',
  }).error.code,'VALIDATION')
  run('style_family.edit',{assetId,pathId:'shape-1-2',d:'M12 23 L34 6 L52 23 Z',role:'stoneShade'})
  assert.notEqual(get(assetId),flat)
  const archive=run('project.export_file').result.data
  const e2=new Engine(':memory:')
  const copy=e2.call('project.import_file',{data:archive})
  assert.ok(copy.ok,JSON.stringify(copy.error))
  const restored=e2.call('style_family.inspect',{projectId:copy.result.id,assetId})
  assert.equal(restored.result.layers[0].paths[1].d,'M12 23 L34 6 L52 23 Z')
  assert.deepEqual(restored.result.pivot,[.42,.92])
  const final=e2.call('style_family.preview',{projectId:copy.result.id,assetId,style:'neon'})
  assert.equal(final.result.data,view('neon'))
  const vector=e2.call('style_family.export',{projectId:copy.result.id,assetId,style:'wash',format:'svg'})
  const svg=Buffer.from(vector.result.data,'base64').toString()
  assert.match(svg,/<g><title>Roof and walls<\/title>/)
  assert.match(svg,/<radialGradient/)
  assert.doesNotMatch(svg,/<image/)
  const originalAsset=e2.call('render.preview',{projectId:copy.result.id,assetId:source})
  assert.equal(originalAsset.result.data,before)
})
