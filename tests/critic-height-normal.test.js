import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {bitmap,get,decode} from '../core/raster.js'
import {authoredGuide,normalsFromGuide,runHeightPilot} from '../scripts/critic-refinement/height-normal.js'

test('authored height plane analytic normal: raster Y down maps to tangent Y+, unknown boundary and alpha exact',()=>{
 const src=bitmap(7,7)
 for(let i=0;i<49;i++)src.data.set([100,100,100,255],i*4)
 src.data.set([0,0,0,0],0);src.data.set([100,100,100,127],4)
 const untouched=Buffer.from(src.data)
 const region={name:'plane',polygon:[[0,0],[7,0],[7,7],[0,7]],origin:[3,3],base:127,dx:10,dy:15}
 const {guide,regions}=authoredGuide(src,src,[],['#646464'],[region])
 assert.equal(regions[0],0);assert.equal(regions[1],0)
 const {normal,known}=normalsFromGuide(src,guide,regions,{depth:4})
 const gx=40/255,gy=60/255,n=Math.hypot(gx,gy,1),enc=v=>Math.round((1+v)*127.5)
 assert.deepEqual(get(normal,3,3),[enc(-gx/n),enc(gy/n),enc(1/n),255])
 assert.deepEqual(get(normal,6,3),[128,128,255,255])
 assert.deepEqual(get(normal,0,0),[0,0,0,0])
 assert.deepEqual(get(normal,1,0),[128,128,255,127])
 assert.equal(get(known,3,3)[3],255)
 assert.equal(get(known,6,3)[3],0)
 assert.deepEqual(src.data,untouched)
 const reversed=authoredGuide(src,src,[],['#646464'],[{...region,dx:-10,dy:-15}])
 const N=normalsFromGuide(src,reversed.guide,reversed.regions,{depth:4}).normal
 assert.deepEqual(get(N,3,3),[enc(gx/n),enc(-gy/n),enc(1/n),255])
 assert.throws(()=>authoredGuide(src,src,[],['#646464'],[region,region]),/Overlapping/)
 assert.throws(()=>authoredGuide(src,src,[],['#646464'],[{...region,base:300}]),/out of range/)
 guide.data[4*24+1]=0;assert.throws(()=>normalsFromGuide(src,guide,regions))
})
test('native Split Granite authored guide SDK pilot is palette-safe, reversible and deterministic',async t=>{
 const out=await mkdtemp(join(tmpdir(),'height-normal-'));t.after(()=>rm(out,{recursive:true,force:true}))
 const r=await runHeightPilot(out),expected=JSON.parse(await readFile(new URL('../sample/critic-refinement/height-normal/report.json',import.meta.url),'utf8'))
 assert.deepEqual(r,expected)
 assert.ok(r.changed>0&&r.knownPixels>0&&r.unknownVisibleFlatPixels>0)
 const a=decode(await readFile(join(out,'rock-original.png'))),n=decode(await readFile(join(out,'rock_n.png')))
 for(let i=0;i<a.data.length;i+=4){assert.equal(n.data[i+3],a.data[i+3]);if(!a.data[i+3])assert.equal(n.data.readUInt32BE(i),0)}
 for(const file of ['rock-relief.png','rock-height.png','rock_n.png','rock-normal-known.png','rock-comparison-4x.png']){
  assert.deepEqual(await readFile(join(out,file)),await readFile(new URL('../sample/critic-refinement/height-normal/'+file,import.meta.url)))
 }
})
