import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {bitmap,png,set} from '../core/raster.js'
const wood=[[136,85,50,255],[155,99,59,255],[178,119,73,255]]
const glass=[[53,114,151,255],[65,137,174,255],[86,159,190,255]]
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const seed=(name,art)=>{const a=call('image.import',{name,png:png(art).toString('base64')}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 const select=(input,mode='alpha',rect={})=>call('selection.create_mask',{assetId:input.assetId,mode,...rect})
 const teach=(input,material)=>call('material_samples.add',{...input,material,descriptor:'appearance-v2',confirmed:true,expectedVersion:select(input).version})
 const eligibility=input=>call('reference_material.eligibility',input).result
 return {e,call,seed,select,teach,eligibility}
}
function patch(art,x,y,colors,w=7,h=7,variant=0,skip=false){
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
  if(skip&&u>=2&&u<=3&&v>=2&&v<=3)continue
  set(art,x+u,y+v,colors[(Math.floor(v/2)+variant)%3])
 }
}
test('donor repair siblings and ancestors cannot be independent reviewed material origins',t=>{
 const {call,seed,select,teach,eligibility}=fixture(t)
 const donor=bitmap(24,12),damaged=bitmap(24,12)
 patch(donor,2,1,wood);patch(damaged,12,1,wood,7,7,0,true)
 // Same donor material with an extra authored timber strip: distinct crop hash,
 // layer hash and asset ID, but not an independent source lineage.
 patch(damaged,20,2,wood,2,5,1)
 const d=seed('Donor wood',donor),target=seed('Damaged wood',damaged)
 teach(d,'wood')
 const version=select(target,'rectangle',{x:14,y:3,width:2,height:2}).version
 const req={...target,donorAssetId:d.assetId,donorLayerId:d.layerId,sourceRect:{x:2,y:1,width:7,height:7},destination:{x:12,y:1},expectedVersion:version}
 const preview=call('reference_repair.preview',req).result;assert.equal(preview.status,'ready')
 const repair=call('reference_repair.apply',{...req,approved:true,fingerprint:preview.fingerprint}).result
 assert.deepEqual(repair.asset.references,[target.assetId,d.assetId])
 const repaired={assetId:repair.assetId,layerId:repair.layerId}
 teach(repaired,'wood')
 for(let n=0;n<2;n++){
  const art=bitmap(24,12);patch(art,3+n,2,glass,7+n,7,n);teach(seed('Independent glass '+n,art),'glass')
 }
 const queryArt=bitmap(24,12);patch(queryArt,1,1,wood,8,8,1)
 const query=seed('Unrelated material query',queryArt)
 const support=eligibility(query)
 const woodRow=support.materials.find(r=>r.material==='wood')
 assert.equal(woodRow.examples,2);assert.equal(woodRow.distinctContentHashes,2)
 assert.equal(woodRow.independentOrigins,1,'two reviewed crops sharing donor lineage must not establish generalization')
 assert.equal(woodRow.eligible,false)
 assert.equal(support.materials.find(r=>r.material==='glass').independentOrigins,2)
 assert.equal(eligibility(target).materials.find(r=>r.material==='wood').examples,1,'related repaired copy excluded when querying its target')
 assert.equal(eligibility(repaired).materials.find(r=>r.material==='wood').examples,0,'donor excluded from its derivative')
 const proposalArgs={...query,materials:['wood','glass'],expectedVersion:call('workspace.inspect').version}
 const proposal=call('reference_material.preview',proposalArgs).result
 assert.equal(proposal.reason,'insufficient-examples');assert.equal(proposal.canApply,false)
 const copy=call('asset.duplicate',{assetId:repaired.assetId}).result.asset,descendant={assetId:copy.id,layerId:copy.layers[0].id}
 call('draw.set_pixel',{...descendant,x:20,y:7,color:'#825431'})
 teach(descendant,'wood')
 const related=eligibility(query).materials.find(r=>r.material==='wood')
 assert.equal(related.examples,3);assert.equal(related.independentOrigins,1,'transitive descendant still shares donor lineage')
 select(query)
 for(const descriptor of ['legacy','appearance-v2','appearance-v2-local','appearance-v2-adjacency']){
  assert.equal(call('material_samples.classify',{...query,descriptor}).result.material,'unknown')
 }
 // A genuinely independent source restores sufficient evidence.
 const fresh=bitmap(24,12);patch(fresh,2,2,wood,8,7,2);teach(seed('Independent wood',fresh),'wood')
 assert.equal(eligibility(query).materials.find(r=>r.material==='wood').independentOrigins,2)
})

test('different exact grid recoveries of the same uploaded raster are one appearance source after portable restore',t=>{
 const {call,seed,select,teach,eligibility}=fixture(t)
 const rows=['..aa.....','.abca....','aabbca...','a.bcca..b','aaabbc.bb','.abbbbbbb','...bb.b..'],native=bitmap(9,7),scaled=bitmap(36,28)
 for(let y=0;y<7;y++)for(let x=0;x<9;x++){
  const tone='abc'.indexOf(rows[y][x]);if(tone>=0)set(native,x,y,wood[tone])
 }
 for(let y=0;y<28;y++)for(let x=0;x<36;x++){
  native.data.copy(scaled.data,(y*36+x)*4,(Math.floor(y/4)*9+Math.floor(x/4))*4,(Math.floor(y/4)*9+Math.floor(x/4))*4+4)
 }
 const data=png(scaled).toString('base64'),grid=call('pixel_refinement.grid_inspect',{data}).result
 assert.deepEqual(grid.candidates.map(c=>c.scale),[4,2])
 const recovered=[],sourceHashes=[]
 for(const candidate of grid.candidates){
  const args={data,candidate,expectedVersion:call('workspace.inspect').version}
  const p=call('pixel_refinement.grid_preview',args).result
  const r=call('pixel_refinement.grid_create_copy',{...args,fingerprint:p.fingerprint,name:'Grid '+candidate.scale}).result
  recovered.push({assetId:r.assetId,layerId:r.asset.layers[0].id});sourceHashes.push(p.sourceSha256)
  teach(recovered.at(-1),'wood')
 }
 assert.equal(sourceHashes[0],sourceHashes[1])
 assert.notEqual(recovered[0].assetId,recovered[1].assetId)
 const query=seed('Independent query',native)
 // Query exact pixel reuse would independently filter the 4x source, so make
 // its native crop unique before measuring lineage of both grid copies.
 call('draw.set_pixel',{...query,x:0,y:0,color:'#825431'})
 const support=eligibility(query)
 const material=support.materials.find(r=>r.material==='wood')
 assert.equal(material.examples,2);assert.equal(material.distinctContentHashes,2)
 assert.equal(material.independentOrigins,1);assert.equal(material.eligible,false)
 assert.equal(eligibility(recovered[0]).materials.find(r=>r.material==='wood').examples,0)
 const portable=call('project.export_file').result.data,projectId=call('project.import_file',{data:portable}).result.id
 assert.deepEqual(call('reference_material.eligibility',{...query,projectId}).result.materials,support.materials)
})

test('different reviewed preparation sizes of the same PNG share an exact input source identity',t=>{
 const {call,seed,teach,eligibility}=fixture(t)
 const original=bitmap(24,24);patch(original,2,3,wood,18,16,2)
 const data=png(original).toString('base64'),prepared=[],proofs=[]
 for(const size of [32,16]){
  const args={data,width:size,height:size,padding:2}
  const p=call('reference.prepare_preview',args)
  const r=call('reference.prepare_asset',{...args,expectedVersion:p.version,fingerprint:p.result.fingerprint,name:'Prepared '+size}).result
  prepared.push({assetId:r.assetId,layerId:r.asset.layers[0].id})
  proofs.push({asset:r.asset,preview:p.result})
  assert.equal(call('render.preview',{assetId:r.assetId}).result.data,p.result.data)
  teach(prepared.at(-1),'wood')
 }
 const query=seed('Unrelated query',original)
 const material=eligibility(query).materials.find(r=>r.material==='wood')
 assert.equal(material.examples,2);assert.equal(material.distinctContentHashes,2)
 assert.equal(material.independentOrigins,1,'two preparation sizes of the exact same source are one family')
 assert.equal(material.eligible,false)
 assert.equal(eligibility(prepared[0]).materials.find(r=>r.material==='wood').examples,0)
 const metadata=proofs.map(({asset})=>JSON.parse(asset.provenance))
 assert.equal(metadata[0].format,'spriteforge.prepared-reference.v1')
 assert.equal(metadata[0].sourceSha256,metadata[1].sourceSha256)
 assert.equal(metadata[0].sourceSha256,createHash('sha256').update(Buffer.from(data,'base64')).digest('hex'))
 assert.notEqual(proofs[0].preview.fingerprint,proofs[1].preview.fingerprint)
 const portable=call('project.export_file').result.data,projectId=call('project.import_file',{data:portable}).result.id
 assert.equal(call('reference_material.eligibility',{...query,projectId}).result.materials.find(r=>r.material==='wood').independentOrigins,1)
})
