import test from 'node:test'
import assert from 'node:assert/strict'
import {bitmap,set} from '../core/raster.js'
import {detectApproximatePixelGrid,unzoomApproximatePixelGrid} from '../core/pixel-grid-approx.js'
import {detectNativePixelGrid} from '../core/pixel-grid-refinement.js'

const palette={a:[103,61,41,255],b:[121,143,79,255],c:[231,165,87,255],d:[36,105,135,255],s:[74,108,121,127]}
const rows=['..aa.....','.abca....','aabbca...','a.scca..d','aaabbc.dd','.abbddddd','...dd.d..']
function shape(){
 const out=bitmap(rows[0].length,rows.length)
 for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++)if(rows[y][x]!=='.')set(out,x,y,palette[rows[y][x]])
 return out
}
function zoom(native,k,pad=[0,0,0,0]){
 const [l,t,r,b]=pad,out=bitmap(native.w*k+l+r,native.h*k+t+b)
 for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++)set(out,x,y,[7,99,231,0])
 for(let y=0;y<native.h*k;y++)for(let x=0;x<native.w*k;x++){
  const src=(Math.floor(y/k)*native.w+Math.floor(x/k))*4,pos=((y+t)*out.w+x+l)*4
  if(native.data[src+3])native.data.copy(out.data,pos,src,src+4)
 }
 return out
}
function corrupt(out,k,pad){
 const [l,t]=pad
 set(out,l+2*k+1,t+2*k+1,[105,63,42,255])
 set(out,l+2*k+1,t+3*k+1,[74,108,121,126])
 // One misclassified alpha pixel, located inside a mostly transparent block.
 set(out,l+1,t+1,[34,55,66,12])
}
const canonicalize=im=>{
 const out=Buffer.from(im.data)
 for(let i=0;i<out.length;i+=4)if(!out[i+3])out.fill(0,i,i+4)
 return out
}

test('corrupted NN with asymmetric transparent padding recovers explicit majority blocks and counts exact canonical losses',()=>{
 const source=shape(),pad=[7,3,4,2],k=5,im=zoom(source,k,pad)
 corrupt(im,k,pad)
 const before=Buffer.from(im.data)
 assert.equal(detectNativePixelGrid(im).status,'abstain')
 const result=detectApproximatePixelGrid(im)
 assert.equal(result.status,'candidate')
 const c=result.candidates[0]
 assert.equal(c.scale,k);assert.equal(c.phaseX,2);assert.equal(c.phaseY,3)
 assert.deepEqual(c.crop,{x:7,y:3,width:45,height:35})
 assert.ok(c.confidence.score>.9);assert.equal(c.confidence.kind,'heuristic-not-probability')
 const out=unzoomApproximatePixelGrid(im,c)
 assert.deepEqual(out.image,source)
 assert.equal(out.canonicalReconstructionExact,false)
 const expanded=zoom(out.image,k,pad),a=canonicalize(im),b=canonicalize(expanded)
 let changed=0,alpha=0,visible=0,absolute=0,alphaAbsolute=0
 for(let i=0;i<a.length;i+=4){
  if(!a.subarray(i,i+4).equals(b.subarray(i,i+4)))changed++
  if(a[i+3]!==b[i+3])alpha++
  if(a[i+3]||b[i+3])visible++
  alphaAbsolute+=Math.abs(a[i+3]-b[i+3])
  for(let j=0;j<4;j++)absolute+=Math.abs(a[i+j]-b[i+j])
 }
 assert.equal(out.loss.changedPixels,changed);assert.equal(changed,3)
 assert.equal(out.loss.alphaChangedPixels,alpha);assert.equal(alpha,2)
 assert.equal(out.loss.visibilityChangedPixels,1)
 assert.equal(out.loss.visibleUnionPixels,visible)
 assert.equal(out.loss.rgbaAbsoluteDelta,absolute)
 assert.equal(out.loss.alphaAbsoluteDelta,alphaAbsolute)
 assert.deepEqual(im.data,before)
 assert.deepEqual(detectApproximatePixelGrid(im),result)
 assert.throws(()=>unzoomApproximatePixelGrid(im,{...c,crop:{...c.crop,x:8}}),/no longer/)
 assert.throws(()=>unzoomApproximatePixelGrid(im,{scale:k,phaseX:2,phaseY:3}),/Choose a reviewed/)
})

test('harmonic alternatives are reported, not picked; exact pathway stays separate',()=>{
 const source=shape(),k=6,pad=[5,3,4,2],im=zoom(source,k,pad)
 assert.equal(detectApproximatePixelGrid(im).reason,'exact-grid-available')
 corrupt(im,k,pad)
 const r=detectApproximatePixelGrid(im)
 assert.equal(r.status,'ambiguous')
 assert.deepEqual(r.candidates.map(c=>c.scale),[6,3,2])
 assert.deepEqual(r.candidates[0].harmonicScales,[3,2])
 assert.deepEqual(unzoomApproximatePixelGrid(im,r.candidates[0]).image,source)
 const half=unzoomApproximatePixelGrid(im,r.candidates.find(c=>c.scale===3)).image
 assert.deepEqual(half.data,canonicalize(zoom(source,2)))
})

test('mixed-size, native noisy, no-majority, flat and stripe evidence abstain',()=>{
 const n=bitmap(96,96)
 let state=7
 for(let i=0;i<n.data.length;i+=4){
  state=(Math.imul(state,1664525)+1013904223)>>>0;n.data.set([state&255,(state>>>8)&255,(state>>>16)&255,255],i)
 }
 const solid=bitmap(64,64);solid.data.fill(255)
 const stripe=bitmap(64,64)
 for(let x=0;x<64;x++)for(let y=0;y<64;y++)set(stripe,x,y,Math.floor(x/4)%2?palette.a:palette.c)
 const mixed=bitmap(84,60)
 for(const [part,offset] of [[zoom(shape(),4),0],[zoom(shape(),5),38]]){
  for(let y=0;y<part.h;y++)part.data.copy(mixed.data,(y*mixed.w+offset)*4,y*part.w*4,(y+1)*part.w*4)
 }
 const tie=zoom(shape(),3)
 for(let x=0;x<3;x++)for(let y=0;y<3;y++)set(tie,x+6,y+6,[x*55+32,y*67+20,44,255])
 for(const im of [shape(),n,solid,stripe,mixed,tie,bitmap(20,20)])assert.equal(detectApproximatePixelGrid(im).status,'abstain')
})

test('opaque partial crop and malformed or oversized input fail closed',()=>{
 const source=shape()
 for(let i=0;i<source.data.length;i+=4)if(!source.data[i+3])source.data.set(palette.d,i)
 const im=zoom(source,5)
 set(im,12,12,palette.b)
 const clipped=bitmap(im.w-1,im.h)
 for(let y=0;y<im.h;y++)im.data.copy(clipped.data,y*clipped.w*4,y*im.w*4+4,(y+1)*im.w*4)
 assert.equal(detectApproximatePixelGrid(clipped).status,'abstain')
 assert.throws(()=>detectApproximatePixelGrid({w:2049,h:1,data:Buffer.alloc(8196)}),/2048×2048/)
 assert.throws(()=>detectApproximatePixelGrid({w:1,h:1,data:Buffer.alloc(0)}),/RGBA frame/)
})
