import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bitmap,set,color} from '../core/raster.js'
import {decodeReference} from '../core/reference-decode.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from '../core/pixel-grid-refinement.js'
const palette={a:'#724d32',b:'#778a59',c:'#e1ad62',d:'#4a6c79',s:'#4a6c7980'}
const shapes=[
 ['..aa.....','.abca....','aabbca...','a.bcca..d','aaabbc.dd','.abbddddd','...dd.d..'],
 ['...a....','..aba...','..abbc..','aabbbcc.','a..bc..d','aa.cd.dd','...ddd.d']
]
function ascii(lines){
 const b=bitmap(lines[0].length,lines.length)
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)if(lines[y][x]!=='.')set(b,x,y,color(palette[lines[y][x]]))
 return b
}
function zoom(native,k,pad=[0,0,0,0],dirty=false){
 const [l,t,r,b]=pad,out=bitmap(native.w*k+l+r,native.h*k+t+b)
 if(dirty)for(let i=0;i<out.data.length;i+=4)out.data.set([7,99,231,0],i)
 for(let y=0;y<native.h*k;y++)for(let x=0;x<native.w*k;x++){
  const src=(Math.floor(y/k)*native.w+Math.floor(x/k))*4,at=((y+t)*out.w+x+l)*4
  if(!dirty||native.data[src+3])native.data.copy(out.data,at,src,src+4)
 }
 return out
}
const divisors=k=>Array.from({length:k-1},(_,i)=>i+2).filter(n=>k%n===0).reverse()
test('asymmetric native masks NN2/3/4/5/8/12 recover exact RGBA; divisor ambiguity remains explicit',()=>{
 for(const lines of shapes)for(const k of [2,3,4,5,8,12]){
  const orig=ascii(lines),pad=[k+1,3,2,k-1],up=zoom(orig,k,pad,true),before=Buffer.from(up.data)
  const r=detectNativePixelGrid(up)
  assert.deepEqual(r.candidates.map(c=>c.scale),divisors(k),'grid '+k)
  assert.equal(r.status,divisors(k).length===1?'candidate':'ambiguous')
  const c=r.candidates[0]
  assert.equal(c.phaseX,pad[0]%k);assert.equal(c.phaseY,pad[1]%k)
  assert.ok(r.evidence.transparentRgbCanonicalized>0)
  const result=unzoomExactPixelGrid(up,c)
  assert.ok(result.canonicalReconstructionExact)
  assert.deepEqual(result.image,orig)
  assert.deepEqual(c.transparentPadding,{left:pad[0],top:pad[1],right:pad[2],bottom:pad[3],
   discardedPixels:up.w*up.h-orig.w*orig.h*k*k})
  assert.deepEqual(up.data,before)
  assert.deepEqual(detectNativePixelGrid(up),r)
  if(k>=4&&k%2===0){
    const recovered=unzoomExactPixelGrid(up,r.candidates.find(c=>c.scale===2))
    assert.deepEqual(recovered.image,zoom(orig,k/2))
  }
 }
})
test('uniform partial alpha preserved; noisy partial alpha and mixels abstain',()=>{
 const orig=ascii(shapes[0]);set(orig,2,3,color(palette.s))
 const exact=zoom(orig,3,[2,1,1,2]),detect=detectNativePixelGrid(exact)
 assert.equal(detect.status,'candidate')
 assert.equal(detect.evidence.partialAlphaPixels,9)
 assert.deepEqual(unzoomExactPixelGrid(exact,detect.candidates[0]).image,orig)
 set(exact,9,11,[74,108,121,127])
 assert.equal(detectNativePixelGrid(exact).status,'abstain')
 const contaminated=zoom(ascii(shapes[1]),5,[1,2,3,4])
 set(contaminated,14,14,[99,18,31,255])
 assert.equal(detectNativePixelGrid(contaminated).reason,'no-exact-grid')
 assert.throws(()=>unzoomExactPixelGrid(contaminated,{scale:5,phaseX:1,phaseY:2}),/no longer/)
})
test('native art, stripes, solid, empty, actual JPEG and noisy pixels abstain',()=>{
 assert.equal(detectNativePixelGrid(ascii(shapes[0])).status,'abstain')
 const stripes=bitmap(40,40)
 for(let y=0;y<40;y++)for(let x=0;x<40;x++)set(stripes,x,y,color(palette[(Math.floor(x/4)%2)?'a':'c']))
 assert.equal(detectNativePixelGrid(stripes).reason,'insufficient-two-axis-evidence')
 const solid=bitmap(64,64);solid.data.fill(255)
 assert.equal(detectNativePixelGrid(solid).reason,'insufficient-two-axis-evidence')
 assert.equal(detectNativePixelGrid(bitmap(8,8)).reason,'empty-image')
 for(const name of ['oriented','progressive']){
  const bytes=readFileSync(new URL('./fixtures/reference-potion-'+name+'.jpg',import.meta.url))
  assert.equal(detectNativePixelGrid(decodeReference(bytes).image).status,'abstain')
 }
 const noisy=bitmap(128,128)
 let state=13
 for(let i=0;i<noisy.data.length;i+=4){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  noisy.data.set([state&255,(state>>>8)&255,(state>>>16)&255,255],i)
 }
 assert.equal(detectNativePixelGrid(noisy).reason,'no-exact-grid')
})
test('clipped nontransparent blocks, invalid choices and oversized frames fail closed',()=>{
 const src=zoom(ascii(shapes[0]),5),truncated=bitmap(src.w-1,src.h)
 for(let y=0;y<src.h;y++)src.data.copy(truncated.data,y*truncated.w*4,y*src.w*4+4,(y+1)*src.w*4)
 assert.equal(detectNativePixelGrid(truncated).status,'abstain')
 assert.throws(()=>unzoomExactPixelGrid(src,{scale:5,phaseX:1,phaseY:0}),/no longer/)
 assert.throws(()=>unzoomExactPixelGrid(src),/Choose a reviewed/)
 assert.throws(()=>detectNativePixelGrid({w:2049,h:1,data:Buffer.alloc(8196)}),/2048×2048/)
 assert.throws(()=>detectNativePixelGrid({w:12,h:12,data:Buffer.alloc(4)}),/RGBA frame/)
})
test('fully opaque asymmetric source accepts exact grid without padding',()=>{
 const src=ascii(shapes[1].map(r=>r.replaceAll('.','d'))),im=zoom(src,3,[0,0,0,0]),r=detectNativePixelGrid(im)
 assert.equal(r.status,'candidate')
 assert.deepEqual(r.candidates[0].transparentPadding,{left:0,top:0,right:0,bottom:0,discardedPixels:0})
 assert.deepEqual(unzoomExactPixelGrid(im,r.candidates[0]).image,src)
})

