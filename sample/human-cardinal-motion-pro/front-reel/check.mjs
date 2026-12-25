// Independent portable-file inspection: never invokes the authoring replay.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {unzipSync} from 'fflate'
import {decode,region} from '../../../core/raster.js'
const base=process.argv[2]??'output/human-cardinal-front-fishing/editable.spriteforge',out=process.argv[3]??'output/human-cardinal-front-reel',proof=JSON.parse(fs.readFileSync(out+'/proof.json')),poses=JSON.parse(fs.readFileSync(new URL('./poses.json',import.meta.url))),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const load=file=>{const bytes=fs.readFileSync(file),r=e.call('project.import_file',{data:bytes.toString('base64')});assert.ok(r.ok);return{bytes,project:e.store.load(r.result.id).p}}
const visible=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3]));const contact=(a,b,diagonal=false)=>[...a].some(i=>[...b].some(j=>diagonal?Math.abs(i%32-j%32)<=1&&Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1:Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
try{
 const old=load(base),next=load(out+'/editable.spriteforge');assert.equal(sha(old.bytes),proof.sourceHash);assert.equal(sha(next.bytes),proof.archiveSha256)
 const s=old.project.assets[proof.sourceId],a=next.project.assets[proof.assetId],roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id]));assert.equal(s.frames.length,95);assert.equal(a.frames.length,101);assert.deepEqual(s.clips,a.clips.slice(0,s.clips.length));assert.deepEqual(s.skeleton.bones,a.skeleton.bones)
 let oldLayers=0;for(let i=0;i<s.frames.length;i++){assert.deepEqual(e.store.render(s,i),e.store.render(a,i));for(const l of s.layers){assert.deepEqual(e.store.render(s,i,l.id),e.store.render(a,i,roles[l.name]));oldLayers++}}assert.equal(oldLayers,2660)
 const clip=a.clips.find(c=>c.tag==='fish-reel');assert.equal(clip.loop,false);assert.equal(clip.direction,'down');assert.deepEqual(clip.order,[95,96,97,98,99,100]);assert.deepEqual(clip.order.map(i=>a.frames[i].duration),[140,120,140,135,170,210]);assert.deepEqual(clip.order.flatMap(i=>a.frames[i].event?[{i,event:a.frames[i].event}]:[]),[{i:97,event:'fishing_reel'}]);assert.deepEqual(e.store.render(a,95),e.store.render(s,94));assert.deepEqual(e.store.render(a,100),e.store.render(s,84))
 const rows=[];for(const [j,i]of clip.order.entries()){
  const f=a.frames[i],p=poses[j],owner=new Map;for(const id of f.layerOrder)for(const k of visible(e.store.render(a,i,id)))owner.set(k,id)
  const mine=name=>new Set([...owner].filter(([,id])=>id===roles[name]).map(([k])=>k)),rod=mine('Fishing rod'),line=mine('Fishing line'),bobber=mine('Fishing bobber'),near=mine('Near hand'),far=mine('Far hand'),reel=new Set;
  if(p.reel){const [x,y]=p.reel;for(const k of [y*32+x,y*32+x+1,(y+1)*32+x])if(rod.has(k))reel.add(k)}
  assert.ok(contact(rod,near));assert.ok(contact(rod,line,true));assert.ok(contact(line,bobber,true));if(p.support)assert.ok(contact(far,reel));
  const body={...a,layers:a.layers.filter(l=>!l.name.startsWith('Fishing ')),frames:a.frames.map(f=>({...f,layerOrder:f.layerOrder?.filter(id=>!a.layers.find(l=>l.id===id).name.startsWith('Fishing '))}))};const b=visible(e.store.render(body,i)),todo=[b.values().next().value];b.delete(todo[0]);while(todo.length){const k=todo.pop();for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=k%32+dx,y=Math.floor(k/32)+dy;if(x>=0&&x<32&&y>=0&&y<32&&b.delete(y*32+x))todo.push(y*32+x)}}assert.equal(b.size,0)
  const im=e.store.render(a,i);let edge=0,partial=0;for(const k of visible(im)){if(k%32===0||k%32===31||k<32||k>=992)edge++;if(im.data[4*k+3]!==255)partial++}assert.equal(edge,0);assert.equal(partial,0);rows.push({frame:i,nearPalmRod:true,supportPalmReel:p.support?true:null,visibleReelPixels:reel.size,rodLine:true,lineBobber:true,bodyConnected:true,edge,partial})
 }
 const g=unzipSync(fs.readFileSync(out+'/godot.zip')),p=unzipSync(fs.readFileSync(out+'/phaser.zip'));assert.deepEqual(g['atlas.png'],p['atlas.png']);assert.deepEqual(g['animations.json'],p['animations.json']);const atlas=decode(Buffer.from(g['atlas.png']));const clips=JSON.parse(Buffer.from(g['animations.json']));let occurrences=0;for(const c of clips)for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));occurrences++}assert.equal(occurrences,103)
 const rt=JSON.parse(fs.readFileSync(out+'/runtime/summary.json'));assert.equal(rt.actualGodot,true);assert.equal(rt.actualPhaser,true);assert.equal(rt.frameCount,103);assert.equal(rt.clipCount,17);assert.equal(rt.eventCallbacksExact,true);assert.equal(rt.godotZipHash,sha(fs.readFileSync(out+'/godot.zip')));assert.equal(rt.phaserZipHash,sha(fs.readFileSync(out+'/phaser.zip')))
 const summary={sourceHash:proof.sourceHash,archiveSha256:proof.archiveSha256,assetId:a.id,oldFrames:95,oldLayers,exactBoundaries:true,visibleDominantContacts:rows.length,visibleSupportReelContacts:rows.filter(x=>x.supportPalmReel).length,portableAndAtlasExact:true,realGodot:true,realPhaser:true,runtimeClips:17,runtimeOccurrences:103,eventExact:true,rows};fs.writeFileSync(out+'/independent-proof.json',JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify({...summary,rows:undefined}))
}finally{e.store.db.close()}
