// Source-only integration test for explicit, independently authored native variations.
// Uses the existing project validator, selection dependency closure, and Scene Editor.
// No arbitrary project merge UI/API, no source raster recolor or rescale.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Engine } from '../../core/index.js';
import { exportProjectFile } from '../../core/project-file.js';
import { selectProjectAssets } from '../../core/project-selection.js';
import { digest } from '../../core/store.js';
import { png, decode, resize, bounds, bitmap, blit } from '../../core/raster.js';
import { unzipSync } from 'fflate';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const basePath=path.join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge');
const baseIds={ground:'14f1c689-202',path:'aedd59ca-c6b'};
const assetMetadata=({projectId,...a})=>a;
const readable=(e,t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,`${t}: ${JSON.stringify(r.error)}`);return r.result};
const importFile=(e,file)=>readable(e,'project.import_file',{data:fs.readFileSync(file).toString('base64')}).id;
const projectOf=(e,id)=>e.store.load(id).p;
const get=(e,id,aid)=>projectOf(e,id).assets[aid];
export function verifiedUnion(e,sources,styleSourceIndex=0){
 assert.ok(sources.length>0&&sources.length<=8,'Require 1–8 exact fixture archives');
 const selections=[],origin=new Map();let sourceProjectCount=0;
 for(const s of sources){
  const file=path.resolve(s.file),bytes=fs.readFileSync(file),pid=importFile(e,file),p=projectOf(e,pid);
  const chosen=selectProjectAssets(p,s.assetIds,e.store);selections.push({p:chosen.copy,sha256:digest(bytes),selection:chosen.selection,pid,file});sourceProjectCount++;
  for(const [id,a] of Object.entries(chosen.copy.assets)){
   const prior=origin.get(id);
   if(prior){assert.deepEqual(assetMetadata(a),assetMetadata(prior.asset),`Conflicting source asset identity: ${id}`);continue;}
   assert.ok(!a.sceneStage&&!a.styleFamily,'Pilot union accepts native props, rigs, components and terrain only; scene/style family metadata requires a separate reviewed workflow');
   origin.set(id,{asset:a,pid});
  }
 }
 const primary=selections[styleSourceIndex]?.p;assert.ok(primary,'Missing explicit style source');
 assert.ok(primary.style.tileSize===32&&primary.style.worldScale===32&&primary.style.pixelScale===1,'Reference project must have 32 tile/world scale and native 1×');
 const target=structuredClone(primary);target.name='Structural Variation Garden · integration proof';target.assets={};target.categories=[...new Set(selections.flatMap(({p})=>p.categories))];
 // The selected base style stays the comparison reference, not a union of all
 // observed colors (that would make palette agreement a tautology). Never lock
 // or mutate source pixels merely to make a score green.
 target.style.locked=false;
 delete target.propBrushPresets;delete target.materialBrushPresets;
 for(const [id,{asset}] of origin) target.assets[id]={...structuredClone(asset),projectId:target.id};
 const archive=exportProjectFile(target,e.store.db);
 const id=readable(e,'project.import_file',{data:archive.data,name:target.name}).id;
 let composites=0,layers=0;
 for(const [aid,{asset,pid}] of origin){
  const restored=get(e,id,aid);assert.deepEqual(assetMetadata(restored),assetMetadata(asset),`${aid} metadata changed`);
  for(let i=0;i<asset.frames.length;i++){
   assert.deepEqual(e.store.render(restored,i).data,e.store.render(asset,i).data,`${aid} frame ${i}`);composites++;
   for(const l of asset.layers){assert.deepEqual(e.store.render(restored,i,l.id).data,e.store.render(asset,i,l.id).data,`${aid} layer ${l.id} frame ${i}`);layers++;}
  }
  assert.deepEqual(get(e,pid,aid),asset,'Source asset changed');
 }
 return {id,origin,composites,layers,sourceProjectCount,inputs:selections.map(s=>({file:path.basename(s.file),sha256:s.sha256,selection:s.selection}))};
}
function nativeAnchor(a){const xy=a.anchor.map((v,i)=>v*[a.width,a.height][i]);assert.ok(xy.every(v=>Math.abs(v-Math.round(v))<1e-8),`Non-native anchor: ${a.name}`);return xy.map(Math.round)}
function checkEdge(image){let alpha=0;for(let i=3;i<image.data.length;i+=4)if(image.data[i]!==0&&image.data[i]!==255)alpha++;return alpha}
function write(out,name,buf){fs.writeFileSync(path.join(out,name),buf)}
function groundContact(go,building,placement){
 const boxes=placement.collisionFootprints??[];assert.ok(boxes.length,'Native canonical foundation required for contact shadow');
 const ink='#365b43', margin=3, dx=5,dy=3;
 const left=Math.floor(Math.min(...boxes.map(b=>b.dx-b.width/2))-margin),top=Math.floor(Math.min(...boxes.map(b=>b.dy-b.height/2))-margin);
 const right=Math.ceil(Math.max(...boxes.map(b=>b.dx+b.width/2))+dx+margin),bottom=Math.ceil(Math.max(...boxes.map(b=>b.dy+b.height/2))+dy+margin);
 const w=right-left,h=bottom-top,anchor=[-left,-top-1];assert.ok(w<=256&&h<=256&&anchor.every((v,i)=>v>=0&&v<=[w,h][i]));
 const a=go('asset.create',{name:building.name.slice(0,65)+' · contact shadow',category:'Effects',width:w,height:h}).asset;
 const mask=(x,y,spread,sx,sy)=>boxes.some(b=>{const ax=Math.max(0,Math.abs(x-sx-b.dx)-b.width/2),ay=Math.max(0,Math.abs(y-sy-b.dy)-b.height/2);return ax*ax+ay*ay<=spread*spread});
 const layerRuns=(spread,sx,sy)=>{const runs=[];for(let y=0;y<h;y++)for(let x=0;x<w;){if(!mask(x+left+0.5,y+top+0.5,spread,sx,sy)){x++;continue;}let end=x+1;while(end<w&&mask(end+left+0.5,y+top+0.5,spread,sx,sy))end++;runs.push({x,y,length:end-x,color:ink});x=end;}return runs;};
 const outer=a.layers[0].id;go('layer.update',{assetId:a.id,layerId:outer,patch:{name:'Soft native footprint falloff',opacity:.18}});go('draw.pixel_runs',{assetId:a.id,layerId:outer,runs:layerRuns(3,dx,dy)});
 const inner=go('layer.create',{assetId:a.id,name:'Contact under foundation'}).layerId;go('layer.update',{assetId:a.id,layerId:inner,patch:{opacity:.32}});go('draw.pixel_runs',{assetId:a.id,layerId:inner,runs:layerRuns(1,2,1)});
 go('asset.update',{assetId:a.id,patch:{anchor:[anchor[0]/w,anchor[1]/h],pivot:[.5,.5],references:[building.id],tileSize:32,worldScale:32,pixelScale:1,perspective:'Three-quarter',description:'Independent local contact shadow from the canonical footprint; not dynamic volume lighting.'}});
 return {assetId:a.id,x:placement.x,y:placement.y-1,anchor};
}
export function composeVariationScene(config,out){
 const e=new Engine(':memory:');fs.mkdirSync(out,{recursive:true});
 try{
  const sources=[{file:basePath,assetIds:[baseIds.ground,baseIds.path,...(config.baseAssetIds??[])]},...config.sources];
  const verified=verifiedUnion(e,sources),pid=verified.id,go=(t,a={})=>readable(e,t,{projectId:pid,...a});
  const style=projectOf(e,pid).style, sourcePixels=Object.fromEntries([...verified.origin].map(([aid,{asset}])=>[aid,asset.frames.map((_,i)=>digest(e.store.render(asset,i).data))]));
  const w=config.columns*32,h=config.rows*32;assert.ok(w<=1024&&h<=1024&&w>=384&&h>=320);
  const terrain=config.terrain??{foregroundAssetId:baseIds.path,backgroundAssetId:baseIds.ground};
  const baseTiles={...terrain,variants:Boolean(terrain.foregroundVariantAssetIds?.length||terrain.backgroundVariantAssetIds?.length),distribution:'neighbor'};
  const mapArgs={baseTiles,grid:Array(config.rows).fill('0'.repeat(config.columns))};
  const mapPreview=go('tileset.preview',mapArgs);assert.equal(mapPreview.validation.status,'Passed');assert.equal(mapPreview.validation.seams,0);assert.equal(mapPreview.validation.combinations,256);
  const mapId=go('tileset.save',{...mapArgs,name:'Native meadow · quiet baseline'}).assetId;
  const pathRecipe={width:w,height:h,seed:82,edgeStrength:2,paths:config.paths};
  const savedPath=go('terrain.path.save',{name:'Variable-width village lanes',recipe:pathRecipe,baseTiles:terrain}).asset;
  const pathOverlay={assetId:savedPath.id,layerId:savedPath.layers.find(l=>l.name==='Continuous path').id};
  const props=[], reviewedItems=[], entries=[];
  for(const spec of config.props){let a=get(e,pid,spec.id);assert.ok(a,'Unknown prop '+spec.id);let snapshotOf=null;
   // Native static-prop contract deliberately rejects animated direction sets.
   // For the secondary body comparison, explicitly bake a separate exact idle
   // pose via native editable pixel runs; its original 4-view rig stays intact.
   if(spec.staticPose){const origin=a,img=e.store.render(origin,0);assert.ok(origin.frames.length>1&&checkEdge(img)===0,'Static pose requires original binary-alpha animation');
    const copy=go('asset.create',{name:origin.name.slice(0,65)+' · idle comparison',category:'Characters',width:img.w,height:img.h}).asset;
    const runs=[];for(let y=0;y<img.h;y++)for(let x=0;x<img.w;){const off=(y*img.w+x)*4;if(!img.data[off+3]){x++;continue;}const color='#'+img.data.subarray(off,off+3).toString('hex');let end=x+1;while(end<img.w&&img.data[(y*img.w+end)*4+3]===255&&img.data.subarray((y*img.w+end)*4,(y*img.w+end)*4+3).toString('hex')===color.slice(1))end++;runs.push({x,y,length:end-x,color});x=end;}
    go('draw.pixel_runs',{assetId:copy.id,layerId:copy.layers[0].id,runs});go('asset.update',{assetId:copy.id,patch:{anchor:origin.anchor,pivot:origin.pivot,references:[origin.id],tileSize:origin.tileSize,worldScale:origin.worldScale,pixelScale:origin.pixelScale,perspective:origin.perspective,description:'Static idle comparison only; original directional rig retained.'}});a=get(e,pid,copy.id);assert.deepEqual(e.store.render(a,0).data,img.data,'Static comparison pixels changed');snapshotOf=origin.id;
   }
   const expectedAnchor=spec.anchor??nativeAnchor(a);
   const obj=a.buildingConstruction?go('building_constructor.placement',{assetId:a.id,x:spec.x,y:spec.y}).prop:{assetId:a.id,x:spec.x,y:spec.y,anchor:expectedAnchor,...(spec.collision?{collision:spec.collision}:{}),...(spec.collisionFootprints?{collisionFootprints:spec.collisionFootprints}:{})};
   if(spec.anchor)assert.deepEqual(obj.anchor,expectedAnchor,'Explicit world anchor differs');
   const img=e.store.render(a,0),box=bounds(img);assert.ok(box);const l=spec.x-obj.anchor[0]+box.x,t=spec.y-obj.anchor[1]+box.y;
   assert.ok(l>=0&&t>=0&&l+box.w<=w&&t+box.h<=h,`${a.name} clipped in scene`);
   if(spec.contactShadow&&a.buildingConstruction){const shadow=groundContact(go,a,obj);props.push(shadow);entries.push({id:shadow.assetId,name:a.name+' · contact shadow',role:'contact-shadow',shadowOf:a.id,worldAnchor:[shadow.x,shadow.y],nativeAnchor:shadow.anchor});}
   props.push(obj);entries.push({id:a.id,name:a.name,role:spec.role,...(snapshotOf?{staticPoseOf:snapshotOf}:{}),canvas:[a.width,a.height],visibleBounds:box,worldAnchor:[spec.x,spec.y],nativeAnchor:obj.anchor,...(spec.footprintNote?{footprintNote:spec.footprintNote}:{}),partialAlpha:checkEdge(img),declaredScale:{tileSize:a.tileSize,worldScale:a.worldScale,pixelScale:a.pixelScale},lighting:spec.sourceLighting??null,perspective:spec.sourcePerspective??null});
   if(!reviewedItems.some(r=>r.assetId===a.id))reviewedItems.push({assetId:a.id,role:spec.role,requireBinaryAlpha:!spec.allowPartialAlpha,expectedGridStep:1,...(spec.sourceLighting?{sourceLighting:spec.sourceLighting}:{}),...(spec.sourcePerspective?{sourcePerspective:spec.sourcePerspective}:{}),...(spec.physicalBoundsCells?{physicalBoundsCells:spec.physicalBoundsCells}:{})});
  }
  let player;
  if(config.player){const a=get(e,pid,config.player.id);assert.ok(a);player={assetId:a.id,anchorMode:'authored',walkSpeed:config.player.walkSpeed??24,...(config.player.walkProjectionY?{walkProjectionY:config.player.walkProjectionY}:{})};}
  for(const aid of [...(config.player?[config.player.id]:[]),...(config.additionalCharacterIds??[])]){
   const a=get(e,pid,aid);assert.ok(a,'Missing character review root');const ids=a.directionSet?Object.values(a.directionSet.members):[a.id];
   for(const viewId of ids){const v=get(e,pid,viewId);assert.ok(v);const old=reviewedItems.findIndex(r=>r.assetId===viewId);const fields={assetId:viewId,role:'character',allFrames:true,requireBinaryAlpha:true,expectedGridStep:1,physicalBoundsCells:{width:[0.25,1.4],height:[0.55,1.35]}};if(old>=0)reviewedItems[old]={...reviewedItems[old],...fields};else reviewedItems.push(fields);}
  }
  const scene={mapId,pathOverlay,spawn:config.spawn,props,blocked:[],...(player?{player}:{})};
  const projectVersion=e.store.load(pid).version,before=go('scene.stage.preview',{scene});assert.equal(e.store.load(pid).version,projectVersion);
  const saved=go('scene.stage.save',{scene,name:'Structural Variation Garden'}),sceneId=saved.assetId;
  const re=go('scene.stage.preview',{assetId:sceneId});assert.equal(before.data,re.data);
  const img=decode(Buffer.from(re.data,'base64'));write(out,'scene-native.png',png(img));write(out,'scene-2x.png',png(resize(img,img.w*2,img.h*2)));
  const archives={};for(const target of ['godot','phaser']){const z=Buffer.from(go('scene.stage.export',{assetId:sceneId,target}).data,'base64');write(out,`scene-${target}.zip`,z);const fs=unzipSync(z);archives[target]=JSON.parse(Buffer.from(fs[(target==='phaser'?'assets/':'')+'scene.json']));}assert.deepEqual(archives.godot,archives.phaser);
  const chunks=[];let frames=0;for(let i=0;i<reviewedItems.length;){let j=i,n=0;while(j<reviewedItems.length){const a=get(e,pid,reviewedItems[j].assetId),count=reviewedItems[j].allFrames?a.frames.length:1;if(n+count>100)break;n+=count;j++;}assert.ok(j>i,'Asset has more than 100 review frames');chunks.push(go('quality.review_style_pack',{items:reviewedItems.slice(i,j),requireLockedPalette:false,detail:'rows'}));frames+=n;i=j;}
  for(const [aid,hashes] of Object.entries(sourcePixels))assert.deepEqual(get(e,pid,aid).frames.map((_,i)=>digest(e.store.render(get(e,pid,aid),i).data)),hashes,'Source pixel changed in staging');
  const roots=[sceneId,...config.props.map(p=>p.id),...(config.player?[config.player.id]:[])];
  // Include every explicit selected root for editable component/variant rehearsal.
  const allIds=[...new Set([...roots,...sources.flatMap(s=>s.assetIds)])];
  const archive=go('project.export_file',{assetIds:allIds});write(out,'variation-garden.spriteforge',Buffer.from(archive.data,'base64'));
  const pid2=readable(e,'project.import_file',{data:archive.data}).id;assert.equal(readable(e,'scene.stage.preview',{projectId:pid2,assetId:sceneId}).data,re.data);
  let reopenedFrames=0;for(const a of Object.values(projectOf(e,pid2).assets)){const old=get(e,pid,a.id);for(let i=0;i<a.frames.length;i++){assert.deepEqual(e.store.render(old,i).data,e.store.render(a,i).data);reopenedFrames++;}}
  const proof={scope:'Source-only independent native project selection union, exact visual identity and Scene Editor context; not a generic production merge or premium art judgement. Palette relative to a previous fixed baseline, no palette manipulation.',sceneId,mapId,sourceProjectCount:verified.sourceProjectCount,inputs:verified.inputs,sourceCompositeFramesExact:verified.composites,sourceLayerFramesExact:verified.layers,reopenedFramesExact:reopenedFrames,grid:[config.columns,config.rows],validation:mapPreview.validation,entries,styleAuditFrames:frames,styleAudit:chunks.map(c=>({summary:c.summary,profile:c.profile,entries:c.entries.map(x=>({assetId:x.assetId,name:x.name,frame:x.frame,checks:x.checks,rgbaSha256:x.rgbaSha256,native:x.native,palette:x.palette,artReview:x.artReview}))})),manifest:archives.godot,sourceRastersUnchanged:true,engineManifestExact:true};
  write(out,'proof.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({sceneId,sourceProjectCount:verified.sourceProjectCount,sourceCompositeFramesExact:verified.composites,sourceLayerFramesExact:verified.layers,reopenedFrames,styleAuditFrames:frames,props:props.length},null,2));return proof;
 }finally{e.store.db.close()}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const config=JSON.parse(fs.readFileSync(process.argv[2]));composeVariationScene(config,path.resolve(process.argv[3]??'output/night-variation'));
}
