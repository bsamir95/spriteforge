import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {studio} from '../sdk.js'
import {bitmap,set,color} from '../core/raster.js'
import {buildStructuralPacket,pythonStructuralProposal,validateStructuralProposal,prepareStructuralEdit} from '../scripts/python-structural-quality/structural-edit.js'
import {restoreFixture} from '../scripts/python-structural-quality/structural-pilot.js'
const python=process.env.SPRITEFORGE_TEST_PYTHON
const available=Boolean(python)&&spawnSync(python,['--version']).status===0
const opted={skip:available?false:'set SPRITEFORGE_TEST_PYTHON to opt into optional Python tests'}
test('Python detector abstains on holes, protection, foreign ownership, unreviewed candidates and stale commands',opted,()=>{
 const src=bitmap(10,8),ink=color('#28483d'),mask=new Uint8Array(80),guard=new Uint8Array(80)
 for(let y=1;y<7;y++)for(let x=1;x<8;x++)set(src,x,y,ink)
 set(src,4,1,[0,0,0,0]);set(src,4,4,[0,0,0,0]);mask[14]=mask[44]=1
 const packet=()=>buildStructuralPacket(src,src,mask,guard,['#28483d'])
 const p=packet(),r=pythonStructuralProposal(p,python)
 assert.deepEqual(validateStructuralProposal(p,r),[{x:4,y:1,color:'#28483d'}])
 assert.throws(()=>validateStructuralProposal(p,{...r,edits:[{x:4,y:4,color:'#28483d'}]}))
 assert.throws(()=>validateStructuralProposal(p,{...r,edits:[{x:4,y:1,color:'#ff0000'}]}))
 assert.throws(()=>validateStructuralProposal(p,{...r,operation:'shell'}))
 assert.throws(()=>validateStructuralProposal(p,{...r,edits:[...r.edits,...r.edits]}))
 guard[14]=1;const guarded=packet();assert.deepEqual(pythonStructuralProposal(guarded,python).edits,[])
 assert.throws(()=>validateStructuralProposal(guarded,r))
 guard[14]=0;mask[14]=0;assert.deepEqual(pythonStructuralProposal(packet(),python).edits,[])
 mask[14]=1;const foreign={...src,data:Buffer.from(src.data)};set(foreign,3,1,[0,0,0,0])
 assert.deepEqual(pythonStructuralProposal(buildStructuralPacket(src,foreign,mask,guard,['#28483d']),python).edits,[])
})
test('native old oak: two author-reviewed contour pixels only, exact copy, portable and one undo',opted,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const input={...await restoreFixture(app),python}
 const r=await prepareStructuralEdit(app,input);assert.equal(r.status,'review-required')
 assert.deepEqual(r.edits.map(({x,y})=>[x,y]),[[39,8],[17,46]])
 const saved=await r.commit(),read=async id=>(await app.call('render.preview',{assetId:id})).result.data
 const original=await read(input.assetId),after=await read(saved.assetId)
 assert.notEqual(original,after)
 await app.call('history.undo')
 await assert.rejects(()=>app.call('asset.inspect',{assetId:saved.assetId}))
 assert.equal(await read(input.assetId),original)
 const r2=await prepareStructuralEdit(app,input),next=await r2.commit();assert.equal(await read(next.assetId),after)
 const archive=(await app.call('editable_asset.export',{assetId:next.assetId})).result.data
 const p=await app.call('editable_asset.preview',{data:archive})
 const copy=(await app.call('editable_asset.restore',{data:archive,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
 assert.equal(await read(copy),after)
})
test('native rock abstains; protected native oak notch and stale preview cannot be applied',opted,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const rock=await prepareStructuralEdit(app,{...await restoreFixture(app,'rock'),python});assert.equal(rock.status,'abstained')
 const input={...await restoreFixture(app),python}
 await app.call('selection.create_mask',{assetId:input.assetId,mode:'rectangle',x:39,y:8,width:1,height:1})
 await app.call('protected_regions.save',{assetId:input.assetId,name:'Keep authored notch'})
 await app.call('selection.create_mask',{assetId:input.assetId,mode:'clear'})
 const r=await prepareStructuralEdit(app,input);assert.deepEqual(r.edits.map(({x,y})=>[x,y]),[[17,46]])
 await app.call('asset.update',{assetId:input.assetId,patch:{description:'new author revision'}})
 await assert.rejects(r.commit,/version|conflict|changed this project/i)
})
