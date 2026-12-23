import test from 'node:test'
import assert from 'node:assert/strict'
import {bitmap,set} from '../core/raster.js'
import {diagnosePixelRefinement,cleanupPixelSelection,DIAGNOSTIC_FLAGS as F} from '../core/pixel-refinement-diagnostics.js'
const dot=(b,x,y,c=[32,64,96,255])=>set(b,x,y,c)
function grid(b,x0,y0,k,cols,rows){
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const c=[(x*35+y*23)%230+20,(x*57+y*9)%200+20,(x*11+y*39)%210+20,255]
    for(let dy=0;dy<k;dy++)for(let dx=0;dx<k;dx++)dot(b,x0+x*k+dx,y0+y*k+dy,c)
  }
}
test('partial alpha, hidden RGB and legitimate diagonal are distinct; source untouched',()=>{
 const b=bitmap(16,16)
 for(let i=2;i<10;i++)dot(b,i,i)
 dot(b,13,2);dot(b,14,14,[90,120,140,80]);dot(b,0,0,[255,10,0,0])
 const before=Buffer.from(b.data),protectedMask=new Uint8Array(256);protectedMask[14+14*16]=1
 const d=diagnosePixelRefinement(b,{protectedMask})
 assert.equal(d.counts.transparentRgb,1)
 assert.equal(d.counts.partialAlpha.total,1);assert.equal(d.counts.partialAlpha.editable,0)
 assert.equal(d.components.four.count,10);assert.equal(d.components.eight.count,3)
 assert.ok(d.mask[4+4*16]&F.isolated4);assert.equal(d.mask[4+4*16]&F.isolated8,0)
 assert.ok(d.mask[13+2*16]&F.isolated8);assert.equal(d.grid.status,'abstain')
 assert.deepEqual(b.data,before)
 assert.throws(()=>cleanupPixelSelection(b,{action:'remove-isolated',indices:[4+4*16]}),/noncandidate/)
 assert.throws(()=>cleanupPixelSelection(b,{action:'make-opaque',indices:[14+14*16],protectedMask}),/protected/)
})
test('candidate cleanup is explicit atomic and exact outside selection',()=>{
 const b=bitmap(8,8);dot(b,2,2,[20,30,40,10]);dot(b,6,5,[55,66,77,110]);dot(b,0,0,[200,200,200,0])
 const before=Buffer.from(b.data)
 const r=cleanupPixelSelection(b,{action:'make-opaque',indices:[18,18]})
 const expected=Buffer.from(before);expected[18*4+3]=255
 assert.deepEqual(r.image.data,expected);assert.equal(r.changedPixels,1)
 assert.equal(r.changedMask.reduce((a,v)=>a+v,0),1);assert.deepEqual(b.data,before)
 assert.throws(()=>cleanupPixelSelection(b,{action:'remove-partial',indices:[18,0]}),/noncandidate/)
 assert.deepEqual(b.data,before)
 const removed=cleanupPixelSelection(b,{action:'remove-partial',indices:[46]})
 expected.set(before);expected.fill(0,46*4,47*4);assert.deepEqual(removed.image.data,expected)
 assert.throws(()=>cleanupPixelSelection(b,{action:'remove-partial',indices:[64]}),/noncandidate/)
})
test('opaque blend heuristic requires coherent opposing opaque neighborhoods',()=>{
 const b=bitmap(9,9),a=[20,30,40,255],c=[220,190,160,255],m=[120,110,100,255]
 for(let y=1;y<8;y++)for(let x=1;x<8;x++)dot(b,x,y,x<4?a:c)
 dot(b,4,4,m)
 const d=diagnosePixelRefinement(b)
 assert.ok(d.mask[4+4*9]&F.opaqueBlend)
 dot(b,4,5,m)
 assert.equal(diagnosePixelRefinement(b).mask[4+4*9]&F.opaqueBlend,0)
 assert.throws(()=>cleanupPixelSelection(b,{action:'replace-blend',indices:[40]}),/manual editing/)
})
test('local mixed periods with one residual, flat/sparse windows abstain',()=>{
 const b=bitmap(64,32)
 grid(b,0,0,2,16,16);grid(b,32,0,3,10,10)
 dot(b,11,11,[2,3,4,255])
 const d=diagnosePixelRefinement(b)
 assert.equal(d.grid.status,'mixed-grid-candidate')
 assert.ok(d.grid.groups.some(g=>g.scale===2));assert.ok(d.grid.groups.some(g=>g.scale===3))
 assert.ok(d.mask[11+11*64]&F.mixel);assert.equal(d.counts.mixel.total,1)
 const c=bitmap(32,32)
 for(let y=1;y<30;y++)for(let x=2;x<30;x++)dot(c,x,y)
 assert.equal(diagnosePixelRefinement(c).grid.status,'abstain')
})
test('bounds and protected mask validation',()=>{
 const b=bitmap(4,4)
 assert.throws(()=>diagnosePixelRefinement(b,{protectedMask:new Uint8Array(15)}),/Protection mask/)
 assert.throws(()=>diagnosePixelRefinement(b,{smallComponentMax:17}),/threshold/)
 assert.throws(()=>diagnosePixelRefinement({w:2049,h:1,data:new Uint8Array(2049*4)}),/2048/)
 assert.throws(()=>diagnosePixelRefinement({w:4,h:4,data:new Uint8Array(12)}),/RGBA/)
})
test('isolated removal protects the entire small eight-connected component',()=>{
 const b=bitmap(8,8),p=new Uint8Array(64)
 dot(b,2,2);dot(b,3,3);dot(b,4,4);p[27]=1
 const d=diagnosePixelRefinement(b,{protectedMask:p})
 assert.equal(d.counts.isolated8.total,3);assert.equal(d.counts.isolated8.editable,0)
 assert.ok(d.mask[18]&F.protectedComponent)
 assert.throws(()=>cleanupPixelSelection(b,{action:'remove-isolated',indices:[18],protectedMask:p}),/protected connected component/)
 const clean=cleanupPixelSelection(b,{action:'remove-isolated',indices:[18]})
 assert.equal(clean.changedPixels,1)
})
