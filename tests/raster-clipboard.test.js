import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {rasterClipboardLayer,selectedArtwork,artworkPasteSteps} from '../public/raster-clipboard.js'

function go(e,name,args={}){
 const r=e.call(name,args);assert.ok(r.ok,name+': '+r.error?.message);return r
}
test('selected fractional alpha and crop, exact visible RGB, holes and native raw bytes untouched by one atomic paste; undo/redo and reopen',()=>{
 const e=new Engine(':memory:')
 try{
  const src=go(e,'asset.create',{name:'Source',width:6,height:5}).result.assetId
  const dst=go(e,'asset.create',{name:'Target',width:9,height:8}).result.assetId
  const sl=e.store.load('woodland').p.assets[src].layers[0].id
  go(e,'layer.create',{assetId:dst,name:'Existing artwork'})
  const dl=go(e,'layer.create',{assetId:dst,name:'Transfer target'}).result.layerId
  const raw=Buffer.alloc(6*5*4),mask=Buffer.alloc(6*5)
  for(const [x,y,c,a] of [[1,1,[30,70,90,181],128],[2,1,[44,80,100,255],255],[3,3,[80,60,40,91],255],[4,4,[0,0,0,255],0]]){
   const i=y*6+x;raw.set(c,i*4);mask[i]=a
  }
  go(e,'canvas.write_region',{assetId:src,layerId:sl,x:0,y:0,width:6,height:5,rgba:raw.toString('base64')})
  const c=selectedArtwork(raw,mask,6,5)
  assert.deepEqual([c.x,c.y,c.w,c.h,c.pixels],[1,1,3,3,3])
  assert.deepEqual([...c.bytes.slice(0,4)],[30,70,90,91])
  assert.deepEqual([...c.bytes.slice(4,8)],[44,80,100,255])
  const original=Buffer.alloc(9*8*4)
  original.set([5,9,19,0],(3*9+3)*4) // invisible RGB in a hole
  original.set([5,9,19,255],(3*9+4)*4) // visible marker in a hole
  go(e,'canvas.write_region',{assetId:dst,layerId:dl,x:0,y:0,width:9,height:8,rgba:original.toString('base64')})
  const loaded=e.store.load('woodland'),snapshot=structuredClone(loaded.p)
  const a=loaded.p.assets[dst],l=a.layers.at(-1)
  const region=go(e,'canvas.read_region',{assetId:dst,layerId:dl,x:3,y:2,width:3,height:3}).result
  const steps=artworkPasteSteps(c,Buffer.from(region.rgba,'base64'),a,l,3,2,{locked:false})
  assert.equal(steps.length,2)
  go(e,'workflow.batch',{steps,expectedVersion:loaded.row.version})
  const after=e.store.load('woodland'),changed=after.p.assets[dst].layers.at(-1)
  const expect=Buffer.from(original)
  for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++){
   const at=(y*c.w+x)*4;if(c.bytes[at+3])expect.set(c.bytes.subarray(at,at+4),((y+2)*9+x+3)*4)
  }
  assert.deepEqual(e.store.pixels(a,changed.pixels).data,expect)
  assert.equal(after.row.version,loaded.row.version+1)
  assert.deepEqual(after.p.assets[src],snapshot.assets[src])
  assert.deepEqual(after.p.assets[dst].layers.slice(0,-1),snapshot.assets[dst].layers.slice(0,-1))
  go(e,'history.undo')
  assert.deepEqual(e.store.load('woodland').p.assets,snapshot.assets)
  go(e,'history.redo')
  assert.deepEqual(e.store.pixels(a,e.store.load('woodland').p.assets[dst].layers.at(-1).pixels).data,expect)
  const archive=go(e,'project.export_file').result.data,projectId=go(e,'project.import_file',{data:archive}).result.id
  const reopened=e.store.load(projectId).p.assets[dst]
  assert.deepEqual(e.store.pixels(reopened,reopened.layers.at(-1).pixels).data,expect)
  assert.equal(e.call('workflow.batch',{steps,expectedVersion:loaded.row.version}).ok,false)
 }finally{e.store.db.close()}
})
test('unsupported target layers, active selection, protection, masks, overlap, clipping and palette lock reject before any write',()=>{
 const l={id:'layer',visible:true,opacity:1,blend:'normal',x:0,y:0}
 const a={id:'sprite',width:16,height:16,frames:[{overrides:{}}],layers:[l]}
 assert.ok(rasterClipboardLayer(a,l,{target:true}))
 for(const patch of [{approved:true},{protectedRegionCount:1},{materialMaskCount:1},{hasSelection:true},{directionSet:'human'},{tileset:{}},{grid:{}},{skeleton:{}},{rigs:[{}]},{styleFamily:{}},{frames:[{},{}]},{frames:[{overrides:{other:{}}}]}])assert.equal(rasterClipboardLayer({...a,...patch},l,{target:true}),false)
 for(const patch of [{locked:true},{hasMask:true},{hasNativeContour:true},{vector:{}},{attachment:{}},{x:1},{opacity:.5},{visible:false}])assert.equal(rasterClipboardLayer(a,{...l,...patch},{target:true}),false)
 const c=selectedArtwork(Uint8Array.from([14,25,37,255]),Uint8Array.of(255),1,1)
 assert.throws(()=>artworkPasteSteps(c,Uint8Array.of(0,0,0,255),a,l,0,0,{locked:false}),/overlap/)
 assert.throws(()=>artworkPasteSteps(c,Uint8Array.of(0,0,0,0),a,l,16,0,{locked:false}),/fit/)
 assert.throws(()=>artworkPasteSteps(c,Uint8Array.of(0,0,0,0),a,l,15,0,{locked:true,palette:['#101010']}),/locked/)
 assert.equal(artworkPasteSteps(c,Uint8Array.of(0,0,0,0),a,l,15,0,{locked:true,palette:['#0e1925']}).length,1)
 const b=new Uint8Array(32*32*4),mask=new Uint8Array(32*32).fill(255)
 for(let i=0;i<1024;i++)if((i%32+Math.floor(i/32))%2===0)b.set([3,4,5,255],i*4)
 const fragmented=selectedArtwork(b,mask,32,32)
 assert.throws(()=>artworkPasteSteps(fragmented,new Uint8Array(b.length),{...a,width:32,height:32},l,0,0,{locked:false}),/fragmented/)
})
