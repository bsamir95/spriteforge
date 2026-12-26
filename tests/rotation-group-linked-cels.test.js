import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {decode,get} from '../core/raster.js'

test('baked mechanical rotation detaches only destination linked cels; manual edit cannot change source or sibling',()=>{
 const e=new Engine(':memory:'),call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+r.error?.message);return r.result}
 try{
  const a=call('asset.create',{name:'Mechanical linked source',width:16,height:16}).asset,assetId=a.id,rotor=a.layers[0].id
  const fixed=call('layer.create',{assetId,name:'Fixed axle'}).layerId
  call('draw.set_pixel',{assetId,layerId:rotor,x:8,y:4,color:'#ad7950'})
  call('draw.set_pixel',{assetId,layerId:fixed,x:8,y:8,color:'#373b40'})
  for(let i=0;i<3;i++)call('timeline.frame',{assetId,index:i,action:'duplicate'})
  for(let i=1;i<4;i++)call('timeline.cel',{assetId,layerId:rotor,index:i,from:0,op:'link'})
  // Fixed layer link group remains shared and untouched.
  for(let i=1;i<4;i++)call('timeline.cel',{assetId,layerId:fixed,index:i,from:0,op:'link'})
  const store=()=>e.store.load('woodland').p.assets[assetId],snap=structuredClone(store())
  const img=(frame,layerId=rotor,projectId)=>call('render.preview',{assetId,layerId,frame,...(projectId?{projectId}:{})}).data
  const source=img(0),fixedSource=img(0,fixed)
  call('timeline.rotate_group',{assetId,layerIds:[rotor],sourceFrame:0,start:1,end:2,pivot:[8,8],startAngle:90,endAngle:180})
  const baked=structuredClone(store()),r1=img(1),r2=img(2)
  assert.deepEqual(get(decode(Buffer.from(r1,'base64')),12,8),[173,121,80,255])
  assert.deepEqual(get(decode(Buffer.from(r2,'base64')),8,12),[173,121,80,255])
  assert.equal(img(0),source);assert.equal(img(3),source)
  // Baked cels own their new pixels independently while links outside range stay.
  for(const i of [1,2])assert.equal(baked.frames[i].overrides[rotor].celLink,undefined)
  for(const i of [0,3])assert.deepEqual(baked.frames[i].overrides[rotor],snap.frames[i].overrides[rotor])
  for(let i=0;i<4;i++){assert.deepEqual(baked.frames[i].overrides[fixed],snap.frames[i].overrides[fixed]);assert.equal(img(i,fixed),fixedSource)}
  call('draw.set_pixel',{assetId,layerId:rotor,frame:1,x:12,y:9,color:'#d2a36a'})
  assert.notEqual(img(1),r1);assert.equal(img(0),source);assert.equal(img(2),r2);assert.equal(img(3),source)
  call('history.undo');assert.deepEqual(store(),baked);call('history.undo');assert.deepEqual(store(),snap)
  call('history.redo');assert.deepEqual(store(),baked)
  const copy=call('project.import_file',{data:call('project.export_file').data}).id
  for(const [i,p]of [source,r1,r2,source].entries())assert.equal(img(i,rotor,copy),p)
 }finally{e.store.db.close()}
})
