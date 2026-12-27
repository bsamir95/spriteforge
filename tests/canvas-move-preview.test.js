import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine,list} from '../core/index.js'
import {decode,get} from '../core/raster.js'
import {testServer} from '../scripts/test-server.js'

test('canvas drag rollback preview uses exact native edit/render including alpha, mask, cel, clipping, and solo, without a new tool',()=>{
 const e=new Engine(':memory:')
 try {
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
 const {asset}=call('asset.create',{name:'Native move QA',width:32,height:32})
 const assetId=asset.id,base=asset.layers[0].id
 const layerId=call('layer.create',{assetId,name:'active'}).layerId
 const upper=call('layer.create',{assetId,name:'occluder'}).layerId
 for(const [id,x,y,color] of [[base,2,5,'#db4331'],[base,12,13,'#662244'],[layerId,8,10,'#20c0d080'],[layerId,20,18,'#56c358'],[upper,13,13,'#ffe38a']])
  call('draw.set_pixel',{assetId,layerId:id,x,y,color})
 call('layer.update',{assetId,layerId,patch:{x:1,y:1,opacity:.7}})
 call('selection.create_mask',{assetId,mode:'rectangle',x:0,y:0,width:24,height:24})
 call('layer.mask',{assetId,layerId})
 call('timeline.frame',{assetId,index:0,action:'insert'})
 call('timeline.keyframe',{assetId,layerId,index:1,x:1,y:0,opacity:.8})
 call('selection.create_mask',{assetId,mode:'rectangle',x:10,y:11,width:2,height:2})
 const snap=()=>({p:structuredClone(e.store.load('woodland').p),row:structuredClone(e.store.row('woodland')),tables:Object.fromEntries(['blobs','revisions','audit','snapshots'].map(t=>[t,e.store.db.prepare('select count(*) as n from '+t).get().n]))})
 const verify=(tool,args,frame,solo=false)=>{
  const before=snap(),params={assetId,layerId,...args,expectedVersion:before.row.version}
  const staged=e.previewCanvasMove(tool,params,frame,solo)
  assert.ok(staged.ok,staged.error?.message)
  assert.equal(staged.version,before.row.version)
  assert.deepEqual(snap(),before,'no blob/revision/audit/asset writes')
  const actual=e.call(tool,params);assert.ok(actual.ok,actual.error?.message)
  assert.equal(actual.version,before.row.version+1)
  const result=call('render.preview',{assetId,frame,...(solo?{layerId}:{})})
  assert.equal(staged.result.data,result.data,'exact PNG')
  call('history.undo')
  assert.deepEqual(e.store.load('woodland').p,before.p)
 }
 verify('selection.transform',{mode:'move',x:3,y:2,frame:1},1)
 verify('selection.transform',{mode:'copy',x:3,y:2,frame:1},1,true)
 verify('selection.transform',{mode:'move',x:25,y:25},0)
 verify('selection.transform',{mode:'copy',x:-9,y:-10},0)
 verify('layer.update',{patch:{x:5,y:-2}},1)
 const before=snap()
 assert.throws(()=>e.previewCanvasMove('asset.delete',{assetId,layerId,expectedVersion:before.row.version},0))
 assert.throws(()=>e.previewCanvasMove('layer.update',{assetId,layerId,patch:{x:4,visible:false},expectedVersion:before.row.version},0))
 assert.equal(e.previewCanvasMove('selection.transform',{assetId,layerId,mode:'move',x:2,y:2,expectedVersion:before.row.version-1},0).error.code,'CONFLICT')
 assert.deepEqual(snap(),before)
 assert.equal(list().some(t=>t.name.includes('canvas-move-preview')),false)
 // Existing flip/clear APIs stay intact and are not exposed via the preview route.
 const small=call('asset.create',{name:'Flip/clear baseline',width:16,height:16}).asset
 const ref={assetId:small.id,layerId:small.layers[0].id}
 call('draw.set_pixel',{...ref,x:2,y:2,color:'#ff0000'})
 call('draw.set_pixel',{...ref,x:3,y:2,color:'#00ff00'})
 call('selection.create_mask',{assetId:small.id,mode:'rectangle',x:2,y:2,width:2,height:2})
 const image=()=>decode(Buffer.from(call('render.preview',ref).data,'base64'))
 call('selection.transform',{...ref,mode:'flipX'});assert.deepEqual(get(image(),2,2),[0,255,0,255])
 call('selection.transform',{...ref,mode:'flipY'});assert.deepEqual(get(image(),2,3),[0,255,0,255])
 call('selection.transform',{...ref,mode:'clear'});assert.equal(get(image(),2,3)[3],0)
 // Very large previews fail closed before staging, without disabling actual tools.
 const large=call('asset.create',{name:'Large preview limit',width:1025,height:1024}).asset
 const limitBefore=snap(),limited=e.previewCanvasMove('layer.update',{assetId:large.id,layerId:large.layers[0].id,expectedVersion:limitBefore.row.version,patch:{x:1,y:1}},0)
 assert.equal(limited.error.code,'PREVIEW_LIMIT');assert.deepEqual(snap(),limitBefore)
 }finally{e.store.db.close()}
})

test('private browser move preview endpoint requires editor and local origin, bounds body and rejects illegal edits',async()=>{
 const server=await testServer()
 try{
 const post=(body,headers={})=>fetch(server.url+'/api/canvas-move-preview',{method:'POST',headers:{'Content-Type':'application/json',...headers},body})
 assert.equal((await post('{}')).status,403)
 assert.equal((await post('{}',{'X-Studio':'editor',Origin:'https://unexpected.invalid'})).status,403)
 assert.equal((await post(' '.repeat(4097),{'X-Studio':'editor'})).status,413)
 assert.equal((await post(JSON.stringify({tool:'asset.delete',args:{assetId:'cottage',expectedVersion:1,layerId:'base'},displayFrame:0}),{'X-Studio':'editor'})).status,400)
 assert.equal((await fetch(server.url+'/api/canvas-move-preview')).status,404)
 }finally{await server.stop()}
})
