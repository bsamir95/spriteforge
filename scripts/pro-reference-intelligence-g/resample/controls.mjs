import test from 'node:test'
import assert from 'node:assert/strict'
import {bitmap,color,hex,resize} from '../../../core/raster.js'
import {resampleNative} from './reference-resample.mjs'
const black='#211e25',white='#eee9d5',rust='#be683d',teal='#47777c',palette=[black,white,rust,teal]
const art=(rows)=>{const b=bitmap(rows[0].length,rows.length);for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){const id=Number(rows[y][x]);if(rows[y][x]!=='.')b.data.set(color(palette[id]),(y*b.w+x)*4)}return b}
const one=(b,pins=[])=>resampleNative(b,1,1,palette,pins)
test('exact repeated grid retains all authored colors and holes; input bytes unchanged',()=>{
 const native=art(['.01.','0123','0.30','..2.']),source=resize(native,16,16),snapshot=Buffer.from(source.data)
 for(const pins of [[],[white]])assert.deepEqual(resampleNative(source,4,4,palette,pins).image.data,native.data)
 assert.deepEqual(source.data,snapshot)
})
test('area vote resolves confident majority rather than a center-only rogue color',()=>{
 const src=art(['0000','0000','0020','0000'])
 const r=one(src)
 assert.equal(hex(r.image.data),black);assert.equal(r.metrics.changedColorPixels,1);assert.equal(r.metrics.outputCoverageLossFraction,1/16)
 // One weak source speck is not promoted even if its swatch chosen.
 assert.equal(hex(one(art(['2000','0000','0000','0000']),[rust]).image.data),black)
 assert.equal(hex(one(src,[rust]).image.data),rust) // explicit center swatch is retained
})
test('reviewed minority high-contrast connected stripe promoted when center misses; silhouette untouched',()=>{
 const src=art(['1111','0000','0000','0000']),r=one(src,[white])
 assert.equal(hex(r.image.data),white);assert.equal(r.metrics.detailPromotions,1)
 assert.ok(r.metrics.outputCoverageLossFraction>r.metrics.nearestCoverageLossFraction) // honest cost
 const hole=art(['1111','1000','10.0','1000']),h=one(hole,[white])
 assert.equal(h.image.data[3],0);assert.equal(h.metrics.detailUnrepresentedCells,1)
})
test('conflicting eligible pins do not promote; unresolved split does not invent a color',()=>{
 const src=art(['1111','0000','0000','2222']),r=one(src,[white,rust])
 assert.equal(r.metrics.detailConflicts,1);assert.equal(r.metrics.detailPromotions,0);assert.equal(hex(r.image.data),black)
 const checker=art(['0101','1010','0101','1010'])
 assert.equal(one(checker).metrics.ambiguousCells,1);assert.equal(hex(one(checker).image.data),black)
})
test('non-integer footprint exact overlap gives reproducible color votes, no alpha edits, palette only',()=>{
 const src=art(['0011.','0011.','02222']),a=resampleNative(src,3,2,palette),b=resampleNative(src,3,2,palette)
 assert.deepEqual(a,b);const n=resize(src,3,2)
 for(let i=0;i<n.data.length;i+=4){assert.equal(a.image.data[i+3],n.data[i+3]);if(n.data[i+3])assert.ok(palette.includes(hex(a.image.data.subarray(i,i+4))))}
 assert.ok(a.metrics.outputCoverageLossFraction<=a.metrics.nearestCoverageLossFraction)
})
test('invalid upsize, nonpalette or duplicate detail swatches rejected',()=>{
 const src=art(['00','01'])
 for(const fn of [()=>resampleNative(src,3,3,palette),()=>one(src,['#ffffff']),()=>one(src,[white,white])])assert.throws(fn)
})
