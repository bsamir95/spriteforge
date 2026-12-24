import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {decode} from '../core/raster.js'
import {detectNativePixelGrid} from '../core/pixel-grid-refinement.js'
import {detectApproximatePixelGrid} from '../core/pixel-grid-approx.js'
import {adaptivePalette,applyAdaptivePalette} from '../core/adaptive-palette.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
test('optional native shared lattice and palette QA: actual authored frames + known injected defects', {skip:!python},()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-grid-palette-proof-'))
 try{
  const r=spawnSync(python,['scripts/python-nightly/grid-palette-proof.py',dir],{encoding:'utf8',timeout:10000,maxBuffer:256*1024})
  assert.equal(r.status,0,r.stderr||String(r.error));const proof=JSON.parse(r.stdout)
  assert.equal(proof.cleanGrid.status,'exact-compatible');assert.equal(proof.degradedGrid.status,'repair-review')
  assert.deepEqual(proof.degradedGrid.frames.map(x=>x.nativeRgbaSha256),proof.nativeRgbaHashes)
  const sparse=decode(readFileSync(join(dir,'grid-sparse-fixture.png')))
  assert.equal(detectNativePixelGrid(sparse).status,'abstain')
  assert.equal(detectApproximatePixelGrid(sparse).status,'abstain')
  const noisy=decode(readFileSync(join(dir,'grid-corrupted-fixture.png')))
  assert.equal(detectNativePixelGrid(noisy).status,'abstain')
  const a=detectApproximatePixelGrid(noisy)
  // Existing single-frame recovery is correct but tight-crops away logical
  // margins. Shared reviewed lattice keeps the original 32×32 canvas.
  assert.equal(a.status,'candidate')
  assert.ok(a.candidates.some(x=>x.scale===5&&x.nativeWidth===16&&x.nativeHeight===29))
  assert.equal(proof.degradedGrid.nativeWidth,32);assert.equal(proof.degradedGrid.nativeHeight,32)
  assert.equal(proof.nonMajorityGrid.status,'abstain')
  assert.equal(proof.ordinaryMotionExcursions,14)
  assert.equal(proof.paletteBaseline.triples.reduce((n,t)=>n+t.isolatedSubtleOutOfPaletteCandidates,0),0)
  assert.deepEqual(proof.paletteInjected.triples[0].reviewExamples,[{x:16,y:4,from:'#896047',middle:'#8d6349'}])
  // Existing shared palette can already map this particular synthetic defect.
  // New analysis gives exact temporal review context instead of duplicating it.
  const originals=Array.from({length:7},(_,i)=>decode(readFileSync(`sample/character-native-interaction-pro/fish-right/frame-${i}.png`)))
  const colors=new Set()
  for(const im of originals)for(let p=0;p<im.data.length;p+=4)if(im.data[p+3])colors.add('#'+im.data.subarray(p,p+3).toString('hex'))
  const bad=decode(readFileSync(join(dir,'palette-injected-fixture.png')))
  const inputs=originals.map((x,i)=>i===1?bad:x)
  const map=adaptivePalette(inputs,{maxColors:colors.size,allowedColors:[...colors]})
  const restored=applyAdaptivePalette(bad,map.mapping)
  // Alpha preserved by existing JS; this is an engineered non-palette perturbation.
  assert.equal(map.metrics.changedPixels,1)
  assert.deepEqual(restored.data,originals[1].data)
  console.log('Shared-grid exact ground-truth hashes 8/8 (7 original + sparse), one corrupted-frame tight crop 16×29 vs 32×32 reviewed canvas; original motion excursions 14, zero strict palette candidates; injected defect 1/1 located and existing JS palette restores it.')
 }finally{rmSync(dir,{recursive:true,force:true})}
})
