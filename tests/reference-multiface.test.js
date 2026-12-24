import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { studio } from '../sdk.js'
import { bitmap,decode,png,set } from '../core/raster.js'
import { digest } from '../core/store.js'

const art=name=>fs.readFileSync(new URL('../sample/reference-multiface/v2/'+name,import.meta.url))
const image=b=>decode(Buffer.from(b,'base64'))
const geometry={joint:[36,23],left:[12,23],right:[46,15],height:22}
async function setup(t){
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=app.call.bind(app),ver=async()=>(await call('workspace.inspect')).version
 async function importFace(name,data){
  const {w:width,h:height}=decode(data)
  const {asset:a}=(await call('image.import',{name,png:data.toString('base64')})).result
  return {assetId:a.id,layerId:a.layers[0].id,sourceRect:{x:0,y:0,width,height}}
 }
 const faces={}
 for (const [k,name] of [['front','front'],['right','side'],['top','top']])faces[k]=await importFace(k,art(name+'.png'))
 const args={name:'Joined crate',planar:true,canvas:{width:64,height:64},geometry,faces}
 return {call,ver,importFace,args,review:async override=>(await call('reference_multiface.preview',{...args,expectedVersion:await ver(),...override})).result}
}
test('actual SpriteForge-authored original crate matches frozen native visual and 940 texels; source, layered draft, undo and portable reopen',async t=>{
 const {call,ver,args,review}=await setup(t)
 const before=await Promise.all(Object.values(args.faces).map(({assetId})=>call('asset.inspect',{assetId})))
 args.expectedVersion=await ver()
 const p=await review()
 assert.equal(await ver(),args.expectedVersion)
 assert.equal((await review()).fingerprint,p.fingerprint)
 const actual=image(p.after),expected=decode(art('coherent-1x.png'))
 assert.deepEqual(actual,expected)
 assert.equal(p.outputSha256,digest(expected.data))
 assert.equal(p.metrics.opaquePixels,940);assert.equal(p.metrics.transparentHoles,0);assert.equal(p.metrics.interiorOverlaps,0)
 for(const [key,pixels] of [['front',528],['right',220],['top',192]]){
  const row=p.metrics.faces[key];assert.equal(row.projectedTexels,pixels);assert.equal(row.sourceTexels,pixels)
  assert.equal(row.droppedSourceTexels,0);assert.equal(row.sourceColors,row.projectedColors)
 }
 await assert.rejects(call('reference_multiface.apply',{...args,approved:false,fingerprint:p.fingerprint}))
 await assert.rejects(call('reference_multiface.apply',{...args,approved:true,fingerprint:'0'.repeat(64)}),/review changed/)
 const saved=await call('reference_multiface.apply',{...args,approved:true,fingerprint:p.fingerprint})
 assert.equal(saved.version,args.expectedVersion+1)
 const {assetId,asset}=saved.result
 assert.equal(asset.category,'Props');assert.equal(asset.status,'Draft');assert.equal(asset.approved,false)
 assert.equal(asset.collision,undefined);assert.equal(saved.result.metadataNeedsReview,true)
 assert.deepEqual(asset.layers.map(l=>l.name),['Front','Right','Top'])
 assert.deepEqual(asset.references,before.map(x=>x.result.assetId))
 assert.equal((await call('render.preview',{assetId})).result.data,p.after)
 for(const b of before)assert.deepEqual((await call('asset.inspect',{assetId:b.result.assetId})).result,b.result)
 await call('history.undo')
 await assert.rejects(call('asset.inspect',{assetId}),/not found/i)
 await call('history.redo')
 const data=(await call('project.export_file')).result.data
 const projectId=(await call('project.import_file',{data})).result.id
 assert.equal((await call('render.preview',{projectId,assetId})).result.data,p.after)
 assert.deepEqual((await call('asset.inspect',{projectId,assetId})).result.asset.layers.map(l=>l.name),['Front','Right','Top'])
})
test('strict invalid geometry, full loss, partial alpha, overlap, protected selection and locked palette never create a draft',async t=>{
 const {call,ver,args,review,importFace}=await setup(t)
 const unchanged=await ver()
 for(const override of [
  {planar:false},{geometry:{...geometry,left:[37,23]}},{geometry:{...geometry,right:[46,24]}},
  {geometry:{...geometry,right:[46,23]}},{canvas:{width:40,height:64}},
  {faces:{...args.faces,right:{...args.faces.front,sourceRect:{x:0,y:0,width:10,height:22}}}},
  {faces:{...args.faces,front:{...args.faces.front,sourceRect:{x:0,y:0,width:23,height:22}}}},
  {faces:{...args.faces,top:{...args.faces.top,sourceRect:{x:0,y:0,width:24,height:2}}}},
 ]){
  await assert.rejects(review(override));assert.equal(await ver(),unchanged)
 }
 const im=decode(art('front.png'))
 set(im,3,2,[50,20,80,127])
 const partial=await importFace('partial',png(im))
 await assert.rejects(review({faces:{...args.faces,front:partial}}),/fully opaque/)
 const wide=bitmap(48,8)
 for(let y=0;y<wide.h;y++)for(let x=0;x<wide.w;x++)set(wide,x,y,[86,51,24,255])
 set(wide,0,0,[208,51,24,255])
 const rare=await importFace('rare',png(wide))
 await assert.rejects(review({faces:{...args.faces,top:rare}}),/entire source color/)
 const {assetId}=args.faces.front
 await call('selection.create_mask',{assetId,mode:'rectangle',x:1,y:0,width:1,height:1})
 await call('protected_regions.save',{assetId,name:'Protected original'})
 await assert.rejects(review(),/protected artwork/)
 await call('history.undo')
 await call('style.update',{patch:{locked:true,palette:['#000000']}})
 await assert.rejects(review(),/locked project palette/)
 await call('style.update',{patch:{locked:false}})
 args.expectedVersion=await ver()
 const p=await review()
 await call('asset.update',{assetId,patch:{pivot:[.4,.8]}})
 await assert.rejects(call('reference_multiface.apply',{...args,approved:true,fingerprint:p.fingerprint}),{code:"CONFLICT"})
})
