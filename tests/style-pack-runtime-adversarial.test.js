import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import {bitmap,set,png} from '../core/raster.js'
const tool='quality.review_style_pack'
const invoke=(engine,name,args={})=>{const r=engine.call(name,args);assert.ok(r.ok,JSON.stringify(r.error));return r.result}

test('style pack distinguishes known grid and palette mismatch from uncertain patterns and review-only declarations',()=>{
 const e=new Engine(':memory:')
 try{
  invoke(e,'style.update',{patch:{palette:['#342a32'],locked:false}})
  const {assetId}=invoke(e,'generator.create',{kind:'lantern',style:'pixel',width:64,height:64,resolution:32,seed:193,shadow:false,light:'left'})
  const entry={assetId,role:'Lantern',expectedGridStep:2}
  const before=invoke(e,tool,{items:[entry],detail:'rows'}).entries[0]
  assert.equal(before.grid.status,'match');assert.equal(before.grid.declaredContract.aligned,true)
  invoke(e,'draw.set_pixel',{assetId,x:8,y:8,color:'#ff00ff'})
  const broken=invoke(e,tool,{items:[entry],detail:'rows'}).entries[0]
  assert.equal(broken.grid.status,'mismatch')
  const im=bitmap(16,16)
  for(let y=2;y<14;y++)for(let x=2;x<14;x++)
   set(im,x,y,((x>>1)+(y>>1))%2?[17,34,51,255]:[68,85,102,255])
  const b=invoke(e,'image.import',{name:'Unverified pattern',png:png(im).toString('base64')}).assetId
  const request={assetId:b,role:'Prop',expectedGridStep:1,sourcePerspective:'Other'}
  const inferred=invoke(e,tool,{items:[request],detail:'rows'}).entries[0]
  assert.equal(inferred.grid.declaredContract,null)
  assert.ok(inferred.grid.diagnosis.candidates.some(x=>x.scale===2))
  assert.equal(inferred.grid.status,'unknown')
  assert.equal(inferred.checks.palette,'advisory')
  assert.equal(inferred.checks.perspective,'mismatch')
  assert.equal(inferred.technicalStatus,'review-required')
  invoke(e,'style.update',{patch:{locked:true}})
  const locked=invoke(e,tool,{items:[request],detail:'rows'}).entries[0]
  assert.equal(locked.checks.palette,'mismatch')
  assert.equal(locked.technicalStatus,'mismatch')
  invoke(e,'asset.update',{assetId:b,patch:{collision:{x:15,y:0,width:2,height:2}}})
  const invalid=invoke(e,tool,{items:[request],detail:'rows'}).entries[0]
  assert.equal(invalid.contract.status,'unavailable');assert.match(invalid.contract.reason,/collision/i)
  assert.equal(invalid.technicalStatus,'mismatch')
 }finally{e.store.db.close()}
})
