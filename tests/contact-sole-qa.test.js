import test from 'node:test'
import assert from 'node:assert/strict'
import {leanMcpResponse} from '../core/mcp-response.js'
import { Engine } from '../core/index.js'

function fixture(t) {
  const engine = new Engine(':memory:'); t.after(()=>engine.store.db.close())
  const go=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const {assetId,asset}=go('asset.create',{name:'Native sole',width:16,height:16})
  const id=asset.layers[0].id
  go('skeleton.add_bone',{assetId,boneId:'foot',offset:[8,12]})
  for(const x of [7,8,9])go('draw.set_pixel',{assetId,layerId:id,x,y:12,color:'#aa5533'})
  go('skeleton.bind_layer',{assetId,layerId:id,boneId:'foot',pivot:[8,12]})
  go('timeline.frame',{assetId,index:0,action:'update',duration:100})
  go('timeline.frame',{assetId,index:0,action:'duplicate'})
  go('timeline.frame',{assetId,index:1,action:'update',duration:300})
  go('timeline.frame',{assetId,index:1,action:'duplicate'})
  go('skeleton.pose',{assetId,index:1,boneId:'foot',x:-1})
  go('skeleton.pose',{assetId,index:2,boneId:'foot',x:-4})
  const spec={tag:'Idle',boneId:'foot',start:0,end:2,axis:'x',velocity:[10,0],tolerance:.01,sole:{layerId:id,tolerance:.01}}
  const audit=(contact=spec)=>go('quality.audit_animation',{assetId,contacts:[contact]}).validation
  return {engine,go,assetId,id,spec,audit}
}
test('visible sole tracks nonuniform authored frame time and detects independent raster drift while planted joint stays exact',t=>{
  const {engine,go,assetId,id,audit,spec}=fixture(t)
  const version=engine.store.row('woodland').version
  let v=audit(),c=v.contacts[0]
  assert.equal(c.drift,0);assert.equal(c.sole.drift,0);assert.equal(c.sole.status,'measured')
  assert.deepEqual(c.sole.records.map(r=>r.ms),[0,100,400]);assert.deepEqual(c.sole.anchor,[8,16]);assert.deepEqual(c.sole.records.map(r=>r.world),[[0,-4],[0,-4],[0,-4]])
  assert.equal(engine.store.row('woodland').version,version)
  go('timeline.keyframe',{assetId,layerId:id,index:1,x:2})
  v=audit();c=v.contacts[0]
  assert.equal(c.drift,0);assert.equal(c.sole.drift,2);assert.equal(c.sole.worstPosition,1)
  assert.ok(v.issues.some(i=>i.code==='sole-drift'&&i.position===1));assert.ok(!v.issues.some(i=>i.code==='foot-drift'))
  const lean=leanMcpResponse({ok:true,tool:'quality.audit_animation',result:{validation:v,pad:'x'.repeat(3000)}})
  const summary=JSON.parse(lean.text).result.validation.soleContacts
  assert.equal(summary.count,1);assert.equal(summary.measured,1);assert.equal(summary.notComparable,0)
  assert.equal(summary.examples[0].jointDrift,0);assert.equal(summary.examples[0].drift,2)
  assert.deepEqual(lean.structured.result.validation.contacts,v.contacts)

  const legacy=structuredClone(spec);delete legacy.sole
  assert.ok(!('sole' in audit(legacy).contacts[0]));assert.ok(!audit(legacy).issues.some(i=>i.code.startsWith('sole-')))
})
test('same-color covering layer, partial coverage, hidden and canvas edge do not produce false stable contact',t=>{
  const {go,assetId,id,audit}=fixture(t)
  const {layerId:top}=go('layer.create',{assetId,name:'same-color occluder'})
  // The single covering pixel has precisely the same ink as the boot. A
  // composite color-comparison alone could not detect ownership loss.
  go('draw.set_pixel',{assetId,layerId:top,x:7,y:12,color:'#aa5533'})
  let c=audit().contacts[0].sole
  assert.equal(c.status,'not-comparable');assert.equal(c.drift,null)
  assert.equal(c.records[0].reason,'sole-occluded')
  assert.ok(audit().issues.some(i=>i.code==='sole-contact-not-comparable'))
  go('timeline.keyframe',{assetId,layerId:top,index:0,opacity:0})
  go('timeline.keyframe',{assetId,layerId:top,index:1,opacity:0})
  go('timeline.keyframe',{assetId,layerId:id,index:2,x:-3})
  c=audit().contacts[0].sole
  assert.equal(c.records[2].reason,'canvas-edge-layer')
  assert.equal(c.drift,null)
  go('timeline.keyframe',{assetId,layerId:id,index:2,opacity:0})
  assert.equal(audit().contacts[0].sole.records[2].reason,'hidden-layer')
})
test('sole requires an explicit valid binding and rejects ambiguous unsupported measurement',t=>{
  const {engine,go,assetId,id,audit,spec}=fixture(t)
  const {layerId:unbound}=go('layer.create',{assetId,name:'unbound'})
  const r=engine.call('quality.audit_animation',{assetId,contacts:[{...spec,sole:{layerId:unbound}}]})
  assert.equal(r.ok,false);assert.match(r.error.message,/bound to the contact bone/)
  go('timeline.keyframe',{assetId,layerId:id,index:1,opacity:.5})
  let c=audit().contacts[0].sole
  assert.equal(c.drift,null);assert.equal(c.records[1].reason,'non-opaque-or-non-normal-layer')
})
