import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Engine } from '../core/index.js'
import { unzipSync } from 'fflate'
import { bitmap, blit, png, decode } from '../core/raster.js'
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/style-family-shapes.json',import.meta.url)))
const styles=['flat','cartoon','wash','ink','neon']
function setup(t) {
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,tool+': '+r.error?.message)
    return r.result
  }
  return {call,e}
}

test('one map compares five styles at 1× without writing or moving other pixels',t=>{
  const {call,e}=setup(t)
  const ids=[0,2,5].map(i=>call('style_family.create',{...fixtures[i],style:'flat'}).assetId)
  const {assetId:mapId}=call('tileset.save',{system:'blob47',grid:Array(12).fill('1'.repeat(17))})
  const scene={mapId,spawn:[0,0],blocked:[],props:ids.map((assetId,i)=>({assetId,x:160+i*70,y:165+i*15}))}
  // Put an ordinary raster prop down as well; it never changes between looks.
  scene.props.push({assetId:call('style_family.fork_raster',{assetId:ids[2]}).assetId,x:394,y:220})
  const { assetId }=call('scene.stage.save',{scene})
  const stamp=e.call('workspace.inspect').version
  const compare=call('scene.stage.compare_styles',{assetId,focusPropIndex:0,expectedVersion:stamp})
  assert.equal(e.call('workspace.inspect').version,stamp)
  assert.equal(compare.linkedProps,3)
  assert.deepEqual(compare.items.map(x=>x.id),styles)
  assert.deepEqual(compare.viewport,{x:0,y:0,width:480,height:320})
  assert.equal(new Set(compare.items.map(v=>v.data)).size,5)
  for(const {id:style,data} of compare.items){
    for(const assetId of ids)call('style_family.activate',{assetId,style})
    const frame=decode(Buffer.from(call('scene.stage.preview',{scene}).data,'base64'))
    const view=blit(bitmap(480,320),frame)
    assert.equal(data,png(view).toString('base64'))
  }
  assert.equal(call('scene.stage.preview',{assetId}).scene.props[3].assetId,scene.props[3].assetId)
  const empty=e.call('scene.stage.compare_styles',{scene:{...scene,props:[]}})
  assert.match(empty.error.message,/Place a linked-style prop/)
})

test('recipe replay, per-asset inheritance, shared geometry, Undo and portable reopen',t=>{
  const {call,e}=setup(t)
  const [a,b]=[0,2].map(i=>call('style_family.create',{...fixtures[i],style:'ink'}).assetId)
  const look=(assetId,style)=>call('style_family.preview',{assetId,style}).data
  const map=id=>styles.map(style=>look(id,style))
  const a0=map(a),b0=map(b)
  const recipe={schema:'spriteforge.linked-style-recipe.v1',name:'Night print',style:'ink',
    colors:{ink:'#662222'},finish:{outline:2,shadow:.15,texture:.35}}
  const v=e.call('workspace.inspect').version
  call('style_family.recipe_apply',{recipe,expectedVersion:v})
  const a1=map(a),b1=map(b), ink=styles.indexOf('ink')
  for(const i of styles.keys()) {
    if(i===ink){assert.notEqual(a1[i],a0[i]);assert.notEqual(b1[i],b0[i])}
    else {assert.equal(a1[i],a0[i]);assert.equal(b1[i],b0[i])}
  }
  assert.equal(call('render.preview',{assetId:a}).data,a1[ink])
  assert.equal(e.call('workspace.inspect').version,v+1)
  assert.deepEqual(call('style_family.recipe_export',{style:'ink'}).recipe,recipe)
  call('style_family.finish_set',{assetId:a,style:'ink',finish:{outline:.35}})
  const local=map(a)
  assert.notEqual(local[ink],a1[ink])
  assert.deepEqual(local.filter((_,i)=>i!==ink),a1.filter((_,i)=>i!==ink))
  assert.deepEqual(map(b),b1)
  assert.equal(call('render.preview',{assetId:a}).data,local[ink])
  call('history.undo')
  assert.deepEqual(map(a),a1)
  call('history.redo')
  assert.deepEqual(map(a),local)
  call('style_family.edit',{assetId:a,pathId:fixtures[0].layers[0].paths[0].id,d:'M11 45 L40 45 L40 56 L11 56 Z'})
  const shifted=map(a)
  assert.ok(shifted.every((v,i)=>v!==local[i]))
  const portable=call('project.export_file').data
  const reopened=call('project.import_file',{data:portable}).id
  assert.deepEqual(call('style_family.look',{assetId:a,projectId:reopened}).styles.find(s=>s.id==='ink').local,{outline:.35})
  assert.equal(call('style_family.preview',{assetId:a,style:'ink',projectId:reopened}).data,shifted[ink])
  assert.deepEqual(call('style_family.recipe_export',{style:'ink',projectId:reopened}).recipe,recipe)
  const projectId=call('project.create',{name:'Different drawing'}).id
  const {assetId:c}=call('style_family.create',{projectId,...fixtures[5],style:'ink'})
  const initial=call('render.preview',{assetId:c,projectId}).data
  call('style_family.recipe_apply',{projectId,recipe})
  assert.notEqual(call('render.preview',{assetId:c,projectId}).data,initial)
  assert.deepEqual(call('style_family.recipe_export',{style:'ink',projectId}).recipe,recipe)
  call('history.undo',{projectId})
  assert.equal(call('render.preview',{assetId:c,projectId}).data,initial)
  assert.equal(e.call('style_family.finish_set',{assetId:a,style:'ink',finish:{shadow:.8}}).ok,false)
})

test('scene style and placement overrides survive save and export without changing source assets',t=>{
  const {call,e}=setup(t)
  const {assetId:linked}=call('style_family.create',{...fixtures[0],style:'flat'})
  const {assetId:raster}=call('style_family.fork_raster',{assetId:linked})
  const {assetId:mapId}=call('tileset.save',{system:'blob47',grid:Array(6).fill('11111111')})
  const scene={mapId,spawn:[0,0],props:[
    {assetId:linked,x:72,y:83},
    {assetId:linked,x:151,y:93,style:'ink',collision:{width:18,height:10}},
    {assetId:raster,x:202,y:118},
  ],blocked:[[7,5]]}
  const source=call('export.asset',{assetId:linked}).data
  const stamp=e.call('workspace.inspect').version
  const compare=call('scene.stage.compare_styles',{scene})
  const picked={...scene,style:'wash'}
  const preview=call('scene.stage.preview',{scene:picked}).data
  assert.equal(preview,compare.items.find(x=>x.id==='wash').data)
  assert.equal(e.call('scene.stage.preview',{scene:{...picked,props:[{...scene.props[2],style:'neon'}]}}).ok,false)
  for(const target of ['godot','phaser']){
    const files=unzipSync(Buffer.from(call('scene.stage.export',{target,scene:picked}).data,'base64'))
    const root=target==='phaser'?'assets/':''
    const manifest=JSON.parse(Buffer.from(files[root+'scene.json']))
    assert.equal(manifest.style,'wash')
    assert.deepEqual(manifest.blocked,scene.blocked)
    assert.deepEqual(manifest.props[1].collision,scene.props[1].collision)
    for(const [i,style] of [[0,'wash'],[1,'ink']]){
      const expected=call('style_family.preview',{assetId:linked,style}).data
      assert.equal(Buffer.from(files[root+manifest.props[i].image]).toString('base64'),expected)
    }
    assert.equal(Buffer.from(files[root+manifest.props[2].image]).toString('base64'),call('export.asset',{assetId:raster}).data)
    if(target==='godot')assert.equal(Buffer.from(files['preview.png']).toString('base64'),preview)
  }
  assert.equal(e.call('workspace.inspect').version,stamp)
  assert.equal(call('export.asset',{assetId:linked}).data,source)
  const {assetId}=call('scene.stage.save',{scene:picked})
  const imported=call('project.import_file',{data:call('project.export_file').data})
  const reopened=call('scene.stage.preview',{projectId:imported.id,assetId})
  assert.equal(reopened.data,preview)
  assert.deepEqual(reopened.scene,picked)
})
