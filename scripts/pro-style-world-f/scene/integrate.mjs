// Source-only union of the independently authored Misli Meşə pilots.
// Existing portable selection/export/import only. No new merge API.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {selectProjectAssets} from '../../../core/project-selection.js'
import {exportProjectFile} from '../../../core/project-file.js'
import {bounds,decode,png,resize,bitmap,blit} from '../../../core/raster.js'
const root=resolve('sample/pro-style-world-f')
const [outArg=join(root,'scene'),baseFile=join(root,'scene/village-base.spriteforge'),buildingFile=join(root,'buildings/misli-woodland-buildings.spriteforge'),propFile=join(root,'props/village-props.spriteforge'),humanFile=join(root,'humans/humans-editable.spriteforge'),treeFile=join(root,'trees/trees.spriteforge'),treeIdsArg='6458d30c-9f7,b5fead18-de6,999fc8b7-ba9,a8bd4361-f4a,4d77da04-514,3f289ce4-8fe']=process.argv.slice(2)
assert.ok(treeFile&&treeIdsArg,'Supply trees portable path and comma-separated tree asset IDs; first two are placed, rest remain editable')
const treeIds=treeIdsArg.split(',');assert.ok(treeIds.length>=2&&new Set(treeIds).size===treeIds.length)
const out=resolve(outArg);mkdirSync(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),put=(n,b)=>writeFileSync(join(out,n),b)
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const get=id=>e.store.load(id).p
const originalInputs=new Map(),sourceProject=file=>{const bytes=readFileSync(file),pid=call('project.import_file',{data:bytes.toString('base64')}).id;originalInputs.set(file,sha(bytes));return pid}
const strip=({projectId,...a})=>a
const alphaBounds=(b,at)=>b.data[at+3]
function nativeAnchor(a){assert.ok(Array.isArray(a.anchor),'Missing explicit anchor: '+a.name);const px=a.anchor.map((v,i)=>v*[a.width,a.height][i]);assert.ok(px.every(v=>Math.abs(v-Math.round(v))<1e-6));return px.map(Math.round)}
// Exact continuous-rectangle union, no half-pixel center on ordinary props.
// An odd span can be covered by two overlapping even spans (one-pixel
// overlap). All pixels in source rect remain, no extra pixel. No engine schema change.
function spans(start,n){
 assert.ok(Number.isInteger(start)&&Number.isInteger(n)&&n>=2&&n<=127)
 if(n<=64&&n%2===0)return [[start,n]]
 if(n%2===0)return [[start,64],[start+64,n-64]]
 const left=n>64?64:2*Math.ceil((n+1)/4)
 return [[start,left],[start+left-1,n-left+1]]
}
function footprints(a,anchor){
 if(!a.collision)return []
 const c=a.collision,boxes=spans(c.x,c.width).flatMap(([x,w])=>spans(c.y,c.height).map(([y,h])=>({dx:x+w/2-anchor[0],dy:y+h/2-anchor[1],width:w,height:h})))
 assert.ok(boxes.length<=4&&boxes.every(b=>Number.isInteger(b.dx)&&Number.isInteger(b.dy)&&b.width<=64&&b.height<=64))
 const expected=new Set(),actual=new Set()
 for(let y=c.y;y<c.y+c.height;y++)for(let x=c.x;x<c.x+c.width;x++)expected.add(y*a.width+x)
 for(const b of boxes){const x0=anchor[0]+b.dx-b.width/2,y0=anchor[1]+b.dy-b.height/2
  for(let y=y0;y<y0+b.height;y++)for(let x=x0;x<x0+b.width;x++)actual.add(y*a.width+x)}
 assert.deepEqual(actual,expected,a.name+' exact source collision union')
 return boxes
}
try{
 const basePid=sourceProject(baseFile),base=get(basePid),style=structuredClone(base.style)
 const styleFields=['name','palette','locked','materials','tileSize','pixelScale','worldScale','lighting','shadow','perspective']
 const allowed=new Set(style.palette.map(c=>c.toLowerCase()))
 const find=(pid,id)=>{const a=get(pid).assets[id];assert.ok(a,'Missing source asset '+id);return a}
 const buildings=sourceProject(buildingFile),props=sourceProject(propFile),human=sourceProject(humanFile),trees=sourceProject(treeFile)
 const members={smith:'659d2289-07c',traveler:'e87fc1ce-029',cottage:'21990195-f59',smithy:'49c5ccd8-c27',stable:'04c7b8e3-173',cart:'3d64c009-d62',lantern:'1b6e0b22-a9d',gate:'2cb21067-20b',rack:'f4157d6f-36a',treeA:treeIds[0],treeB:treeIds[1]}
 const groups=[
  {pid:buildings,ids:[members.cottage,members.smithy,members.stable]},
  {pid:props,ids:[members.cart,members.lantern,members.gate,members.rack]},
  {pid:human,ids:[...Object.values(find(human,members.smith).directionSet.members),...Object.values(find(human,members.traveler).directionSet.members)]},
  {pid:trees,ids:treeIds}
 ]
 const target=structuredClone(base),origins=new Map(Object.entries(base.assets).map(([id,a])=>[id,{a,pid:basePid}]))
 for(const {pid,ids} of groups){
  const source=get(pid)
  for(const k of styleFields)assert.deepEqual(source.style[k],style[k],'Shared style field '+k)
  const selection=selectProjectAssets(source,ids,e.store)
  for(const [id,a] of Object.entries(selection.copy.assets)){
   assert.ok(!origins.has(id),'Duplicate source asset ID '+id)
   assert.ok(!a.sceneStage&&!a.tileset&&!a.atlasId&&!a.styleFamily,'Unexpected selected source dependency '+a.name)
   target.assets[id]={...structuredClone(a),projectId:target.id};origins.set(id,{a,pid})
  }
  target.categories=[...new Set([...target.categories,...selection.copy.categories])]
 }
 target.name='Misli Meşə · shared native world'
 const pid=call('project.import_file',{data:exportProjectFile(target,e.store.db).data}).id,p=get(pid)
 let exactComposite=0,exactLayers=0;const opacityExceptions=[]
 for(const [id,{a,pid:origin}] of origins){
  const b=p.assets[id];assert.deepEqual(strip(b),strip(a),a.name)
  for(let f=0;f<a.frames.length;f++){
   const source=e.store.render(a,f),out=e.store.render(b,f);assert.deepEqual(out.data,source.data);exactComposite++
   for(const l of a.layers){const before=e.store.render(a,f,l.id),after=e.store.render(b,f,l.id);assert.deepEqual(before.data,after.data);exactLayers++}
   if(origin!==basePid){
    let partial=0,outsideOpaque=0,outsidePartial=0
    for(let j=0;j<source.data.length;j+=4){const alpha=source.data[j+3];if(!alpha)continue
     const c='#'+source.data.subarray(j,j+3).toString('hex')
     if(alpha!==255)partial++
     if(!allowed.has(c)){if(alpha===255)outsideOpaque++;else outsidePartial++}
    }
    // All authored visible-opaque artwork must fit the chosen project palette.
    // A partially transparent shadow is recorded rather than flattened/recolored.
    assert.equal(outsideOpaque,0,a.name+' outside palette opaque pixels')
    if(partial||outsidePartial)opacityExceptions.push({assetId:id,frame:f,partial,outsidePartial})
   }
  }
  assert.deepEqual(get(origin).assets[id],a)
 }
 const go=(tool,args={})=>call(tool,{projectId:pid,...args})
 const baseScene=Object.values(p.assets).find(a=>a.name==='Misli Meşə · village base');assert.ok(baseScene)
 const scene=structuredClone(baseScene.sceneStage)
 const path=e.store.render(p.assets[scene.pathOverlay.assetId],0,scene.pathOverlay.layerId)
 const terrain=e.store.render(p.assets[scene.mapId]),ground=blit(bitmap(terrain.w,terrain.h),terrain);blit(ground,path)
 assert.deepEqual([ground.w,ground.h],[640,448])
 // Align actual door centers to approach spurs, native scale unchanged.
 const locations=[
  ['cottage',116,172,true],['smithy',304,172,true],['stable',509,172,true],
  ['treeA',75,374,false],['treeB',138,407,false],['treeB',586,419,false],
  ['cart',472,307,false],['lantern',210,192,false],['gate',560,315,false],['rack',235,327,false],
  ['traveler',390,236,true]
 ]
 const ownership=new Int16Array(640*448).fill(-1),placements=[]
 for(const [index,[alias,x,y,allowRoad]] of locations.entries()){
  const a=p.assets[members[alias]],anchor=nativeAnchor(a),b=e.store.render(a,0),bb=bounds(b)
  assert.ok(bb)
  const animated=a.frames.length>1
  assert.ok(!animated||alias==='treeA'||alias==='treeB')
  assert.ok(a.pixelScale===1&&a.tileSize===32&&a.worldScale===32,a.name+' unexpected source scale')
  const prop={assetId:a.id,x,y,anchor},boxes=animated?[]:footprints(a,anchor)
  if(boxes.length)prop.collisionFootprints=boxes
  // Current animated decorative prop API intentionally has no collisions.
  // Keep authored root collision on source asset, don't pretend scene uses it.
  if(animated){const clip=a.clips.find(c=>c.tag==='breeze'&&c.loop===true);assert.ok(clip);prop.animation={tag:clip.tag,phaseMs:alias==='treeA'?80:index===4?540:970}}
  let visible=0,roadOverlap=0,overlap=0
  const occupancy=new Uint8Array(a.width*a.height)
  for(let f=0;f<a.frames.length;f++){const image=e.store.render(a,f);for(let at=3;at<image.data.length;at+=4)if(image.data[at])occupancy[(at-3)/4]=1}
  for(let yy=0;yy<b.h;yy++)for(let xx=0;xx<b.w;xx++){
   if(!occupancy[yy*b.w+xx])continue
   const dx=x-anchor[0]+xx,dy=y-anchor[1]+yy;assert.ok(dx>=0&&dy>=0&&dx<640&&dy<448,a.name+' clipping')
   const k=dy*640+dx
   if(path.data[k*4+3]!==0)roadOverlap++
   if(ownership[k]>=0)overlap++
   ownership[k]=index;visible++
  }
  assert.ok(!overlap,a.name+' overlaps another prop; revise layout')
  assert.ok(allowRoad||!roadOverlap,a.name+' overlaps path: '+roadOverlap)
  scene.props.push(prop);placements.push({alias,assetId:a.id,name:a.name,dimensions:[a.width,a.height],x,y,anchor,sourceCollision:a.collision??null,collisionFootprints:boxes,sourceCollisionExactUnion:!animated,animation:prop.animation??null,collisionScope:animated?'Source root collision retained, scene animated props do not support runtime collision.':'Exact source footprint union',visible,roadOverlap,overlap})
 }
 // One bounded manual shoulder pass on a separate editable path copy.
 // Original native path/base and base scene remain byte-identical.
 const pathSource=p.assets[scene.pathOverlay.assetId],pathLayer=scene.pathOverlay.layerId
 const roadBefore=Buffer.from(path.data),editorCopy=go('asset.duplicate',{assetId:pathSource.id,name:'Misli Meşə · hand-edited road shoulders'})
 const pathId=editorCopy.assetId
 const chosen=new Map()
 const edgeAt=(x,side)=>{
  const pixels=[];for(let y=194;y<288;y++)if(path.data[(y*640+x)*4+3])pixels.push(y)
  if(!pixels.length)return null
  return side===1?Math.max(...pixels):Math.min(...pixels)
 }
 const ink=(x,y,color)=>{
  if(x<2||x>=638||y<2||y>=446)return
  const k=y*640+x
  if(ownership[k]>=0||Math.hypot(x-304,y-240)<20)return
  chosen.set(k,color)
 }
 // Near edges, small connected soil tongues/grass incursions. Unobstructed
 // anchors chosen from the actual whole-scene native view, not random noise.
 for(const [x,side] of [[22,1],[64,1],[174,1],[196,1],[269,1],[330,1],[412,1],[451,1],[544,1],[608,1],[34,-1],[179,-1],[400,-1],[603,-1]]){
  for(const [dx,depth] of [[-3,0],[-2,1],[-1,1],[0,2],[1,1],[2,1],[3,0]]){
   const xx=x+dx,edge=edgeAt(xx,side);if(edge===null)continue
   // A connected bank nick in the material at the grass/earth contact.
   for(let n=0;n<=depth;n++)ink(xx,edge+side*n,style.materials.soil[n===0?0:1])
  }
  const edge=edgeAt(x,side);if(edge===null)continue
  for(const [dx,dy,c] of [[-2,4,0],[-1,4,0],[0,3,0],[1,4,0],[2,4,0],[-2,3,2],[-1,2,2],[0,1,2],[1,2,2],[2,3,2]]){
   ink(x+dx,edge+side*dy,style.materials.grass[c])
  }
 }
 const actions=[...chosen].map(([k,color])=>({tool:'draw.stroke',args:{assetId:pathId,layerId:pathLayer,kind:'pencil',points:[[k%640,Math.floor(k/640)]],color}}))
 for(let i=0;i<actions.length;i+=80)go('workflow.batch',{steps:actions.slice(i,i+80)})
 const revisedPath=e.store.render(get(pid).assets[pathId],0,pathLayer)
 let shoulderChanged=0;for(let at=0;at<path.data.length;at+=4){if(!roadBefore.subarray(at,at+4).equals(revisedPath.data.subarray(at,at+4)))shoulderChanged++}
 assert.ok(shoulderChanged>0&&shoulderChanged<=chosen.size)
 assert.deepEqual(e.store.render(get(pid).assets[pathSource.id],0,pathLayer).data,roadBefore)
 scene.pathOverlay={assetId:pathId,layerId:pathLayer}
 scene.player={assetId:members.smith,anchorMode:'authored',walkSpeed:20}
 const actor=p.assets[members.smith];assert.deepEqual(nativeAnchor(actor),[16,29])
 const beforeShoulders=go('scene.stage.preview',{scene:{...scene,pathOverlay:baseScene.sceneStage.pathOverlay}})
 const preview=go('scene.stage.preview',{scene}),saved=go('scene.stage.save',{scene,name:'Misli Meşə · village integrated'})
 const sceneId=saved.assetId
 const native=data(preview),render=decode(native),beforeNative=decode(data(beforeShoulders));assert.deepEqual(e.store.render(get(pid).assets[sceneId]).data,render.data)
 let shoulderSceneDelta=0;for(let k=0;k<render.data.length/4;k++){const at=k*4;if(render.data.readUInt32BE(at)!==beforeNative.data.readUInt32BE(at)){assert.ok(chosen.has(k));shoulderSceneDelta++}}
 const alternates=[]
 if(treeIds.length>=6){
  for(const [state,elm,pine] of [['autumn',treeIds[2],treeIds[1]],['snow-tree',treeIds[3],treeIds[5]]]){
   const alternate=structuredClone(scene);alternate.props=alternate.props.map(q=>q.assetId===members.treeA?{...q,assetId:elm}:q.assetId===members.treeB?{...q,assetId:pine}:q)
   const v=go('scene.stage.preview',{scene:alternate}),id=go('scene.stage.save',{scene:alternate,name:'Misli Meşə · '+state+' trees only'}).assetId,b=decode(data(v));let changed=0
   for(let k=0;k<render.data.length/4;k++)if(render.data.readUInt32BE(k*4)!==b.data.readUInt32BE(k*4)){changed++;const x=k%640,y=Math.floor(k/640);assert.ok(placements.filter(p=>p.alias.startsWith('tree')).some(p=>x>=p.x-p.anchor[0]&&x<p.x-p.anchor[0]+p.dimensions[0]&&y>=p.y-p.anchor[1]&&y<p.y-p.anchor[1]+p.dimensions[1]),'Alternate state touched non-tree pixels')}
   assert.ok(changed>0);put(state==='snow-tree'?'snow-tree-scene-native.png':state+'-tree-scene-native.png',data(v));alternates.push({state,sceneId:id,changedPixels:changed,terrainOriginal:true,scope:'Tree states only, no global seasonal terrain'})
  }
 }
 const current=get(pid)
 // Exact source closure remains intact after new scene save.
 for(const [id,{a}] of origins)assert.deepEqual(strip(current.assets[id]),strip(a))
 const godot=unzipSync(data(go('scene.stage.export',{assetId:sceneId,target:'godot'}))),phaser=unzipSync(data(go('scene.stage.export',{assetId:sceneId,target:'phaser'})))
 const meta=JSON.parse(Buffer.from(godot['scene.json']))
 assert.deepEqual(meta,JSON.parse(Buffer.from(phaser['assets/scene.json'])))
 assert.deepEqual(Buffer.from(godot['preview.png']),native)
 for(const name of ['atlas.png','map.json','tileset.json','path-overlay.png'])assert.deepEqual(godot[name],phaser['assets/'+name])
 const match=(desc,raster)=>{const first=Buffer.from(godot[desc.image]),second=Buffer.from(phaser['assets/'+desc.image]);assert.deepEqual(first,second);assert.deepEqual(decode(first).data,raster.data)}
 let propOccurrences=0,animatedOccurrences=0,playerOccurrences=0
 for(const [i,prop] of scene.props.entries()){
  const info=meta.props[i],a=current.assets[prop.assetId]
  assert.deepEqual(info.anchor,prop.anchor);assert.deepEqual(info.collisionFootprints,prop.collisionFootprints)
  if(prop.animation){
   assert.equal(info.animation.phaseMs,prop.animation.phaseMs)
   const order=a.clips.find(c=>c.tag===prop.animation.tag)?.order??a.frames.flatMap((f,i)=>f.tag===prop.animation.tag?[i]:[])
   assert.equal(order.length,info.animation.frames.length)
   for(const [j,f] of info.animation.frames.entries()){assert.equal(f.duration,a.frames[order[j]].duration);match(f,e.store.render(a,order[j]));animatedOccurrences++}
  }else{match(info,e.store.render(a,0));propOccurrences++}
 }
 assert.deepEqual(meta.player.anchor,[16,29]);assert.equal(meta.player.walkSpeed,20)
 for(const [dir,views] of Object.entries(meta.player.views)){
  const a=current.assets[actor.directionSet.members[dir]]
  for(const [tag,clip] of Object.entries(views)){
   const order=a.clips.find(c=>c.tag.toLowerCase()===tag)?.order??a.frames.flatMap((f,i)=>f.tag.toLowerCase()===tag?[i]:[])
   assert.equal(order.length,clip.length)
   for(const [i,entry] of clip.entries()){const f=order[i];assert.equal(entry.duration,a.frames[f].duration);match(entry,e.store.render(a,f));playerOccurrences++}
  }
 }
 const archive=data(go('project.export_file')),reopen=call('project.import_file',{data:archive.toString('base64')}).id
 assert.equal(call('scene.stage.preview',{projectId:reopen,assetId:sceneId}).data,preview.data)
 for(const [id,{a}] of origins)assert.deepEqual(strip(get(reopen).assets[id]),strip(current.assets[id]))
 for(const [file,h] of originalInputs)assert.equal(sha(readFileSync(file)),h)
 let sceneOutside=0
 for(let i=0;i<render.data.length;i+=4)if(render.data[i+3]&&!allowed.has('#'+render.data.subarray(i,i+3).toString('hex')))sceneOutside++
 put('village-before-shoulders.png',data(beforeShoulders));put('village-native.png',native);put('village-nearest-2x.png',png(resize(render,1280,896)))
 put('village-integrated.spriteforge',archive)
 const report={scope:'Independent native sources selected into original Misli Meşə terrain, actual scene stage and export only; runtime separate.',
   sourceArchiveHashes:Object.fromEntries([...originalInputs].map(([path,hash])=>[path.split('/').at(-1),hash])),exactSourceAssets:origins.size,exactCompositeFrames:exactComposite,exactIsolatedLayerFrames:exactLayers,sharedProfileExact:true,sourceOpaqueOutOfPalette:0,opacityExceptions,sceneOutsidePalettePixels:sceneOutside,
   mapNative:[640,448],sceneId,placements,shoulderPass:{editableCopyId:pathId,originalPathId:pathSource.id,originalPathUnchanged:true,changedPixels:shoulderChanged,sceneChangedPixels:shoulderSceneDelta},alternates,player:scene.player,playerFrameOccurrences:playerOccurrences,staticPropOccurrences:propOccurrences,animatedPropFrameOccurrences:animatedOccurrences,engineExportParity:true,sourceUnchanged:true,portableReopenExact:true,archiveSha256:sha(archive),
   limitations:['Source authored shadow alpha may create composited terrain colors outside the shared palette; no destructive force recolor.','Traveler is a neutral static comparator, no extra animated NPC claim.','Two trees use authored breeze loops and independent phases; original collision metadata is kept but the existing animated scene prop API cannot make them solid. No automatic calendar.','Actual runtime next.']}
 put('integration-proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({sceneId,assets:origins.size,frames:exactComposite,layers:exactLayers,propOccurrences,playerOccurrences,sceneOutside,placements:placements.map(p=>({alias:p.alias,roadOverlap:p.roadOverlap,footprints:p.collisionFootprints.length}))},null,2))
}finally{e.store.db.close()}
