// Separate source-only authoring proof of the genuinely redrawn compact body.
// Uses the same rig topology and native drawing tools as the adult master.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {studio} from '../../sdk.js'
import {unzipSync} from 'fflate'
import {bitmap,blit,png,bounds,set,decode,resize,region} from '../../core/raster.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {framePlacements} from '../../core/layer-placement.js'
import {parents,bindings} from '../human-natural-anatomy-pro/art.mjs'
import {W,H,palette,dirs,poseMaps,drawSteps} from './compact-art.mjs'
const out=resolve(process.argv[2]??'sample/human-native-visual-master/proof');mkdirSync(out,{recursive:true})
const adultDir=resolve(process.argv[3]??'sample/human-native-visual-master/proof')
const srcPath=new URL('../human-natural-anatomy-pro/proof/natural-human-editable.spriteforge',import.meta.url),src=readFileSync(srcPath),oldProof=JSON.parse(readFileSync(new URL('../human-natural-anatomy-pro/proof/proof.json',import.meta.url)))
const tall=readFileSync(join(adultDir,'visual-master.spriteforge')),tallProof=JSON.parse(readFileSync(join(adultDir,'proof.json')))
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64')
const engine=new Engine(':memory:'),call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
function joints(d){
 if(d==='left')return Object.fromEntries(Object.entries(joints('right')).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]]))
 const side=d==='right',up=d==='up',j={root:[16,29],hips:[15,20],torso:[15,16],neck:[15,12],head:[15,7]}
 for(const s of ['far','near']){const near=s==='near',leg=side?(near?14:17):(near!==up?18:12),arm=side?(near?13:18):(near!==up?21:9)
 j[s+'-thigh']=[leg,20];j[s+'-shin']=[leg,24];j[s+'-foot']=[leg,side&&!near?27:28]
 j[s+'-upper-arm']=[arm,14];j[s+'-forearm']=[arm,18];j[s+'-hand']=[arm,22]}
 return j
}
function expected(p){const b=bitmap(W,H);for(const n of p.order)for(const[k,c]of p.maps[n])set(b,k%W,k/W|0,[...palette[c].slice(1).match(/../g).map(v=>parseInt(v,16)),255]);return b}
function board(w,h){const b=bitmap(w,h);for(let k=0;k<b.data.length;k+=4)b.data.set([224,218,197,255],k);return b}
function connected(im){const pts=new Set;for(let k=0;k<W*H;k++)if(im.data[k*4+3])pts.add(k)
 const sizes=[];while(pts.size){const v=pts.values().next().value;pts.delete(v);let n=1,q=[v];while(q.length){const k=q.pop(),x=k%W,y=k/W|0;for(const[dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H){const u=(y+dy)*W+x+dx;if(pts.delete(u)){q.push(u);n++}}}sizes.push(n)}return sizes}
try{
 const oldId=call('project.import_file',{data:src.toString('base64')}).id,old=structuredClone(engine.store.load(oldId).p)
 const tallId=call('project.import_file',{data:tall.toString('base64')}).id,tallProject=structuredClone(engine.store.load(tallId).p)
 const oldHashes=Object.fromEntries(dirs.map(d=>{const a=old.assets[oldProof.group[d]];return [d,a.frames.map((_,i)=>sha(png(engine.store.render(a,i))))]}))
 const tallHashes=Object.fromEntries(dirs.map(d=>{const a=tallProject.assets[tallProof.group[d]];return [d,a.frames.map((_,i)=>sha(png(engine.store.render(a,i))))]}))
 const projectId=call('project.create',{name:'Native compact gardener master'}).id,go=(t,args={})=>call(t,{projectId,...args}),project=()=>engine.store.load(projectId).p,batch=steps=>{for(let i=0;i<steps.length;i+=90)go('workflow.batch',{steps:steps.slice(i,i+90)})}
 const ids={},facts={},turn=board(W*4,H),compare=board(W*4,H*2)
 const paletteSet=new Set(Object.values(palette))
 for(const [i,d]of dirs.entries()){
  const p=poseMaps(d),rest=joints(d),assetId=go('asset.create',{name:'Marsh gardener compact • '+d,width:W,height:H,category:'Characters'}).assetId,layers={}
  const get=()=>project().assets[assetId];ids[d]=assetId
  go('asset.update',{assetId,patch:{description:'Native 28px adult compact redraw, separately authored at real gameplay pixel density.',pivot:[.5,.5],anchor:[.5,29/32],pixelScale:1,worldScale:1,tileSize:16,perspective:'top-down 3/4',tags:['native-authored','compact-visual-study']}})
  for(const [li,n]of p.order.entries()){const layerId=li===0?get().layers[0].id:go('layer.create',{assetId,name:n}).layerId;if(li===0)go('layer.update',{assetId,layerId,patch:{name:n}});layers[n]=layerId;batch(drawSteps(assetId,layerId,p.maps[n]))}
  const sk=[]
  for(const[boneId,parentId]of Object.entries(parents)){const xy=rest[boneId],par=parentId?rest[parentId]:[0,0];sk.push({tool:'skeleton.add_bone',args:{assetId,boneId,...(parentId?{parentId}:{}),offset:xy.map((v,k)=>v-par[k])}})}
  for(const s of ['far','near'])for(const[chainId,upperId,lowerId,endId]of [[s+'-plant',s+'-thigh',s+'-shin',s+'-foot'],[s+'-grasp',s+'-upper-arm',s+'-forearm',s+'-hand']])sk.push({tool:'skeleton.add_chain',args:{assetId,chainId,upperId,lowerId,endId,bend:d==='left'?-1:1}})
  for(const[n,boneId]of Object.entries(bindings))sk.push({tool:'skeleton.bind_layer',args:{assetId,layerId:layers[n],boneId,pivot:rest[boneId]}})
  batch(sk);go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:500});go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true})
  const a=get(),im=engine.store.render(a,0),bb=bounds(im)
  assert.deepEqual(im,expected(p),d+' exact authored native art')
  assert.equal(connected(im).length,1,d+' connected silhouette')
  assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<W&&bb.y+bb.h<H)
  assert.equal(bb.h,28,d+' native scale')
  for(let k=0;k<im.data.length;k+=4){assert.ok([0,255].includes(im.data[k+3]));if(im.data[k+3])assert.ok(paletteSet.has('#'+im.data.subarray(k,k+3).toString('hex')))}
  const solved=solveSkeleton(a.skeleton,a.frames[0]);for(const [id,[x,y]]of Object.entries(rest))assert.ok(Math.hypot(solved.get(id).x-x,solved.get(id).y-y)<1e-6)
  const owner=Array(W*H).fill(null),merged=bitmap(W,H)
  for(const {layer:l}of framePlacements(a,a.frames[0])){const r=engine.store.render(a,0,l.id);for(let k=0;k<W*H;k++)if(r.data[k*4+3])owner[k]=l.name;blit(merged,r,0,0)}
  assert.deepEqual(merged,im)
  const visible=Object.fromEntries(['Far hand','Near hand','Far boot','Near boot'].map(n=>[n,owner.filter(v=>v===n).length]))
  assert.ok(visible['Near hand']>=6&&visible['Far hand']>=1&&visible['Near boot']>=6&&visible['Far boot']>=1)
  facts[d]={bounds:bb,visible,hash:sha(png(im))};put('compact-'+d+'.png',png(im));blit(turn,im,i*W,0)
  blit(compare,engine.store.render(old.assets[oldProof.group[d]],0),i*W,0);blit(compare,im,i*W,H)
 }
 const members=go('character.create_direction_set',{name:'Marsh gardener compact master',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:ids[d]}])),directionCount:4}).directionSet.members
 const live=project()
 const sheet=go('character.export_direction_set',{assetId:members.down,tags:['idle'],columns:4}),files=unzipSync(bytes(sheet)),atlas=decode(Buffer.from(files['sheet.png']))
 assert.equal(sheet.metadata.frames.length,4)
 for(const f of sheet.metadata.frames)assert.deepEqual(region(atlas,...f.rect),engine.store.render(live.assets[f.assetId],f.index))
 const archive=go('project.export_file',{assetIds:Object.values(members)});put('compact-editable.spriteforge',bytes(archive))
 const restored=engine.store.load(call('project.import_file',{data:archive.data}).id).p
 for(const d of dirs){const a=restored.assets[members[d]],before=live.assets[members[d]];assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.layers,before.layers);assert.equal(sha(png(engine.store.render(a,0))),facts[d].hash)}
 const sdk=studio({database:':memory:'});try{const {result:{id}}=await sdk.call('project.import_file',{data:archive.data});for(const d of dirs){const {result}=await sdk.call('render.preview',{projectId:id,assetId:members[d],frame:0});assert.equal(sha(bytes(result)),facts[d].hash)}}finally{sdk.close()}
 for(const[n,b]of [['compact-turntable',turn],['compact-old-new',compare]]){put(n+'-1x.png',png(b));put(n+'-4x.png',png(resize(b,b.w*4,b.h*4)))}
 // Same authored native Willow Market scene, all three anchored at the same Y.
 const map=decode(readFileSync(new URL('../human-natural-anatomy-pro/proof/scene/scene-native-preview.png',import.meta.url)))
 blit(map,engine.store.render(old.assets[oldProof.group.down],0),176-16,158-29)
 blit(map,engine.store.render(live.assets[members.down],0),215-16,158-29)
 blit(map,engine.store.render(tallProject.assets[tallProof.group.down],0),253-16,158-44)
 put('compact-scene-scale-1x.png',png(map));put('compact-scene-scale-2x.png',png(resize(map,map.w*2,map.h*2)))
 assert.deepEqual(engine.store.load(oldId).p,old);assert.deepEqual(engine.store.load(tallId).p,tallProject)
 for(const d of dirs){const a=engine.store.load(oldId).p.assets[oldProof.group[d]],b=engine.store.load(tallId).p.assets[tallProof.group[d]];assert.deepEqual(a.frames.map((_,i)=>sha(png(engine.store.render(a,i)))),oldHashes[d]);assert.deepEqual(b.frames.map((_,i)=>sha(png(engine.store.render(b,i)))),tallHashes[d])}
 assert.deepEqual(readFileSync(srcPath),src);assert.deepEqual(readFileSync(join(adultDir,'visual-master.spriteforge')),tall)
 put('compact-proof.json',JSON.stringify({scope:'4 original editable neutral compact views; no animation transfer or replacement',canvas:[32,32],visibleHeight:28,ground:[16,29],tileSize:16,pixelScale:1,frames:4,bonesPerView:17,layersPerView:16,old36FramesUnchanged:true,tall11FramesUnchanged:true,portableExact:true,sdkExact:true,directionalAtlasExact:4,group:members,facts},null,2)+'\n')
 console.log('PASS compact native four views same original village scale, 17 bones/16 layers, SDK/portable/source exact')
}finally{engine.store.db.close()}
