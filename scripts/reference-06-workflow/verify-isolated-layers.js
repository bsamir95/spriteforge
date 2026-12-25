// Source-only validation: exercise the real optional Python plugin on the
// reviewed editable archives, checking layer identity against exported pixels.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
const root=process.argv[2]??'sample/reference-06-workflow/heldout-materials'
const output=process.argv[3]??join(root,'python-layer-runtime-proof.json')
assert.ok(process.env.SPRITEFORGE_TEST_PYTHON,'Set optional Python interpreter')
process.env.SPRITEFORGE_PYTHON_ANALYSIS='1'
process.env.SPRITEFORGE_PYTHON_EXECUTABLE=process.env.SPRITEFORGE_TEST_PYTHON
const {Engine}=await import('../../core/index.js')
const e=new Engine(':memory:')
const go=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const frozen=JSON.parse(readFileSync(join(root,'frozen-fixtures.json'),'utf8'))
const report=[],sha=b=>createHash('sha256').update(b).digest('hex')
try{
 for(const f of frozen.rows){
  const projectId=go('project.create',{name:'Python layer proof '+f.slug}).result.id
  const data=readFileSync(join(root,f.slug+'-reviewed.sfasset.zip')).toString('base64')
  const review=go('editable_asset.preview',{projectId,data})
  const assetId=go('editable_asset.restore',{projectId,data,fingerprint:review.result.fingerprint,expectedVersion:review.version}).result.assetId
  const a=e.store.load(projectId).p.assets[assetId]
  const before=e.store.load(projectId)
  const rows=[]
  for(const [i,p] of f.parts.entries()){
   const layer=a.layers.find(l=>l.name===p.name);assert.ok(layer)
   const result=go('python_analysis.inspect',{projectId,assetId,layerId:layer.id,frames:[0],alphaThreshold:255}).result
   const png=PNG.sync.read(readFileSync(join(root,f.slug+'-reviewed-part-'+i+'.png')))
   let count=0;for(let j=3;j<png.data.length;j+=4)count+=Number(png.data[j]===255)
   const frame=result.analysis.frames[0]
   assert.equal(result.scope,'isolated-layer');assert.equal(frame.rgbaSha256,sha(png.data));assert.equal(frame.visible,count);assert.equal(frame.opaque,count)
   rows.push({part:p.name,pixels:count,components8:frame.components8,holes4:frame.holes4,rgbaSha256:frame.rgbaSha256})
  }
  assert.deepEqual(e.store.load(projectId),before)
  report.push({slug:f.slug,layers:rows})
 }
 writeFileSync(output,JSON.stringify({scope:'actual optional Python/OpenCV plugin; separate restored native material layers',assets:report.length,layers:report.reduce((s,x)=>s+x.layers.length,0),sourceUnchanged:true,report},null,2)+'\n')
 console.log('Optional Python: '+report.length+' reviewed archives, '+report.reduce((s,x)=>s+x.layers.length,0)+' exact native layer reports.')
}finally{e.store.db.close()}
