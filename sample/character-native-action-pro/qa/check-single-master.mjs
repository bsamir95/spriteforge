// Verify every actual layer and frame of a single authored front-view master.
// Writes only proof and explicit copies, never source project.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {decode,region} from '../../../core/raster.js'
const [fileArg,assetId,outArg]=process.argv.slice(2);const out=resolve(outArg);mkdirSync(out,{recursive:true})
const source=readFileSync(fileArg),e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const call=(t,args)=>{let r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId:pid,...a})
 const a=e.store.load(pid).p.assets[assetId];assert.ok(a.skeleton)
 const portable=go('project.export_file'),opened=call('project.import_file',{data:portable.data}).id,b=e.store.load(opened).p.assets[assetId]
 const normalized=({projectId,...x})=>x;assert.deepEqual(normalized(a),normalized(b))
 let layerRenders=0;const images=[]
 for(let i=0;i<a.frames.length;i++){const im=e.store.render(a,i);assert.deepEqual(im,e.store.render(b,i));images.push(im);for(const l of a.layers){assert.deepEqual(e.store.render(a,i,l.id),e.store.render(b,i,l.id));layerRenders++}}
 const packs={}
 for(const engine of ['godot','phaser']){const bytes=Buffer.from(go('export.engine',{engine,ids:[assetId]}).data,'base64');writeFileSync(join(out,engine+'.zip'),bytes);packs[engine]=unzipSync(bytes)}
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
 const atlas=decode(Buffer.from(packs.godot['atlas.png'])),clips=JSON.parse(Buffer.from(packs.godot['animations.json']));let frames=0
 for(const c of clips){const src=a.clips.find(x=>x.tag===c.tag);assert.ok(src);assert.equal(c.loop,src.loop);assert.deepEqual(c.frames.map(f=>f.index),src.order??a.frames.flatMap((f,i)=>f.tag===c.tag?[i]:[]));for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),images[f.index]);assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event||null,a.frames[f.index].event||null);assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot);frames++}}
 const proof={sourceHash:sha(source),assetId,canvas:[a.width,a.height],direction:clips[0].direction,tags:clips.map(c=>({tag:c.tag,count:c.frames.length,loop:c.loop})),frames,allNativeLayerRenders:layerRenders,portableExact:true,sourceUnchanged:true,engineParity:true}
 assert.deepEqual(readFileSync(fileArg),source);writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(proof)
}finally{e.store.db.close()}
