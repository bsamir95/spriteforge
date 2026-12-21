import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'

function setup(t){
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  function call(tool,args={}){
    const r=e.call(tool,args)
    assert.ok(r.ok,JSON.stringify(r.error))
    return r
  }
  return {e,call}
}

test('profile export, reviewed import, exact undo, no links or existing artwork changed',t=>{
  const {e,call}=setup(t)
  const master=call('style_family.create',{name:'Linked original',style:'flat',layers:[{name:'wall',paths:[{id:'wall',d:'M 4 4 H 30 V 29 H 4 Z',role:'base'}]}]}).result.assetId
  call('style_family.palette_set',{style:'flat',colors:{base:'#aa7c22'}})
  call('style.update',{patch:{references:[master],notes:'Private note',constraints:['Local only'], rules:{draft:'secret'}}})
  const sourceProject=call('project.create',{name:'Source'}).result.id
  const portable=call('style_profile.export',{projectId:sourceProject}).result.profile
  Object.assign(portable.style,{name:'Coastal cozy',lighting:'Upper right',outline:2,outlineColor:'#2f3439',
    locked:true,palette:['#122538','#9FC178'],pixelScale:2,materials:{wood:['#251d1a','#493834','#705749','#a78169']}})
  const get=()=>call('style.get')
  const render=()=>call('style_family.preview',{assetId:master,style:'flat'}).result.data
  const before=get(), image=render()
  const projectBefore=e.store.load('woodland').p
  const preview=call('style_profile.preview',{profile:portable})
  assert.equal(preview.version,before.version)
  assert.deepEqual(get().result,before.result)
  assert.ok(preview.result.changes.some(x=>x.field==='materials'))
  const applied=call('style_profile.apply',{profile:portable,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  const projectAfter=e.store.load('woodland').p
  assert.equal(applied.version,before.version+1)
  assert.equal(applied.result.style.version,before.result.style.version+1)
  for(const key of ['references','masters','notes','constraints','rules','id'])
    assert.deepEqual(applied.result.style[key],before.result.style[key])
  assert.deepEqual(projectAfter.assets,projectBefore.assets)
  assert.deepEqual(projectAfter.styleFamilyPalettes,projectBefore.styleFamilyPalettes)
  assert.equal(render(),image)
  const exported=call('style_profile.export')
  const json=JSON.parse(Buffer.from(exported.result.data,'base64'))
  assert.deepEqual(json,preview.result.profile)
  assert.equal(json.style.palette[1],'#9fc178')
  assert.equal(json.style.notes,undefined)
  assert.equal(json.style.references,undefined)
  call('history.undo')
  assert.deepEqual(get().result.style,before.result.style)
  assert.equal(render(),image)
})
test('invalid, stale, different-payload, and no-op profiles never write',t=>{
  const {e,call}=setup(t)
  const value=call('style_profile.export').result.profile
  const change=structuredClone(value)
  change.style.outline=4
  const preview=call('style_profile.preview',{profile:change})
  const apply={profile:change,expectedVersion:preview.version,fingerprint:preview.result.fingerprint}
  const invalids=[
    {tool:'style_profile.apply',args:{...apply,expectedVersion:undefined}},
    {tool:'style_profile.apply',args:{...apply,profile:value}},
    {tool:'style_profile.preview',args:{profile:{...value,style:{...value.style,references:['untrusted']}}}},
    {tool:'style_profile.preview',args:{profile:{...value,style:{...value.style,materials:{unknown:['#554491']}}}}},
  ]
  for(const {tool,args} of invalids)assert.equal(e.call(tool,args).ok,false)
  const noop=call('style_profile.preview',{profile:value})
  assert.equal(e.call('style_profile.apply',{profile:value,expectedVersion:noop.version,fingerprint:noop.result.fingerprint}).ok,false)
  assert.equal(call('style.get').version,preview.version)
  call('project.update',{name:'Changed since review'})
  assert.equal(e.call('style_profile.apply',apply).error.code,'CONFLICT')
  assert.equal(call('style.get').version,preview.version+1)
})
