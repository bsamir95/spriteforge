import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { Engine } from '../../core/index.js';
import { bitmap,blit,bounds,png,resize,decode } from '../../core/raster.js';
import { studio } from '../../sdk.js';
import { C,terrain,winterPose,smokePose,decoration,dirs } from './art.mjs';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),out=path.resolve(process.argv[2]??'output/winter-pilot');fs.mkdirSync(out,{recursive:true});
const input=process.argv[3]??null;const propsInput=process.argv[4]??null;
const sha=b=>createHash('sha256').update(b).digest('hex'),byte=d=>Buffer.from(d,'base64'),put=(n,b)=>fs.writeFileSync(path.join(out,n),b);
const E=new Engine(':memory:'),calls={},errors=[];
function invoke(t,a={}){calls[t]=(calls[t]??0)+1;return E.call(t,a)}
function ok(t,a={}){const r=invoke(t,a);if(!r.ok)throw Error(t+' '+JSON.stringify(r.error));return r.result}
const pid=input?ok('project.import_file',{data:fs.readFileSync(input).toString('base64')}).id:ok('project.create',{name:'Winter Hearth · original native environment'}).id;
const go=(t,a={})=>ok(t,{projectId:pid,...a}),get=id=>E.store.load(pid).p.assets[id];
const existing=Object.fromEntries(Object.values(E.store.load(pid).p.assets).map(a=>[a.id,sha(E.store.render(a,0).data)]));
go('style.update',{patch:{locked:false,name:'Winter Hearth | cold spruce and warm light',tileSize:32,pixelScale:1,worldScale:32,notes:'Upper-left diffuse winter daylight, blue-gray snow shadows, muted tracks, timber & warm amber windows, no black outline requirement for terrain; native 1×.'}});
const batch=steps=>{for(let k=0;k<steps.length;k+=100)go('workflow.batch',{steps:steps.slice(k,k+100)})};
function drawSteps(id,layerId,b,frame){return b.runs().map(({x,y,length,color})=>({tool:'draw.stroke',args:{assetId:id,layerId,frame,kind:'pencil',points:[[x,y],[x+length-1,y]],color}}))}
const evidence=[];
function staticArt(name,category,anchor,layers){
 const first=Object.values(layers)[0],asset=go('asset.create',{name,width:first.w,height:first.h,category}).asset,id=asset.id;
 go('asset.update',{assetId:id,patch:{anchor:[anchor[0]/first.w,anchor[1]/first.h],pivot:[.5,.5],pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter top-down',description:'Winter Hearth native authored pixel clusters, no RGBA source import'}});
 const reports=[],expected=bitmap(first.w,first.h);
 for(const [i,[name,b]] of Object.entries(layers).entries()){
  const layerId=i?go('layer.create',{assetId:id,name}).layerId:asset.layers[0].id;if(!i)go('layer.update',{assetId:id,layerId,patch:{name}});
  const runs=b.runs();if(runs.length)go('draw.pixel_runs',{assetId:id,layerId,runs});reports.push({name,runs:runs.length,sha256:sha(Buffer.from(JSON.stringify(runs)))});
  const layer=E.store.render(get(id),0,layerId);blit(expected,layer,0,0);
 }
 const img=E.store.render(get(id),0);assert.deepEqual(img.data,expected.data);const d={name,id,width:first.w,height:first.h,anchor,layers:reports,sha256:sha(img.data)};evidence.push(d);return d;
}
function animate(name,category,anchor,w,h,layerNames,poses,timing,tags,clipDir){
 const asset=go('asset.create',{name,width:w,height:h,category}).asset,id=asset.id,layerIds={};
 go('asset.update',{assetId:id,patch:{anchor:[anchor[0]/w,anchor[1]/h],pivot:[.5,.5],pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter top-down',description:'Manually keyed separate editable winter cels'}});
 for(const [i,n]of layerNames.entries()){layerIds[n]=i?go('layer.create',{assetId:id,name:n}).layerId:asset.layers[0].id;if(!i)go('layer.update',{assetId:id,layerId:layerIds[n],patch:{name:n}});const b=poses[0][n];if(b.runs().length)go('draw.pixel_runs',{assetId:id,layerId:layerIds[n],runs:b.runs()})}
 go('timeline.frame',{assetId:id,index:0,action:'update',tag:tags[0],duration:timing[0]});
 const hashes=[];
 for(let i=0;i<poses.length;i++){
  if(i){go('timeline.frame',{assetId:id,index:i-1,action:'insert'});go('timeline.frame',{assetId:id,index:i,action:'update',tag:tags[i],duration:timing[i]});const steps=[];for(const n of layerNames){steps.push({tool:'timeline.cel',args:{assetId:id,index:i,layerId:layerIds[n],op:'clear'}},...drawSteps(id,layerIds[n],poses[i][n],i))}batch(steps)}
  // Compare the actual core render to direct authoring plan without relying on the plan for artwork export.
  const img=E.store.render(get(id),i),expected=bitmap(w,h);
  for(const n of layerNames){const layer=bitmap(w,h);for(const {x,y,length,color}of poses[i][n].runs()){const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16));for(let j=0;j<length;j++)layer.data.set([...rgb,255],(y*w+x+j)*4)}blit(expected,layer,0,0)}
  assert.deepEqual(img.data,expected.data,name+' frame '+i);hashes.push(sha(img.data));
 }
 for(const tag of new Set(tags))go('timeline.clip',{assetId:id,tag,direction:clipDir??'none',loop:true});
 assert.equal(new Set(hashes).size,poses.length,name+' distinct authored poses');
 evidence.push({name,id,width:w,height:h,anchor,layers:layerNames,frameCount:hashes.length,hashes});
 return id;
}
try{
 const grid=[
 '0000000000000000',
 '0000000000000000',
 '0000000000000000',
 '0000000001100000',
 '0001111111100000',
 '0000111100000000',
 '0000001111000000',
 '0000000011111100',
 '0000000011111111',
 '0000000010000000',
 '0000000010000000',
 '0000000010000000',
 ];
 const families={snow:[],track:[]};
 for(const m of Object.keys(families))for(let i=0;i<4;i++){const {base,detail}=terrain(m,i),a=staticArt((m==='snow'?'Powder snow':'Compacted winter path')+' · '+(i+1),'Terrain',[16,16],{'Continuous base':base,'Native sparse texture':detail});families[m].push(a.id);put(m+'-'+i+'.png',png(E.store.render(get(a.id),0)))}
 const baseTiles={foregroundAssetId:families.track[0],foregroundVariantAssetIds:families.track.slice(1),backgroundAssetId:families.snow[0],backgroundVariantAssetIds:families.snow.slice(1),variants:true,boundary:{mode:'organic',strength:2,seed:627,foregroundGuideColors:[C.trackD],backgroundGuideColors:[C.snowM],contactProfile:{light:'nw',density:'sparse',foreground:{color:C.trackD,facing:'shadow'},background:{color:C.snowM,facing:'shadow'}}},distribution:'neighbor'};
 const tp=go('tileset.preview',{baseTiles,grid}),tp2=go('tileset.preview',{baseTiles,grid});assert.equal(tp.validation.status,'Passed');assert.equal(tp.validation.unique,47);assert.equal(tp.validation.combinations,256);assert.equal(tp.validation.seams,0);assert.equal(tp.data,tp2.data);
 const saved=go('tileset.save',{baseTiles,grid,name:'Snow banks and trampled path · Blob47 diagnostic'}),diagnosticMapId=saved.assetId;
 const editedBefore=go('tileset.preview',{assetId:diagnosticMapId});assert.equal(editedBefore.data,tp.data);go('tilemap.paint',{assetId:diagnosticMapId,terrain:1,points:[[1,6]]});const edited=go('tileset.preview',{assetId:diagnosticMapId});assert.notEqual(edited.data,tp.data);assert.equal(edited.validation.seams,0);go('tilemap.paint',{assetId:diagnosticMapId,terrain:0,points:[[1,6]]});assert.equal(go('tileset.preview',{assetId:diagnosticMapId}).data,tp.data)
 put('snow-blob47-diagnostic.png',byte(tp.data));put('snow-atlas.png',byte(tp.atlasData));put('snow-tileset.zip',byte(go('tileset.export',{assetId:diagnosticMapId}).data));
 const mapId=go('tileset.save',{baseTiles,grid:Array(12).fill('0'.repeat(16)),name:'Quiet drift snowfield'}).assetId;
 const pathBase={foregroundAssetId:families.track[0],foregroundVariantAssetIds:families.track.slice(1),backgroundAssetId:families.snow[0],backgroundVariantAssetIds:families.snow.slice(1)};
 const point=(x,y,width)=>({x,y,width});
 const pathRecipe={width:512,height:384,seed:416,edgeStrength:2,contact:{color:C.trackD},paths:[
 [point(282,383,20),point(270,350,22),point(281,312,26),point(315,278,26),point(347,254,28),point(391,267,23),point(438,282,20),point(511,273,20)],
 [point(317,278,25),point(290,248,29),point(252,222,31),point(209,197,28),point(176,173,21),point(161,161,20)],
 [point(254,224,26),point(277,200,21),point(301,180,19),point(330,169,19),point(352,156,18)]
 ]};
 const pathDraft=go('terrain.path.preview',{recipe:pathRecipe,baseTiles:pathBase});
 const pathAsset=go('terrain.path.save',{recipe:pathRecipe,baseTiles:pathBase,name:'Winding trampled winter footpaths'}).asset;
 const pathOverlay={assetId:pathAsset.id,layerId:pathAsset.layers.find(l=>l.name==='Continuous path').id};
 put('snow-map.png',byte(go('tileset.preview',{assetId:mapId}).data));put('snow-path-preview.png',byte(pathDraft.data));
 
 const extras={};for(const k of ['windbank','rock','brush']){const d=decoration(k);extras[k]=staticArt('Winter '+k,'Nature',d.anchor,d.layers);put(k+'.png',png(E.store.render(get(extras[k].id),0)))}
 const smokes=Array.from({length:12},(_,i)=>({'Drifting chimney vapor':smokePose(i)}));let smokeId=animate('Chimney vapor · twelve keyed frames','Props',[9,54],36,55,['Drifting chimney vapor'],smokes,Array(12).fill(115),Array(12).fill('smoke'));
 const smokeBoard=bitmap(36*12,55);for(let i=0;i<12;i++)blit(smokeBoard,E.store.render(get(smokeId),i),36*i,0);put('smoke-native-strip.png',png(smokeBoard));put('smoke-preview.gif',byte(go('export.asset',{assetId:smokeId,format:'gif',tag:'smoke',scale:3}).data));
 const src={};const playerBoard=bitmap(32*9,32*4),idleBoard=bitmap(4*32,32);
 for(const [di,d]of dirs.entries()){
  const poses=[winterPose(d,null),...Array.from({length:8},(_,i)=>winterPose(d,i))];
  src[d]=animate('Winter traveler · '+d,'Characters',[16,29],32,32,['legs','coat','head','scarf','hands'],poses,[400,...Array(8).fill(83)],['idle',...Array(8).fill('walk')],d);
  for(let i=0;i<9;i++){const im=E.store.render(get(src[d]),i);blit(playerBoard,im,32*i,di*32);if(i===0)blit(idleBoard,im,di*32,0)}
  console.log('winter '+d+' 9 frames native exact');
 }
 const group=go('character.create_direction_set',{name:'Winter traveler',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:src[d]}])),directionCount:4}).directionSet.members;
 for(const d of dirs)for(let i=0;i<9;i++)assert.deepEqual(E.store.render(get(group[d]),i).data,E.store.render(get(src[d]),i).data);
 put('traveler-sheet-native.png',png(playerBoard));put('traveler-sheet-3x.png',png(resize(playerBoard,playerBoard.w*3,playerBoard.h*3)));put('traveler-idle-3x.png',png(resize(idleBoard,idleBoard.w*3,idleBoard.h*3)));
 // Export a staged map package if props aren't available (development only).
 const localAssets=[...Object.values(group),...Object.values(extras).map(a=>a.id),smokeId,mapId,diagnosticMapId,pathAsset.id,...Object.values(families).flat()];
 const partial=go('project.export_file',{assetIds:localAssets});put('winter-local.spriteforge',byte(partial.data));
 if(!propsInput){put('draft.json',JSON.stringify({pid,group,mapId,smokeId,extras,evidence},null,2));console.log('Local terrain, props, traveler complete. Await authored lodge and pines.');process.exitCode=0}
 else{
  const mf=JSON.parse(fs.readFileSync(propsInput,'utf8'));
  const source=mf.assets??mf;
  const find=(needle)=>{const a=Array.isArray(source)?source.find(a=>String(a.slug??a.name).includes(needle)):source[needle];assert.ok(a,'manifest '+needle);return a};
  // Placement supplied by assembly manifest to avoid guessed chimney anchors.
  const layout=JSON.parse(fs.readFileSync(process.argv[5],'utf8'));const props=[];
  for(const p of layout.props){
   let a;if(p.slug==='windbank'||p.slug==='rock'||p.slug==='brush') a=extras[p.slug];else a=find(p.slug);
   const aid=a.id??a.assetId;assert.ok(get(aid),'prop '+p.slug+' source project membership');const anchor=p.anchor??a.anchor??a.foot;assert.ok(Array.isArray(anchor),p.slug+' anchor');
   const prop={assetId:aid,x:p.x,y:p.y,anchor,...(p.collisionFootprints?{collisionFootprints:p.collisionFootprints}:p.collision?{collision:p.collision}:{})};props.push(prop);
   if(p.smoke){const c=p.chimney??a.chimney??a.chimneyAnchor;assert.ok(Array.isArray(c),p.slug+' chimney');const [cx,cy]=[p.x-anchor[0]+c[0],p.y-anchor[1]+c[1]];props.push({assetId:smokeId,x:cx,y:cy,anchor:[9,54],animation:{tag:'smoke',phaseMs:p.phaseMs??0}})}
  }
  const scene={mapId,pathOverlay,spawn:layout.spawn,props,blocked:layout.blocked??[],player:{assetId:group.down,anchorMode:'authored',walkSpeed:24}};
  const versionsBefore=E.store.load(pid).version,stage=go('scene.stage.preview',{scene});assert.equal(E.store.load(pid).version,versionsBefore,'read-only scene preview');
  // Animated decor collision is unsupported; ensure this fails closed, don't drop collision implicitly.
  const bad=structuredClone(scene),sm=bad.props.find(p=>p.animation);sm.collision={width:8,height:8};const prior=E.store.load(pid).version,fail=invoke('scene.stage.preview',{projectId:pid,scene:bad});assert.equal(fail.ok,false);assert.equal(E.store.load(pid).version,prior);errors.push({case:'Animated chimney smoke with physical collision',error:fail.error});
  const saved=go('scene.stage.save',{scene,name:'Winter Hearth village'}),sceneId=saved.assetId;
  const reopened=go('scene.stage.preview',{assetId:sceneId});assert.equal(reopened.data,stage.data);
  put('winter-scene-native.png',byte(reopened.data));const ni=decode(byte(reopened.data));put('winter-scene-3x.png',png(resize(ni,ni.w*3,ni.h*3)));
  const manifests={};for(const target of ['godot','phaser']){const z=byte(go('scene.stage.export',{assetId:sceneId,target}).data);put('winter-'+target+'.zip',z);const zz=unzipSync(z);const mf=JSON.parse(Buffer.from(zz[(target==='phaser'?'assets/':'')+'scene.json']));manifests[target]=mf}
  assert.deepEqual(manifests.godot,manifests.phaser);
  const chosen=[sceneId,...localAssets],archive=go('project.export_file',{assetIds:chosen});put('winter-hearth-editable.spriteforge',byte(archive.data));
  const pid2=ok('project.import_file',{data:archive.data}).id,p2=E.store.load(pid2).p;let exact=0;
  for(const a of Object.values(p2.assets)){const old=get(a.id);for(let i=0;i<a.frames.length;i++){assert.deepEqual(E.store.render(a,i).data,E.store.render(old,i).data);exact++}}
  assert.equal(ok('scene.stage.preview',{projectId:pid2,assetId:sceneId}).data,reopened.data);
  for(const [id,hash] of Object.entries(existing))assert.equal(sha(E.store.render(get(id),0).data),hash);
  const app=studio({database:':memory:'});try{const a=await app.call('project.import_file',{data:archive.data});assert.ok(a.ok);const r=await app.call('scene.stage.preview',{projectId:a.result.id,assetId:sceneId});assert.ok(r.ok,r.error?.message);assert.equal(r.result.data,reopened.data)}finally{app.close()}
  put('proof.json',JSON.stringify({scope:'Distinct hand-authored native winter asset pilot; no new core logic. Four-direction new winter cels use prior motion guides but not recolor-only; no new rig. Two-material snow+path map; independent authored original houses and pines, separate chimney animation; no seasonal calendar.',sourceProjectSha256:sha(fs.readFileSync(input)),sourcePropsUnchanged:Object.keys(existing).length,sceneId,mapId,smokeId,group,scene,terrain:{validation:tp.validation,paintRevertExact:true,repeatedPreviewExact:true},evidence,manifests,portableFramesExact:exact,portableSdkSceneExact:true,toolCallCounts:calls,errors},null,2));console.log('COMPLETE',JSON.stringify({sceneId,exact,props:props.length,animations:props.filter(p=>p.animation).length,tools:Object.keys(calls).length}));
 }
}finally{E.store.db.close()}
