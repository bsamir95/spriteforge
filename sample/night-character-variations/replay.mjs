import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {Engine} from '../../core/index.js';
import {studio} from '../../sdk.js';
import {bitmap,blit,bounds,png,resize,set,decode,region} from '../../core/raster.js';
import {solveSkeleton} from '../../core/skeleton.js';
import {clipOrder} from '../../core/clips.js';
import {framePlacements} from '../../core/layer-placement.js';
import {profiles,dirs,ground,phases,palette,parents,bindings,pose,drawSteps} from './art.mjs';
const out=resolve(process.argv[2]||'sample/night-character-variations/proof');mkdirSync(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64');
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result};
const expected=(p,equipped=false)=>{const b=bitmap(32,32);for(const n of p.order)if(equipped||n!=='Work apron')for(const[k,c]of p.maps[n])set(b,k%32,Math.floor(k/32),[...palette[c].slice(1).match(/../g).map(x=>parseInt(x,16)),255]);return b;};
const background=(b)=>{for(let i=0;i<b.data.length;i+=4)b.data.set([225,220,203,255],i);return b};
function connected(im){const pending=new Set;for(let k=0;k<1024;k++)if(im.data[k*4+3])pending.add(k);let sizes=[];while(pending.size){let k=pending.values().next().value,p=[k],n=0;pending.delete(k);while(p.length){const x=p.pop(),rx=x%32,ry=Math.floor(x/32);n++;for(const [u,v]of [[rx-1,ry],[rx+1,ry],[rx,ry-1],[rx,ry+1]])if(u>=0&&u<32&&v>=0&&v<32&&pending.delete(v*32+u))p.push(v*32+u)}sizes.push(n)}return sizes}
function own(a,i,im){const owner=Array(1024).fill(null),composite=bitmap(32,32);for(const {layer:l,over}of framePlacements(a,a.frames[i])){if(!l.visible||l.opacity*(over.opacity??1)===0)continue;const r=e.store.render(a,i,l.id);for(let k=0;k<1024;k++)if(r.data[k*4+3])owner[k]=l.name;blit(composite,r,0,0)}assert.deepEqual(composite.data,im.data);return owner}
function sole(owner,role,p){const name=role[0].toUpperCase()+role.slice(1)+' boot',raw=p.maps[name],rawY=Math.max(...[...raw.keys()].map(k=>Math.floor(k/32))),rawBottom=[...raw.keys()].filter(k=>Math.floor(k/32)===rawY),visibleBottom=rawBottom.filter(k=>owner[k]===name),visibleCount=owner.filter(n=>n===name).length;
 return {visibleCount,soleCount:visibleBottom.length,fullSoleCount:rawBottom.length,visible:visibleBottom.length===rawBottom.length?[visibleBottom.reduce((s,k)=>s+k%32,0)/visibleBottom.length,rawY]:null};}
const baseline=readFileSync(new URL('../human-natural-anatomy-pro/proof/natural-human-editable.spriteforge',import.meta.url)),baseProof=JSON.parse(readFileSync(new URL('../human-natural-anatomy-pro/proof/proof.json',import.meta.url)));
const oldId=call('project.import_file',{data:baseline.toString('base64')}).id,oldProject=structuredClone(e.store.load(oldId).p);
function checkOld(){assert.deepEqual(e.store.load(oldId).p,oldProject);let n=0;for(const d of dirs){const a=oldProject.assets[baseProof.group[d]];for(const [i,f]of baseProof.references[d].frames.entries()){assert.equal(sha(png(e.store.render(a,i))),f.hash);n++}}assert.equal(n,36);return n;}
checkOld();
try{
 const projectId=call('project.create',{name:'Native authored body variants • night'}).id,go=(tool,args={})=>call(tool,{projectId,...args}),read=()=>e.store.load(projectId),asset=id=>read().p.assets[id],batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})};
 go('style.update',{patch:{locked:false,name:'Native 32px map body variants',tileSize:32,pixelScale:1,worldScale:32,notes:'Upper-left diffuse light, muted green cloth, leather and natural skin ramp. Native pixel clusters, no asset scaling.'}});
 const groups={},proof={},sourceIds={},clothed=background(bitmap(128,64)),neutralBoard=background(bitmap(128,64)),walkBoard=background(bitmap(256,256)),gestureBoard=background(bitmap(128,256));
 for(const [pi,p]of profiles.entries()){
  const members={};proof[p.id]={profile:{id:p.id,name:p.name,canvas:[32,32],groundAnchor:ground,worldScale:32,tileSize:32,ms:p.ms,horizontalScreenSpeed:p.worldSpeed,verticalScreenSpeed:1000/p.ms,declaredUpperLegWidth:p.legW,declaredShoulder:p.halfShoulder},views:{}};
  for(const [di,d]of dirs.entries()){
   const rest=pose(p,d),a=go('asset.create',{name:`${p.name} • ${d}`,width:32,height:32,category:'Characters'}).asset,id=a.id,layers={};members[d]=id;
   go('asset.update',{assetId:id,patch:{description:'Independent native body morphology, editable head, limbs, clothing and removable work apron; authored cardinal poses',anchor:[.5,29/32],pivot:[.5,.5],worldScale:32,tileSize:32,pixelScale:1,perspective:'Three-quarter top-down',tags:['native-authored','humanoid','variation-night',p.id]}});
   for(const [i,n]of rest.order.entries()){const lid=i===0?a.layers[0].id:go('layer.create',{assetId:id,name:n}).layerId;if(i===0)go('layer.update',{assetId:id,layerId:lid,patch:{name:n}});layers[n]=lid;batch(drawSteps(id,lid,rest.maps[n]));}
   const rig=[];for(const [boneId,parentId]of Object.entries(parents)){const xy=rest.joints[boneId],parent=parentId?rest.joints[parentId]:[0,0];rig.push({tool:'skeleton.add_bone',args:{assetId:id,boneId,...(parentId?{parentId}:{}),offset:xy.map((v,i)=>v-parent[i])}})}
   for(const s of ['far','near'])for(const [chainId,upperId,lowerId,endId]of [[s+'-plant',s+'-thigh',s+'-shin',s+'-foot'],[s+'-grasp',s+'-upper-arm',s+'-forearm',s+'-hand']])rig.push({tool:'skeleton.add_chain',args:{assetId:id,chainId,upperId,lowerId,endId,bend:d==='left'?-1:1}});
   for(const[n,boneId]of Object.entries(bindings))rig.push({tool:'skeleton.bind_layer',args:{assetId:id,layerId:layers[n],boneId,pivot:rest.joints[boneId]}});batch(rig);
   go('timeline.frame',{assetId:id,index:0,action:'update',tag:'idle',duration:400});go('timeline.clip',{assetId:id,tag:'idle',direction:d,loop:true});
   assert.deepEqual(e.store.render(asset(id),0).data,expected(rest,true).data,'native equipped rest');go('layer.update',{assetId:id,layerId:layers['Work apron'],patch:{visible:false}});
   assert.deepEqual(e.store.render(asset(id),0).data,expected(rest).data,`${p.id} ${d} neutral`);
   // Hidden, independently bound outfit pixels are edited by temporarily showing
   // the layer; the default idle/walk keeps the base-body silhouette.
   go('layer.update',{assetId:id,layerId:layers['Work apron'],patch:{visible:true}});
   for(let i=0;i<8;i++){
    go('timeline.frame',{assetId:id,index:i,action:'insert'});go('timeline.frame',{assetId:id,index:i+1,action:'update',tag:'walk',duration:p.ms});
    const f=pose(p,d,i),steps=[];for(const [boneId,parentId]of Object.entries(parents)){const w=f.joints[boneId],parent=parentId?f.joints[parentId]:[0,0],base=rest.joints[boneId],baseParent=parentId?rest.joints[parentId]:[0,0];steps.push({tool:'skeleton.pose',args:{assetId:id,index:i+1,boneId,x:w[0]-parent[0]-base[0]+baseParent[0],y:w[1]-parent[1]-base[1]+baseParent[1],degrees:0}})}batch(steps);
    const drawing=[];for(const [n,lid]of Object.entries(layers)){drawing.push({tool:'timeline.cel',args:{assetId:id,index:i+1,layerId:lid,op:'clear'}},...drawSteps(id,lid,f.maps[n],i+1))}batch(drawing);
    assert.deepEqual(e.store.render(asset(id),i+1).data,expected(f,true).data,`${p.id} ${d} equipped stroke frame ${i+1}`);
   }
   go('timeline.clip',{assetId:id,tag:'walk',direction:d,loop:true});const equippedAsset=asset(id);blit(clothed,e.store.render(equippedAsset,0),di*32,pi*32);
   const equippedHashes=equippedAsset.frames.map((_,i)=>sha(png(e.store.render(equippedAsset,i))));go('layer.update',{assetId:id,layerId:layers['Work apron'],patch:{visible:false}});
   const a1=asset(id),record={direction:d,originalId:id,anchor:a1.anchor,pivot:a1.pivot,layerCount:a1.layers.length,bones:a1.skeleton.bones.length,chains:a1.skeleton.chains.length,frames:[],contacts:[],equippedHashes};
   assert.equal(a1.layers.length,17);assert.equal(a1.skeleton.bones.length,17);assert.equal(a1.skeleton.bindings.length,17);assert.equal(a1.skeleton.chains.length,4);
   for(let i=0;i<9;i++){
    const f=pose(p,d,i===0?null:i-1),im=e.store.render(a1,i),b=bounds(im),owner=own(a1,i,im),soles={far:sole(owner,'far',f),near:sole(owner,'near',f)};assert.deepEqual(im.data,expected(f).data);
    assert.ok(b&&b.x>0&&b.y>0&&b.x+b.w<32&&b.y+b.h<32);assert.equal(connected(im).length,1);for(let k=3;k<im.data.length;k+=4)assert.ok([0,255].includes(im.data[k]));
    assert.ok(soles.far.visibleCount>0&&soles.near.visibleCount>0);if(d==='down'||d==='up')assert.ok(Math.min(soles.far.visibleCount,soles.near.visibleCount)>=6,`${p.id} ${d} boot visibility ${i}`);
    const joints=solveSkeleton(a1.skeleton,a1.frames[i]);for(const [boneId,[x,y]]of Object.entries(f.joints)){const j=joints.get(boneId);assert.ok(Math.hypot(j.x-x,j.y-y)<1e-6,`${p.id}/${d}/${i}/${boneId}`)}
    const hash=sha(png(im));assert.notEqual(hash,equippedHashes[i]);record.frames.push({index:i,tag:a1.frames[i].tag,phase:f.phase,hash,bounds:b,connected:connected(im),soles});put(`${p.id}-${d}-${i===0?'idle':'walk-'+(i-1)}.png`,png(im));
    if(i===0)blit(neutralBoard,im,di*32,pi*32);else {blit(walkBoard,im,(i-1)*32,(pi*4+di)*32);for(const c of f.contacts)record.contacts.push({index:i-1,phase:c.phase,role:c.role,nominal:c.nominal,visible:soles[c.role].visible,visibleSoleCount:soles[c.role].soleCount,fullSoleCount:soles[c.role].fullSoleCount})}
   }
   assert.equal(new Set(record.frames.slice(1).map(f=>f.hash)).size,8,`${p.id}/${d} distinct walk`);
   // Verify actual reversible accessory toggle across every authored frame.
   go('history.undo');assert.deepEqual(asset(id).frames.map((_,i)=>sha(png(e.store.render(asset(id),i)))),equippedHashes);go('history.redo');assert.deepEqual(asset(id).frames.map((_,i)=>sha(png(e.store.render(asset(id),i)))),record.frames.map(f=>f.hash));
   proof[p.id].views[d]=record;console.log(`${p.id} ${d} 9 native exact, 17 layers, boot min`,Math.min(...record.frames.flatMap(f=>Object.values(f.soles).map(s=>s.visibleCount))));
  }
  sourceIds[p.id]=members;groups[p.id]=go('character.create_direction_set',{name:p.name,views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:members[d]}])),directionCount:4}).directionSet.members;
  for(const d of dirs){const group=asset(groups[p.id][d]),orig=asset(members[d]);assert.deepEqual(group.frames,orig.frames);assert.deepEqual(group.layers,orig.layers);assert.deepEqual(group.skeleton,orig.skeleton);proof[p.id].views[d].id=group.id;}
 }
 const transfer=[];
 for(const [di,d]of dirs.entries()){
  const sourceAssetId=groups.stout[d],targetAssetId=groups.tall[d],sourceStart=asset(sourceAssetId),targetStart=structuredClone(asset(targetAssetId));
  const moving=['near-upper-arm','near-forearm','torso'];
  // FK-only checked gesture. No generated cels or source equipment. Four
  // different key values use independent body proportions and native rigs.
  const angles=[0,-8,-18,-8],offsets=[0,-.35,-.65,-.25];for(let i=0;i<4;i++){
   const index=sourceStart.frames.length+i;go('timeline.frame',{assetId:sourceAssetId,index:index-1,action:'insert'});go('timeline.frame',{assetId:sourceAssetId,index,action:'update',tag:'gesture',duration:140});
   batch([{tool:'skeleton.pose',args:{assetId:sourceAssetId,index,boneId:moving[0],x:offsets[i],y:i===2?.6:0,degrees:d==='left'?-angles[i]:angles[i]}},{tool:'skeleton.pose',args:{assetId:sourceAssetId,index,boneId:moving[1],degrees:d==='left'?angles[i]/2:-angles[i]/2}},{tool:'skeleton.pose',args:{assetId:sourceAssetId,index,boneId:moving[2],degrees:i===2?2:0}}]);
  }
  go('timeline.clip',{assetId:sourceAssetId,tag:'gesture',direction:d,loop:false});const source=structuredClone(asset(sourceAssetId));assert.deepEqual(source.frames.slice(0,9),sourceStart.frames);
  const retarget={boneMap:Object.keys(parents).map(id=>({sourceBoneId:id,targetBoneId:id})),restBasis:'link',rootScale:1};const args={assetId:targetAssetId,sourceAssetId,tags:['gesture'],targetFrame:0,retarget};
  const strict=e.call('timeline.preview_motion_pack',{projectId,...args,retarget:{...retarget,restBasis:undefined}});assert.equal(strict.ok,false);assert.match(strict.error.message,/rest direction/);
  const before=read().row.version,p=go('timeline.preview_motion_pack',args);assert.equal(p.retarget.method,'link-basis-fk-v1');assert.equal(p.frameCount,4);assert.equal(p.donorArtworkTransferred,false);assert.equal(p.rows[0].rasterDependent,false);assert.equal(p.rows[0].blankFrames.length,0);assert.equal(p.rows[0].edgeFrames.length,0);assert.equal(read().row.version,before);
  const changed=go('timeline.apply_motion_pack',{...args,reviewToken:p.reviewToken,expectedVersion:p.reviewedVersion});const target=asset(targetAssetId);assert.deepEqual(target.frames.slice(0,9),targetStart.frames);assert.deepEqual(target.layers,targetStart.layers);assert.deepEqual(target.skeleton,targetStart.skeleton);assert.deepEqual(asset(sourceAssetId),source);
  const items=[];for(const f of p.rows[0].frames){const im=e.store.render(target,f.index),from=e.store.render(source,f.sourceIndex);assert.equal(sha(im.data),f.rgbaSha256);assert.ok(bounds(im));put(`tall-${d}-gesture-${f.index-9}.png`,png(im));put(`stout-${d}-gesture-${f.sourceIndex-9}.png`,png(from));blit(gestureBoard,from,(f.index-9)*32,di*64);blit(gestureBoard,im,(f.index-9)*32,di*64+32);items.push({index:f.index,sourceIndex:f.sourceIndex,sha:sha(png(im)),sourceSha:sha(png(from)),connectedComponents:connected(im).length,sourceConnectedComponents:connected(from).length});}
  transfer.push({direction:d,method:p.retarget.method,source:sourceAssetId,target:targetAssetId,strictRejected:true,distinctRenders:p.rows[0].distinctRenders,sourceDistinct:new Set(items.map(x=>x.sourceSha)).size,linkRotations:p.retarget.linkRotations.filter(x=>Math.abs(x.degrees)>.001),frames:items,sourceAndOldFramesExact:true,previewHash:sha(bytes(p)),applied:changed.frameCount});console.log(d,'opt-in FK transfer',p.rows[0].distinctRenders,'distinct, rotations',transfer.at(-1).linkRotations.length);
 }
 // Portable project contains only linked variants; old/scratch source projects remain separate.
 const ids=profiles.flatMap(p=>dirs.map(d=>groups[p.id][d])),project=read().p,portable=go('project.export_file',{assetIds:ids});put('night-body-variations.spriteforge',bytes(portable));const reopenedId=call('project.import_file',{data:portable.data}).id,restored=e.store.load(reopenedId).p;
 let portableExact=0;for(const id of ids){const a=project.assets[id],b=restored.assets[id];assert.deepEqual(a.layers,b.layers);assert.deepEqual(a.frames,b.frames);assert.deepEqual(a.skeleton,b.skeleton);assert.deepEqual(a.directionSet,b.directionSet);for(let i=0;i<a.frames.length;i++){assert.deepEqual(e.store.render(a,i).data,e.store.render(b,i).data);portableExact++}}
 const sdk=studio({database:':memory:'});let sdkExact=0;try{const rp=await sdk.call('project.import_file',{data:portable.data});assert.ok(rp.ok);for(const id of ids)for(let i=0;i<project.assets[id].frames.length;i++){const r=await sdk.call('render.preview',{projectId:rp.result.id,assetId:id,frame:i});assert.ok(r.ok);assert.equal(sha(bytes(r.result)),sha(png(e.store.render(project.assets[id],i))));sdkExact++}}finally{sdk.close()}
 const engines={},genericProof=[];for(const engine of ['godot','phaser']){const ex=go('export.engine',{ids,engine}),z=unzipSync(bytes(ex)),atlas=decode(Buffer.from(z['atlas.png'])),clips=JSON.parse(Buffer.from(z['animations.json']));let n=0;for(const c of clips){const a=project.assets[c.assetId],frames=[];assert.deepEqual(c.frames.map(x=>x.index),clipOrder(a,c.tag));for(const f of c.frames){const im=e.store.render(a,f.index);assert.deepEqual(region(atlas,...f.rect).data,im.data);assert.equal(f.ms,a.frames[f.index].duration);n++;frames.push({ms:f.ms,event:f.event??null,rgba:im.data.toString('hex')})}if(engine==='godot')genericProof.push({name:c.name,direction:c.direction,tag:c.tag,loop:c.loop,frames})}put(engine+'.zip',bytes(ex));engines[engine]={clips:clips.length,frames:n,atlasRGBAExact:true};}
 put('generic-proof.json',JSON.stringify(genericProof));
 for(const p of profiles){const z=go('character.export_direction_set',{assetId:groups[p.id].down,tags:['idle','walk','gesture'],columns:8}),files=unzipSync(bytes(z)),sheet=decode(Buffer.from(files['sheet.png']));for(const f of z.metadata.frames)assert.deepEqual(region(sheet,...f.rect).data,e.store.render(project.assets[f.assetId],f.index).data);put(`${p.id}-directional.zip`,bytes(z));for(const d of dirs)put(`${p.id}-${d}-walk-3x.gif`,bytes(go('export.asset',{assetId:groups[p.id][d],tag:'walk',format:'gif',scale:3})));}
 for(const [name,b]of [['neutral',neutralBoard],['walk',walkBoard],['apron',clothed],['gesture',gestureBoard]])for(const scale of [1,3])put(name+'-'+scale+'x.png',png(resize(b,b.w*scale,b.h*scale)));
 const drift=[];for(const p of profiles)for(const d of dirs)for(const role of ['far','near']){const samples=proof[p.id].views[d].contacts.filter(c=>c.role===role);assert.equal(samples.length,3);const v={down:[0,1000/p.ms],up:[0,-1000/p.ms],right:[p.worldSpeed,0],left:[-p.worldSpeed,0]}[d],projected=(s,key)=>s[key]&&s[key].map((x,k)=>x+v[k]*p.ms*s.index/1000),planned=samples.map(s=>projected(s,'nominal')),actual=samples.map(s=>projected(s,'visible'));const err=t=>Math.max(...t.map(s=>Math.hypot(s[0]-t[0][0],s[1]-t[0][1])));drift.push({profile:p.id,d,role,screenVelocity:v,nominalDrift:err(planned),visibleSoleDrift:actual.every(Boolean)?err(actual):null,status:actual.every(Boolean)?'full-visible':'occluded-unknown',samples});}
 const report={scope:'2 independently native authored humanoid silhouettes with 17 reusable rigid raster parts and 17 bones/4 chain; four cardinal idle/walk each; separate FK-only gesture transfer with explicit local link basis. No donor pixels, no automatic anatomy inference, no premium claim.',groups,ids,profiles:proof,transfers:transfer,portableExact,sdkExact,engineExports:engines,drift,source36Exact:checkOld(),source350:'historical branch untouched; 350 pack not re-imported in this replay',nativeAuthoredFrames:72,totalFrames:portableExact,clips:engines.godot.clips};put('proof.json',JSON.stringify(report,null,2)+'\n');
 const manifest={format:'SpriteForge native character variation assets',archive:'night-body-variations.spriteforge',assets:profiles.flatMap(p=>dirs.map(d=>({id:groups[p.id][d],name:project.assets[groups[p.id][d]].name,width:32,height:32,nativeGroundAnchor:ground,pivot:[16,16],pixelScale:1,worldScale:32,tileSize:32,type:'humanoid',profile:p.id,direction:d,directionSet:groups[p.id],tags:['idle','walk','gesture'],walkFrameMs:p.ms,horizontalScreenSpeed:p.worldSpeed,verticalScreenSpeed:1000/p.ms,artLayers:17,bones:17,chainCount:4})))};put('manifest.json',JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({portableExact,sdkExact,engines,transfers:transfer.map(t=>({direction:t.direction,distinct:t.distinctRenders,source:t.sourceDistinct,components:t.frames.map(f=>[f.sourceConnectedComponents,f.connectedComponents])})),drift:drift.map(({profile,d,role,nominalDrift,visibleSoleDrift,status})=>({profile,d,role,nominalDrift,visibleSoleDrift,status}))},null,2));
}finally{e.store.db.close()}
