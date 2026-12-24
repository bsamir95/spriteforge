import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {decode} from '../core/raster.js'
import {Engine,list} from '../core/index.js'
const root='sample/material-data-pro'
const read=p=>JSON.parse(readFileSync(p))
const sha=b=>createHash('sha256').update(b).digest('hex')
test('external material pilot freezes licensed source-separated examples and partial review masks',()=>{
 const m=read(root+'/manifest.json'),r=read(root+'/research/evaluation.json'),c=read(root+'/review-masks/catalog.json')
 assert.equal(m.examples.length,35);assert.equal(c.records.length,35)
 assert.equal(r.manifestSha256,sha(readFileSync(root+'/manifest.json')))
 assert.equal(r.weightsSha256,sha(readFileSync(root+'/research/weights.json')))
 assert.equal(m.sources.crawl.license,'CC0-1.0');assert.equal(m.sources.dawnlike.license,'CC-BY-4.0')
 assert.equal(r.status,'research-only');assert.ok(Object.values(r.gateChecks).includes(false))
 assert.equal(r.external.trainImages,17);assert.equal(r.external.testImages,18)
 assert.deepEqual(new Set(m.examples.filter(x=>x.split==='train').map(x=>x.source)),new Set(['crawl']))
 assert.deepEqual(new Set(m.examples.filter(x=>x.split==='test').map(x=>x.source)),new Set(['dawnlike']))
 const copies=read(root+'/native-copies/catalog.json').records
 const names=new Map(Object.entries(c.palette).map(([k,v])=>[v.join(','),k]))
 const seen=new Set()
 for(const x of m.examples){
   assert.equal(sha(readFileSync(x.png)),x.sha256);assert.ok(!seen.has(x.sha256));seen.add(x.sha256)
   const copy=copies.find(c=>c.id===x.id)
   if(copy){assert.equal(copy.sourceSha256,x.sha256);assert.equal(sha(readFileSync(copy.copy)),copy.copySha256);assert.throws(()=>decode(readFileSync(x.png)),/unrecognised content/)}
   const source=decode(readFileSync(copy?.copy??x.png)),record=c.records.find(y=>y.id===x.id)
   const evidence=r.records.find(y=>y.id===x.id)
   assert.equal(sha(source.data),evidence.rgbaSha256)
   const bytes=readFileSync(join(root,'review-masks',record.maskFile)),mask=decode(bytes)
   assert.equal(record.sourceSha256,x.sha256);assert.equal(sha(bytes),record.maskSha256)
   assert.deepEqual([mask.w,mask.h],[source.w,source.h])
   const counts=Object.fromEntries([...names.values()].map(k=>[k,0]))
   let unknown=0
   for(let i=0;i<mask.data.length;i+=4){
     assert.ok([0,255].includes(mask.data[i+3]))
     if(mask.data[i+3]===255){
       assert.equal(source.data[i+3],255)
       const label=names.get([...mask.data.subarray(i,i+3)].join(','));assert.ok(label);counts[label]++
     }else if(source.data[i+3]===255)unknown++
   }
   assert.deepEqual(record.counts,evidence.counts);const unsupported=counts['out-of-scope'];delete counts['out-of-scope']
   assert.deepEqual(counts,record.counts);assert.equal(unsupported,record.unsupported);assert.equal(unknown,record.unassessedOpaque)
 }
 assert.ok(r.external.testUnassessedOpaquePixels>0)
 assert.ok(r.enrichedOnSameExternalHoldout.accepted.acceptedAccuracy < r.oldV3OnSameExternalHoldout.accepted.acceptedAccuracy)
 assert.ok(!list().some(t=>t.name==='python_analysis.predict_material'||t.name.startsWith('material_learning.')))
})
test('review mask can be opened as native editable SpriteForge pixels, corrected and undone without source writes',async()=>{
 const m=read(root+'/manifest.json'), x=m.examples.find(x=>x.id==='dawnlike-28')
 const maskBytes=readFileSync(root+'/review-masks/'+x.id+'.png'),original=decode(maskBytes)
 const sourceBytes=readFileSync(x.png)
 const e=new Engine(':memory:')
 try{
   const out=await e.execute('image.import',{name:'Editable ceramic review mask',png:maskBytes.toString('base64')});assert.ok(out.ok,out.error?.message)
   const id=out.result.assetId
   const project=()=>e.store.load('woodland').p
   assert.deepEqual(e.store.render(project().assets[id],0).data,original.data)
   const index=original.data.findIndex((v,i)=>i%4===3&&v===255),pixel=(index-3)/4
   const patch=await e.execute('canvas.write_region',{assetId:id,x:pixel%original.w,y:Math.floor(pixel/original.w),width:1,height:1,rgba:Buffer.from([0,0,0,0]).toString('base64')})
   assert.ok(patch.ok,patch.error?.message)
   assert.equal(e.store.render(project().assets[id],0).data[index],0)
   const undo=await e.execute('history.undo',{});assert.ok(undo.ok,undo.error?.message)
   assert.deepEqual(e.store.render(project().assets[id],0).data,original.data)
   assert.deepEqual(readFileSync(x.png),sourceBytes)
 }finally{e.store.db.close()}
})
test('true optional Python review-mask export reproduces all 35 editable masks and rejects invalid color, partial alpha, unknown source',{skip:!process.env.SPRITEFORGE_TEST_PYTHON},()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-review-mask-'))
 try{
   const r=spawnSync(process.env.SPRITEFORGE_TEST_PYTHON,['-B','scripts/material-learning/prepare-review-masks.py',join(dir,'export')],{encoding:'utf8',timeout:20000})
   assert.equal(r.status,0,r.stderr)
   assert.deepEqual(read(join(dir,'export/catalog.json')),read(root+'/review-masks/catalog.json'))
   const code=`import importlib.util,sys,cv2,numpy as np
from pathlib import Path
s=importlib.util.spec_from_file_location('m','scripts/material-learning/review-mask.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
src=np.zeros((2,2,4),np.uint8);src[0,0]=[20,30,40,255];src[0,1]=[20,30,40,128]
p=Path(sys.argv[1])/'bad.png'
for pix,coord in [([1,2,3,255],(0,0)),([184,122,66,128],(0,0)),([184,122,66,255],(0,1))]:
 a=np.zeros_like(src);a[coord]=pix;cv2.imwrite(str(p),cv2.cvtColor(a,cv2.COLOR_RGBA2BGRA))
 try:m.import_mask(p,src);raise AssertionError('bad accepted')
 except ValueError:pass
print('3 invalid mask cases rejected')
`
   const invalid=spawnSync(process.env.SPRITEFORGE_TEST_PYTHON,['-B','-c',code,dir],{encoding:'utf8',timeout:10000})
   assert.equal(invalid.status,0,invalid.stderr);assert.match(invalid.stdout,/3 invalid/)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
