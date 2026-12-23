import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {decode} from '../core/raster.js'
const dir=new URL('./fixtures/reference-material-pro/',import.meta.url),read=n=>readFileSync(new URL(n,dir))
const heldIds=['material-f','material-g','material-h']
for(const id of heldIds)test(id+' native SDK source and exclusive authored material masks are frozen',()=>{
 const data=read(id+'.png'),truth=JSON.parse(read(id+'.json')),raster=decode(data)
 assert.equal(createHash('sha256').update(data).digest('hex'),truth.sha256)
 assert.deepEqual([raster.w,raster.h],[56,56])
 const labels=Object.keys(truth.counts),masks=Object.fromEntries(labels.map(l=>[l,decode(read(id+'-'+l+'.png'))]))
 const counts=Object.fromEntries(labels.map(l=>[l,0])),guard=new Set()
 for(const [x,y,w,h] of truth.guards)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)guard.add(j*56+i)
 assert.equal(guard.size,truth.counts.guard)
 for(let i=0;i<56*56;i++){
  const actual=labels.filter(l=>masks[l].data[i*4+3]===255)
  if(!raster.data[i*4+3])assert.deepEqual(actual,[])
  else{assert.deepEqual(actual,[truth.owner[i]]);counts[truth.owner[i]]++}
  assert.equal(guard.has(i),truth.owner[i]==='guard')
 }
 assert.deepEqual(counts,truth.counts)
})
test('18 author-reviewed training selections: independent origins, opaque pixels, no heldout source reuse',()=>{
 const training=JSON.parse(read('training/reviewed-training.json'))
 const holdouts=heldIds.map(id=>JSON.parse(read(id+'.json')).sha256)
 const origins=new Set(),rootCounts={wood:new Set(),glass:new Set(),metal:new Set(),other:new Set()}
 let samples=0
 for(const row of training){
  assert.ok(!origins.has(row.origin));origins.add(row.origin)
  const source=read('training/'+row.source)
  assert.equal(createHash('sha256').update(source).digest('hex'),row.sha256)
  assert.ok(!holdouts.includes(row.sha256))
  const art=decode(source)
  for(const sample of row.samples){
   samples++;rootCounts[sample.material].add(row.origin)
   const selected=new Set()
   for(const [x,y,w,h] of sample.rectangles)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
    assert.ok(i>=0&&j>=0&&i<art.w&&j<art.h)
    const k=j*art.w+i;assert.equal(art.data[4*k+3],255)
    assert.ok(!selected.has(k));selected.add(k)
   }
   assert.equal(selected.size,sample.pixels);assert.ok(sample.pixels>=8)
  }
 }
 assert.equal(samples,18);assert.equal(origins.size,6)
 for(const m of Object.keys(rootCounts))assert.ok(rootCounts[m].size>=2,m)
})
