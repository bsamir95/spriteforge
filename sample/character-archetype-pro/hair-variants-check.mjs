// Real reviewed 8-view mixed hairstyle and wardrobe variants; source not written.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {Engine} from '../../core/index.js'
import {decode,png,resize} from '../../core/raster.js'
const [file,assetId,outArg]=process.argv.slice(2),out=resolve(outArg)
mkdirSync(out,{recursive:true})
const bytes=readFileSync(file),app=studio({database:':memory:'})
try{
 const src=await app.call('project.import_file',{data:bytes.toString('base64')});assert.ok(src.ok,src.error?.message);const projectId=src.result.id
 const go=async(t,args={})=>{const r=await app.call(t,{projectId,...args});assert.ok(r.ok,t+': '+r.error?.message);return r}
 const inspect=async(assetId)=>(await go('asset.inspect',{assetId})).result.asset
 const base=await inspect(assetId),members=base.directionSet.members
 assert.equal(Object.keys(members).length,8)
 const originals=Object.fromEntries(await Promise.all(Object.entries(members).map(async([d,id])=>[d,await inspect(id)])))
 const version=(await go('workspace.inspect')).version
 const palette={name:'Dusk',layers:['Torso','Far upper arm','Near upper arm'],mapping:[['#573d54','#3c4c65'],['#996b80','#657c96'],['#b18492','#8298ad'],['#ca9da0','#a8b6c3'],['#e5d5bd','#dfd8c4']].map(([from,to])=>({from,to}))}
 const equipment=(name,copper)=>({name,layers:[{name:'Hair',visible:false},{name:'Hair Copper Bob',visible:copper},{name:'Hair Ash Braid',visible:!copper},{name:'Hat',visible:!copper},{name:'Bag',visible:!copper}]})
 const params={assetId,name:'Artisan',tag:'walk',position:0,palettes:[palette],equipment:[equipment('Copper bob',true),equipment('Ash braid',false)],preserveExistingEdgeContact:true}
 const preview=await go('character.preview_variants',params);assert.equal(preview.version,version);assert.equal(preview.result.count,2)
 const im=decode(Buffer.from(preview.result.data,'base64'));assert.deepEqual([im.w,im.h],[256,64]);writeFileSync(join(out,'hair-variants-4x.png'),png(resize(im,im.w*4,im.h*4)))
 const result=await go('character.create_variants',{...params,reviewToken:preview.result.reviewToken,expectedVersion:version});assert.equal(result.version,version+1);assert.equal(result.result.assetIds.length,16)
 for(const [d,id] of Object.entries(members))assert.deepEqual(await inspect(id),originals[d])
 const portable=Buffer.from((await go('project.export_file')).result.data,'base64')
 writeFileSync(join(out,'hair-variants.spriteforge'),portable)
 const e=new Engine(':memory:');let frames=0
 try{
 const r=e.call('project.import_file',{data:portable.toString('base64')});assert.ok(r.ok,r.error?.message);const p=e.store.load(r.result.id).p
 for(const variant of result.result.items){const copper=variant.equipment==='Copper bob';for(const [d,id] of Object.entries(variant.directionSet.members)){
 const a=p.assets[members[d]],b=p.assets[id]
 assert.deepEqual(a.skeleton,b.skeleton);assert.deepEqual(a.clips,b.clips);assert.deepEqual(a.anchor,b.anchor);assert.deepEqual(a.pivot,b.pivot)
 for(const [name,visible] of [['Hair',false],['Hair Copper Bob',copper],['Hair Ash Braid',!copper],['Hat',!copper],['Bag',!copper]])assert.equal(b.layers.find(l=>l.name===name).visible,visible)
 for(let i=0;i<a.frames.length;i++){assert.deepEqual(a.frames[i].bonePose,b.frames[i].bonePose);assert.equal(a.frames[i].duration,b.frames[i].duration);for(const name of ['Head','Far boot','Near boot'])assert.deepEqual(e.store.render(a,i,a.layers.find(l=>l.name===name).id).data,e.store.render(b,i,b.layers.find(l=>l.name===name).id).data);frames++}
 }}
 }finally{e.store.db.close()}
 await go('history.undo');const remaining=(await go('workspace.inspect')).result.assets.map(a=>a.id);assert.ok(result.result.assetIds.every(id=>!remaining.includes(id)))
 for(const [d,id] of Object.entries(members))assert.deepEqual(await inspect(id),originals[d]);assert.deepEqual(readFileSync(file),bytes)
 const proof={variants:2,frameChecks:frames,previewNoWrites:true,oneAtomicCommit:true,oneUndoRestoresSource:true,portableReopen:true,exclusiveHairStates:true,validation:preview.result.validation}
 writeFileSync(join(out,'hair-variants-proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(proof)
}finally{app.close()}
