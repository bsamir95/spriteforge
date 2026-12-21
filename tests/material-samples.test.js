import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap, color, png, set } from '../core/raster.js'

function setup(t){
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const seed=(name,ink,n,bright=ink)=>{
    const raster=bitmap(24,24)
    for(let y=4;y<4+n;y++) for(let x=4;x<4+n;x++) set(raster,x,y,color(x===4?bright:ink))
    return call('image.import',{name,png:png(raster).toString('base64')}).result.asset
  }
  const args=a=>({assetId:a.id,layerId:a.layers[0].id})
  const teach=(a,material)=>{
    const mask=call('selection.create_mask',{assetId:a.id,mode:'alpha'})
    return call('material_samples.add',{...args(a),material,expectedVersion:mask.version,confirmed:true})
  }
  return {e,call,seed,args,teach}
}
function examples(s) {
  const {seed,teach}=s
  const rows=[
    ['Known shelf plank','#744421',8,'#8f582f','wood'],
    ['Known dry wooden peg','#71452c',9,'#8b562e','wood'],
    ['Known blue flask','#2c5392',8,'#4874ae','glass'],
    ['Known blue beaker','#30588e',7,'#3d6daa','glass'],
  ]
  return rows.map(([name,ink,n,shine,material])=>{
    const a=seed(name,ink,n,shine)
    return {a,r:teach(a,material).result.example}
  })
}

test('opt-in hints use independent examples for unseen art, abstain outside examples and never write',t=>{
  const s=setup(t),{e,call,seed,args}=s
  examples(s)
  const working=seed('Unlabelled independent blue sample','#2e5490',10,'#446ba2')
  const noMatch=seed('Unfamiliar bright pink sample','#fa327e',10,'#fc528b')
  const before=e.store.row('woodland').head
  const preview=(a,opt)=>call('material_regions.preview',{...args(a),useExamples:opt})
  assert.equal(preview(working,false).result.regions[0].material,'unknown')
  const match=preview(working,true)
  assert.equal(match.result.regions[0].material,'glass')
  assert.equal(match.result.regions[0].evidence,'confirmed-examples')
  assert.equal(match.result.regions[0].samples.length,2)
  assert.equal(preview(noMatch,true).result.regions[0].material,'unknown')
  assert.equal(e.store.row('woodland').head,before)
  assert.equal(call('asset.inspect',{assetId:working.id}).result.asset.hasSelection,false)
})
test('examples require confirmation, survive native reopen, are not copied and can be removed',t=>{
  const s=setup(t),{e,call,seed,args}=s
  const a=seed('Manual sample','#71452c',9)
  const v=call('selection.create_mask',{assetId:a.id,mode:'alpha'}).version
  const parameters={...args(a),material:'wood',expectedVersion:v}
  assert.equal(e.call('material_samples.add',parameters).ok,false)
  const data=call('render.preview',{assetId:a.id}).result.data
  const added=call('material_samples.add',{...parameters,confirmed:true})
  assert.equal(added.version,v+1)
  assert.equal(call('render.preview',{assetId:a.id}).result.data,data)
  const list=call('material_samples.list',{assetId:a.id})
  assert.equal(list.result.total,1)
  const copy=call('asset.duplicate',{assetId:a.id}).result.assetId
  assert.equal(call('material_samples.list',{assetId:copy}).result.examples.length,0)
  const out=call('project.export_file').result.data
  const imported=call('project.import_file',{data:out}).result.id
  assert.deepEqual(call('material_samples.list',{projectId:imported,assetId:a.id}).result.examples,list.result.examples)
  call('material_samples.remove',{assetId:a.id,exampleId:added.result.example.id})
  assert.equal(call('material_samples.list',{assetId:a.id}).result.total,0)
  call('history.undo')
  assert.equal(call('material_samples.list',{assetId:a.id}).result.total,1)
})
test('similar competing material vetoes a hint and duplicate ancestry does not supply evidence',t=>{
  const s=setup(t),{call,seed,args,teach}=s
  const base=examples(s)
  const q=seed('Blue painted object','#2e5490',10,'#446ba2')
  const preview=a=>call('material_regions.preview',{...args(a),useExamples:true}).result
  assert.equal(preview(q).regions[0].material,'glass')
  const clone=call('asset.duplicate',{assetId:base[2].a.id}).result.asset
  // One eligible glass sample, not two: the duplicate's own original is excluded.
  assert.equal(preview(clone).regions[0].material,'unknown')
  const metal=seed('Explicitly reviewed blue painted metal','#2c538d',11,'#4874ae')
  teach(metal,'metal')
  assert.equal(preview(q).regions[0].material,'unknown')
  call('material_samples.remove',{assetId:base[3].a.id,exampleId:base[3].r.id})
  assert.equal(preview(q).regions[0].material,'unknown')
})

test('a confirmed counterexample vetoes a misleading hint without becoming a new label',t=>{
  const s=setup(t),{call,seed,args,teach}=s
  examples(s)
  const q=seed('Blue water patch','#284b83',10,'#365d90')
  const glass=seed('Held-out blue glass','#315b9b',11,'#4f7bb3')
  const preview=a=>call('material_regions.preview',{...args(a),useExamples:true}).result.regions[0]
  assert.equal(preview(q).material,'glass')
  const control=seed('Confirmed water example','#284b84',7,'#365d91')
  teach(control,'other')
  assert.equal(preview(q).material,'unknown')
  assert.equal(preview(glass).material,'glass')
})

test('a learned hint abstains on a same-ink candidate crossing an authored protected boundary',t=>{
  const s=setup(t),{call,seed,args}=s
  examples(s)
  // Synthetic touching halves: the right half represents painted stone and has
  // the exact same ink as the left wood edge; no visible color edge exists.
  const target=seed('Two touching materials, same brown ink','#70462b',10)
  const preview=()=>call('material_regions.preview',{...args(target),useExamples:true})
  const initial=preview()
  assert.equal(initial.result.regions.length,1)
  assert.equal(initial.result.regions[0].material,'wood')
  assert.equal(initial.result.regions[0].pixels,100)
  call('selection.create_mask',{assetId:target.id,mode:'rectangle',x:9,y:4,width:5,height:10})
  const regionId=call('protected_regions.save',{assetId:target.id,name:'Painted stone'}).result.regionId
  call('selection.create_mask',{assetId:target.id,mode:'clear'})
  const original=call('render.preview',{assetId:target.id})
  const guarded=preview()
  assert.equal(guarded.result.regions.length,1)
  assert.deepEqual(guarded.result.regions[0].bounds,initial.result.regions[0].bounds)
  assert.equal(guarded.result.regions[0].material,'unknown')
  assert.equal(guarded.result.regions[0].evidence,'none')
  assert.equal(guarded.result.regions[0].suggestionBlocked,'protected-boundary')
  assert.notEqual(guarded.result.fingerprint,initial.result.fingerprint)
  const after=call('render.preview',{assetId:target.id})
  assert.equal(after.version,original.version)
  assert.equal(after.result.data,original.result.data)
  assert.equal(call('asset.inspect',{assetId:target.id}).result.asset.hasSelection,false)
  call('protected_regions.remove',{assetId:target.id,regionId})
  assert.equal(preview().result.regions[0].material,'wood')
  // Guard the entire component: no protected/unprotected boundary inside it.
  call('selection.create_mask',{assetId:target.id,mode:'alpha'})
  call('protected_regions.save',{assetId:target.id,name:'Whole component'})
  assert.equal(preview().result.regions[0].material,'wood')
})
