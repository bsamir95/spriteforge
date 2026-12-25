// Conservative fixture-only merge of the existing authored rear-view cels.
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,resize,png,decode,region} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const root='output/human-cardinal-motion-pro/front-back/up/',sourcePath=process.argv[2]??root+'editable.spriteforge',out=process.argv[3]??'output/human-cardinal-back-pickup',source=readFileSync(sourcePath),p=JSON.parse(readFileSync(root+'proof.json')),donorDir='sample/character-native-action-pro/pickup-back/',donorRaw=readFileSync(donorDir+'floor-pickup.spriteforge'),q=JSON.parse(readFileSync(donorDir+'proof.json')),independent=JSON.parse(readFileSync(donorDir+'independent-proof.json'))
const sha=b=>createHash('sha256').update(b).digest('hex'),clone=structuredClone
assert.equal(sha(donorRaw),q.projectHash);assert.equal(independent.projectHash,q.projectHash)
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},imp=b=>call('project.import_file',{data:b.toString('base64')}).id,get=(pid,id)=>e.store.load(pid).p.assets[id],archive=(pid,ids)=>Buffer.from(call('project.export_file',{projectId:pid,assetIds:ids}).data,'base64')
mkdirSync(out,{recursive:true})
try{
 const pid=imp(source),dpid=imp(donorRaw),orig=clone(get(pid,p.assetId)),donor=clone(get(dpid,q.assetId)),dArchive=JSON.parse(donorRaw)
 const assetId=call('asset.duplicate',{projectId:pid,assetId:orig.id,name:'Native rear pickup and actions'}).assetId
 const merged=JSON.parse(archive(pid,[assetId])),target=merged.project.assets[assetId],snapshot=clone(merged.project.assets),crate=donor.layers.find(l=>l.id===q.crateLayerId),map={}
 const count=target.frames.length,first=9,tags=['floor-pickup','floor-putdown'],newClips=donor.clips.filter(c=>tags.includes(c.tag))
 assert.equal(count,31);assert.equal(donor.frames.length,21);assert.equal(newClips.length,2)
 for(const k of ['width','height','pivot','anchor','styleId','styleVersion','perspective','pixelScale','worldScale','tileSize','gameSockets','rigs','poseLibrary'])assert.deepEqual(donor[k],target[k],k)
 assert.deepEqual(donor.skeleton.bones,target.skeleton.bones);assert.equal(donor.skeleton.mirrorX,target.skeleton.mirrorX);assert.deepEqual(target.skeleton.chains,[])
 for(const t of target.layers){const s=donor.layers.find(l=>l.name===t.name);assert.ok(s);assert.deepEqual({...s,id:t.id},t);map[s.id]=t.id}
 map[crate.id]=crate.id;assert.ok(!target.layers.some(l=>l.id===crate.id));assert.deepEqual(donor.skeleton.bindings.map(b=>({...b,layerId:map[b.layerId]})),target.skeleton.bindings)
 const donorBody={...donor,layers:donor.layers.filter(l=>l.id!==crate.id)}
 for(let i=0;i<first;i++){assert.deepEqual(e.store.render(orig,i),e.store.render(donorBody,i));for(const l of donorBody.layers)assert.deepEqual(e.store.render(donorBody,i,l.id),e.store.render(target,i,map[l.id]))}
 const needed=new Set([crate.pixels,crate.mask].filter(Boolean)),allowed=['tag','overrides','duration','event','bonePose','ikTargets','layerOrder','gameplay']
 for(const f of donor.frames.slice(first)){assert.ok(tags.includes(f.tag));assert.ok(Object.keys(f).every(k=>allowed.includes(k)));assert.ok(!f.gameplay);for(const o of Object.values(f.overrides)){assert.ok(Object.keys(o).every(k=>['pixels','opacity','visible','x','y'].includes(k)));if(o.pixels)needed.add(o.pixels)}}
 for(const k of needed){const v=dArchive.blobs[k];assert.equal(sha(Buffer.from(v,'base64')),k);if(merged.blobs[k])assert.equal(merged.blobs[k],v);else merged.blobs[k]=v}
 target.layers.push(clone(crate));for(const f of target.frames)f.overrides[crate.id]={opacity:0};target.skeleton.chains=clone(donor.skeleton.chains)
 for(const f of donor.frames.slice(first)){const r=clone(f);r.overrides=Object.fromEntries(Object.entries(r.overrides).map(([k,v])=>{assert.ok(map[k]);return[map[k],v]}));if(r.layerOrder)r.layerOrder=r.layerOrder.map(k=>{assert.ok(map[k]);return map[k]});target.frames.push(r)}
 target.clips.push(...newClips.map(c=>({...clone(c),order:c.order.map(i=>count+i-first)})))
 const mpid=imp(Buffer.from(JSON.stringify(merged))),a=get(mpid,assetId)
 for(const [id,b] of Object.entries(snapshot))if(id!==assetId){const current=get(mpid,id);assert.deepEqual({...current,projectId:b.projectId},b)}
 assert.deepEqual(a.clips.slice(0,orig.clips.length),orig.clips);let oldLayerComparisons=0,newLayerComparisons=0
 for(let i=0;i<count;i++){assert.deepEqual(e.store.render(orig,i),e.store.render(a,i));for(const l of orig.layers){const m=a.layers.find(k=>k.name===l.name);assert.deepEqual(e.store.render(orig,i,l.id),e.store.render(a,i,m.id));oldLayerComparisons++};assert.ok(e.store.render(a,i,crate.id).data.every((v,j)=>j%4!==3||v===0))}
 const records=[],board=bitmap(32*12,32),mask=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3])),touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
 for(let i=0;i<12;i++){
  const j=count+i,di=first+i,im=e.store.render(a,j),f=a.frames[j],expected=independent.records[i]
  assert.deepEqual(im,e.store.render(donor,di));for(const l of donor.layers){assert.deepEqual(e.store.render(donor,di,l.id),e.store.render(a,j,map[l.id]));newLayerComparisons++}
  assert.equal(f.layerOrder[0],crate.id);const owner=new Map;for(const id of f.layerOrder)for(const pixel of mask(e.store.render(a,j,id)))owner.set(pixel,id)
  const mine=id=>new Set([...owner].filter(([,v])=>v===id).map(([k])=>k)),hands=['Near hand','Far hand'].map(n=>a.layers.find(l=>l.name===n).id),box=mine(crate.id),iso=mask(e.store.render(a,j,crate.id)),visible=hands.map(id=>touch(box,mine(id))),isolated=hands.map(id=>touch(iso,mask(e.store.render(a,j,id))))
  assert.deepEqual(visible,expected.visibleContacts);assert.deepEqual(isolated,expected.isolatedContacts);assert.equal(box.size,expected.visibleCratePixels)
  blit(board,im,32*i,0);writeFileSync(join(out,`frame-${i}.png`),png(im));records.push({index:j,donorIndex:di,tag:f.tag,duration:f.duration,event:f.event??null,held:expected.held,visible,isolated,visibleCratePixels:box.size,totalCratePixels:iso.size})
 }
 const packs={};for(const engine of ['godot','phaser']){const b=Buffer.from(call('export.engine',{projectId:mpid,engine,ids:[assetId]}).data,'base64');writeFileSync(join(out,engine+'.zip'),b);packs[engine]=unzipSync(b)}
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
 const atlas=decode(Buffer.from(packs.godot['atlas.png'])),clips=JSON.parse(Buffer.from(packs.godot['animations.json']));let occurrences=0
 for(const c of clips){const exp=a.clips.find(x=>x.tag===c.tag);assert.equal(c.direction,'up');assert.equal(c.loop,exp.loop);assert.deepEqual(c.frames.map(f=>f.index),exp.order);for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null);occurrences++}}
 const portable=archive(mpid,[assetId]),rpid=imp(portable),r=get(rpid,assetId);assert.deepEqual({...r,projectId:a.projectId},a);for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(r,i),e.store.render(a,i))
 assert.deepEqual(get(pid,orig.id),orig);assert.equal(sha(readFileSync(sourcePath)),sha(source));assert.equal(sha(readFileSync(donorDir+'floor-pickup.spriteforge')),sha(donorRaw))
 writeFileSync(join(out,'editable.spriteforge'),portable);writeFileSync(join(out,'native-1x.png'),png(board));writeFileSync(join(out,'native-4x.png'),png(resize(board,board.w*4,board.h*4)))
 const proof={sourceId:orig.id,assetId,sourceHash:sha(source),donorHash:sha(donorRaw),archiveSha256:sha(portable),sourceExact:true,priorFramesExact:count,newFrames:12,totalUniqueFrames:a.frames.length,totalClips:a.clips.length,engineOccurrences:occurrences,exportFrames:occurrences,exportClips:a.clips.length,oldLayerComparisons,newLayerComparisons,portableReopenExact:true,engineExportsExact:true,heldVisibleContacts:records.filter(x=>x.held).flatMap(x=>x.visible).filter(Boolean).length,heldIsolatedContacts:records.filter(x=>x.held).flatMap(x=>x.isolated).filter(Boolean).length,zeroVisibleCrateFrames:records.filter(x=>!x.visibleCratePixels).length,records,scope:'Existing authored rear pickup and putdown exact integration; correct occlusion, limited world-scale readability. Not accepted as full gameplay pickup. Source project profiles differ; same native styleId, layers, rig and base art exact; target project style preserved.'}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({...proof,records:undefined}))
}finally{e.store.db.close()}
