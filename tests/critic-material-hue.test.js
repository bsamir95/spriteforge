import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {bitmap,hex,decode} from '../core/raster.js'
import {hueDifference,oklch,planMaterialHue,previewMaterialHue} from '../scripts/critic-refinement/material-hue.js'
import {foliageRamp,stoneRamp,proposedFoliageColors,runMaterialHuePilot} from '../scripts/critic-refinement/material-hue-pilot.js'

const source=foliageRamp.map(r=>r.color),allowed=[...source,...proposedFoliageColors]
const policy={ramp:foliageRamp,approvedPalette:allowed,materialPalette:allowed}
const pixel=(im,i)=>hex(im.data.subarray(i*4,i*4+4))
function fixture(width,colors){
 const im=bitmap(width,colors.length/width)
 for(let i=0;i<colors.length;i++){
  im.data.set(Buffer.from(colors[i].slice(1),'hex'),i*4);im.data[i*4+3]=255
 }
 return im
}
test('signed hue wrap and gray stability use existing core color conversion',()=>{
 assert.equal(hueDifference(355,5),10);assert.equal(hueDifference(5,355),-10)
 assert.equal(hueDifference(360,8),8)
 for(const c of ['#000000','#808080','#ffffff','#6b6870'])assert.equal(oklch(c).h,null)
 assert.ok(oklch('#FF0000').c>.2)
})
test('existing lock rejects all changes rather than substituting foreign materials',()=>{
 const plan=planMaterialHue({...policy,approvedPalette:source,materialPalette:allowed})
 assert.equal(plan.status,'abstain');assert.match(plan.reason,/no-approved-hue-target/)
 const foreign=planMaterialHue({...policy,materialPalette:source,approvedPalette:allowed})
 assert.equal(foreign.status,'abstain')
})
test('approved candidate selection preserves endpoints, material roles, luminance and exact RGB',()=>{
 const plan=planMaterialHue(policy)
 assert.equal(plan.status,'preview')
 assert.deepEqual(plan.rows.map(r=>r.to),[source[0],source[1],...proposedFoliageColors,source[4]])
 assert.ok(plan.rows[2].achievedHueDegrees>10&&plan.rows[3].achievedHueDegrees<-10)
 assert.ok(plan.rows.every((r,i)=>!i||r.after.l>=plan.rows[i-1].after.l+.008))
 assert.ok(plan.rows.every(r=>Math.abs(r.after.c-r.before.c)<=.025&&Math.abs(r.after.l-r.before.l)<=.018))
 assert.equal(plan.rows[0].from,plan.rows[0].to)
 assert.equal(plan.rows.at(-1).from,plan.rows.at(-1).to)
 assert.deepEqual(planMaterialHue({...policy,materialPalette:[...allowed].reverse()}),plan)
})
test('near-neutral granite abstains, invalid or out-of-gamut RGB and endpoint shifts rejected',()=>{
 const stone=stoneRamp.map(r=>r.color)
 const neutral=planMaterialHue({ramp:stoneRamp,approvedPalette:stone,materialPalette:stone})
 assert.equal(neutral.reason,'neutral-hue-undefined:shadow')
 assert.throws(()=>planMaterialHue({...policy,approvedPalette:[...allowed,'#1000000']}))
 assert.throws(()=>planMaterialHue({...policy,ramp:[{...foliageRamp[0],hueDelta:12},...foliageRamp.slice(1)]}))
 assert.throws(()=>planMaterialHue({...policy,ramp:foliageRamp.map((r,i)=>i===2?{...r,hueDelta:31}:r)}))
 assert.throws(()=>planMaterialHue({...policy,ramp:[...foliageRamp].reverse()}))
 assert.throws(()=>planMaterialHue({...policy,ramp:foliageRamp.map((r,i)=>i===2?{...r,fixed:true}:r)}))
})
test('native preview only edits explicitly reviewed opaque role pixels, source exact',()=>{
 const im=fixture(3,[source[2],source[2],source[2],source[3],source[3],source[3],source[0],source[1],'#aaaaaa'])
 im.data[4*4+3]=128
 const before=Buffer.from(im.data)
 const reviewedMask=Uint8Array.from([1,0,1,1,1,0,1,1,1]),protectedMask=Uint8Array.from([0,0,1,0,0,0,0,0,0])
 const out=previewMaterialHue(im,policy,{reviewedMask,protectedMask})
 assert.equal(out.status,'preview')
 assert.equal(out.metrics.changedPixels,2)
 assert.equal(pixel(out.after,0),proposedFoliageColors[0])
 assert.equal(pixel(out.after,3),proposedFoliageColors[1])
 for(const i of [1,2,4,5,6,7,8])assert.deepEqual(out.after.data.subarray(i*4,i*4+4),before.subarray(i*4,i*4+4))
 assert.deepEqual(im.data,before)
 assert.throws(()=>previewMaterialHue(im,policy,{reviewedMask:Uint8Array.of(2),protectedMask}))
})
test('merging an existing adjacent distinct swatch abstains and restores preview pixels',()=>{
 const im=fixture(2,[source[2],proposedFoliageColors[0]])
 const out=previewMaterialHue(im,policy,{reviewedMask:Uint8Array.of(1,0),protectedMask:Uint8Array.of(0,1)})
 assert.equal(out.status,'abstain');assert.equal(out.reason,'merged-native-contact')
 assert.deepEqual(out.after.data,im.data);assert.equal(out.metrics.changedPixels,0)
})
test('actual native source archive, SDK overlay, Undo and portable reopen are exact',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'spriteforge-material-hue-'))
 try{
  const r=await runMaterialHuePilot(dir)
  assert.equal(r.tree.metrics.changedPixels,700)
  assert.equal(r.tree.alphaChanges,0);assert.equal(r.tree.protectedChanges,0)
  assert.equal(r.tree.exactSdkOverlay,true);assert.equal(r.tree.portableReopenExact,true)
  assert.equal(r.tree.sourceAndStyleUnchanged,true);assert.equal(r.tree.hideRestoresOriginal,true);assert.equal(r.tree.undoRestoresAlternative,true)
  assert.equal(r.originalPaletteCompatible,false);assert.equal(r.rewardUnits,0)
  const before=decode(readFileSync(join(dir,'tree-before.png')))
  const after=decode(readFileSync(join(dir,'tree-expanded-preview.png')))
  assert.equal(before.w,after.w);assert.equal(before.h,after.h)
  assert.equal(r.rock.decision,'neutral-hue-undefined:shadow')
 }finally{rmSync(dir,{recursive:true,force:true})}
})
