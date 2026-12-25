import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {decode} from '../core/raster.js'
import {runPilot} from '../scripts/python-structural-rock-pilot/pilot.js'
test('authored structural rock: native editable draw replay, source/shadow/metadata preserve and actual critic-scene replacement',async t=>{
 const d=await mkdtemp(join(tmpdir(),'structural-rock-'));t.after(()=>rm(d,{recursive:true,force:true}))
 const r=await runPilot(d)
 const expected=JSON.parse(await readFile(new URL('../sample/python-structural-rock-pilot/report.json',import.meta.url),'utf8'))
 assert.deepEqual(r,expected)
 assert.ok(r.silhouetteDifference>20&&r.alphaAdded>0&&r.alphaRemoved>0)
 assert.equal(r.artisticScore,null);assert.equal(r.reward,null)
 assert.ok(r.sourceExact&&r.hiddenOriginalLayersRecoverExact&&r.originalShadowExact&&r.metadataExact&&r.editableReopenExact&&r.sceneReopenExact&&r.otherScenePixelsExact)
 for(const f of ['source-rock.png','before-relief-rock.png','after-rock.png','context-before.png','context-after.png','context-before-after-1x.png','context-before-after-4x.png','native-before-after-1x.png','native-before-after-4x.png'])assert.deepEqual(await readFile(join(d,f)),await readFile(new URL('../sample/python-structural-rock-pilot/'+f,import.meta.url)))
 const before=decode(await readFile(join(d,'source-rock.png'))),after=decode(await readFile(join(d,'after-rock.png')))
 let adds=0,removes=0
 for(let i=0;i<before.data.length;i+=4){if(!before.data[i+3]&&after.data[i+3])adds++;if(before.data[i+3]&&!after.data[i+3])removes++}
 assert.equal(adds,r.alphaAdded);assert.equal(removes,r.alphaRemoved)
 const A=decode(await readFile(join(d,'context-before.png'))),B=decode(await readFile(join(d,'context-after.png')))
 let changed=0
 for(let i=0;i<A.w*A.h;i++)if(A.data.readUInt32BE(i*4)!==B.data.readUInt32BE(i*4)){
  const x=i%A.w,y=Math.floor(i/A.w)
  assert.ok(x>=332&&x<372&&y>=261&&y<293);changed++
 }
 assert.equal(changed,r.sceneChangedPixels)
})
