import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../core/raster.js'
import {framePlacements} from '../../core/layer-placement.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {stance,dirs,coords,phases,speed,contactSpecs,vectors,drawMaps,drawSteps} from './native-design.mjs'
const here=new URL('./',import.meta.url),old=new URL('../character-motion-foundation-pro/',here),read=(dir,n)=>readFileSync(new URL(n,dir)),put=(n,b)=>writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const v4=JSON.parse(read(old,'proof.json')),source=read(old,'worker-motion.spriteforge'),palette=v4.palette,e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id
const go=(tool,args={})=>call(tool,{projectId,...args}),inspect=assetId=>go('asset.inspect',{assetId}).asset,render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})),batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const tags=['idle','walk','run','water'],oldAssets=Object.fromEntries(dirs.map(d=>[d,inspect(v4.group[d])])),oldHashes=Object.fromEntries(dirs.map(d=>[d,oldAssets[d].frames.map((_,i)=>sha(render(v4.group[d],i)))]))
const bg=[222,216,194,255],fill=im=>{for(let i=0;i<im.data.length;i+=4)im.data.set(bg,i)}
function world(d,pose){const w={root:d==='left'?[15,29]:[16,29],head:pose.head,torso:pose.torso,hips:pose.hips};for(const s of ['near','far']){const p=pose[s];Object.assign(w,{[s+'-thigh']:p.hip,[s+'-shin']:p.knee,[s+'-foot']:p.ankle,[s+'-upper-arm']:p.shoulder,[s+'-forearm']:p.elbow,[s+'-hand']:p.hand})}return w}
function poseSteps(a,d,index,pose){const w=world(d,pose),steps=a.skeleton.chains.map(({id:chainId})=>({tool:'skeleton.target',args:{assetId:a.id,index,chainId}}));for(const bone of a.skeleton.bones){if(!w[bone.id]){steps.push({tool:'skeleton.pose',args:{assetId:a.id,index,boneId:bone.id,x:0,y:0,degrees:0}});continue}
 const parent=w[bone.parentId]??[0,0],delta=w[bone.id].map((v,i)=>v-parent[i]-bone.offset[i]);steps.push({tool:'skeleton.pose',args:{assetId:a.id,index,boneId:bone.id,x:delta[0],y:delta[1],degrees:0}})}return steps}
function neutral(d,variant){
 const a=go('asset.create',{name:'Orchard V5 '+variant+' neutral '+d,width:32,height:32,category:'Characters'}).asset,assetId=a.id,pose=stance(d,'idle',0,variant),maps=drawMaps(d,pose),layerMap={}
 for(const [i,l]of oldAssets[d].layers.entries()){
  const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name:l.name}).layerId;if(i===0)go('layer.update',{assetId,layerId,patch:{name:l.name}});layerMap[l.name]=layerId
  // Draw actual base pixels, not a cel living in frame zero.
  const m=maps[l.name];assert.ok(m,l.name);const steps=[]
  for(let y=0;y<32;y++)for(let x=0;x<32;){const col=m.get(y*32+x);if(!col){x++;continue}let end=x+1;while(end<32&&m.get(y*32+end)===col)end++;steps.push({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[col]}});x=end}
  batch(steps);if(l.name==='Watering can')go('layer.update',{assetId,layerId,patch:{visible:false}})
 }
 return assetId
}
function rigged(d,sourceId,variant){
 const id=go('skeleton.reuse',{assetId:sourceId,templateId:v4.group[d],tags,name:'Orchard V5 '+variant+' '+d}).assetId
 const a=inspect(id),pose=stance(d,'idle',0,variant),rest=Object.fromEntries(Object.entries(world(d,pose)).map(([k,v])=>[k,v.map(Math.round)])),sourceLayers=Object.fromEntries(a.layers.map(l=>[l.name,l])),steps=[]
 for(const bone of a.skeleton.bones){if(!rest[bone.id])continue;const parent=rest[bone.parentId]??[0,0];steps.push({tool:'skeleton.rest_pose',args:{assetId:id,boneId:bone.id,offset:rest[bone.id].map((v,i)=>v-parent[i])}})}
 for(const l of a.layers){const bind=a.skeleton.bindings.find(b=>b.layerId===l.id);assert.ok(bind,l.name);const boneId=l.name==='Watering can'?'near-hand':bind.boneId;steps.push({tool:'skeleton.bind_layer',args:{assetId:id,layerId:l.id,boneId,pivot:rest[boneId]??bind.pivot}})}
 batch(steps)
 const b=inspect(id)
 assert.deepEqual(b.frames.map(f=>[f.tag,f.duration,f.event]),oldAssets[d].frames.map(f=>[f.tag,f.duration,f.event]))
 assert.deepEqual(b.anchor,oldAssets[d].anchor);assert.deepEqual(b.pivot,oldAssets[d].pivot)
 go('layer.update',{assetId:id,layerId:sourceLayers['Watering can'].id,patch:{visible:true}})
 return id
}
function paintFrame(a,d,index,pose){
 const layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),steps=poseSteps(a,d,index,pose)
 const can=layers['Watering can']
 steps.push({tool:'timeline.layer_order',args:{assetId:a.id,index,layerId:can,position:'reset'}},{tool:'timeline.keyframe',args:{assetId:a.id,index,layerId:can,opacity:pose.tag==='water'?1:0}})
 if(pose.tag==='water')steps.push({tool:'timeline.layer_order',args:{assetId:a.id,index,layerId:layers['Near glove'],referenceId:can,position:'front'}})
 batch(steps);batch(drawSteps(a.id,index,layers,drawMaps(d,pose),palette))
}
function visible(a,index,im){
 const aa=e.store.load(projectId).p.assets[a.id],layers=framePlacements(aa,aa.frames[index]),owner=Array(1024).fill(null),comp=bitmap(32,32)
 for(const {layer:l,over}of layers){if(!l.visible||l.opacity*(over.opacity??1)===0)continue;const r=e.store.render(aa,index,l.id);for(let i=0;i<1024;i++)if(r.data[i*4+3])owner[i]=l.name;blit(comp,r,0,0)}
 assert.deepEqual(comp.data,im.data)
 const counts=Object.fromEntries(a.layers.map(l=>[l.name,owner.filter(x=>x===l.name).length])),sole={},leg={},j=solveSkeleton(aa.skeleton,aa.frames[index])
 for(const s of ['far','near']){
  const pre=s[0].toUpperCase()+s.slice(1)+' ',boot=owner.flatMap((x,i)=>x===pre+'boot'?[[i%32,Math.floor(i/32)]]:[]),x=owner.flatMap((z,i)=>z?.startsWith(pre)&&['thigh','shin','boot'].some(n=>z===pre+n)?[Math.floor(i/32)]:[])
  const y=Math.max(...boot.map(p=>p[1])),bottom=boot.filter(p=>p[1]===y);sole[s]=bottom.length?{x:bottom.reduce((n,p)=>n+p[0],0)/bottom.length,y,n:bottom.length}:null;leg[s]={height:x.length?Math.max(...x)-Math.min(...x)+1:0,shinThigh:counts[pre+'shin']+counts[pre+'thigh']}
 }
 return {visible:counts,sole,leg,footJoints:Object.fromEntries(['far','near'].map(s=>[s,j.get(s+'-foot')]))}
}
try{
 const selected=process.argv[2]??'B'
 if(process.argv.includes('--preview')){
  const board=bitmap(32*12,32*3);fill(board);const audit={}
  for(const [di,d]of dirs.entries()){
   const oldId=v4.group[d],indices=[0,4,6]
   for(const [i,index]of indices.entries())blit(board,decode(render(oldId,index)),(di*3+i)*32,0)
   for(const [vi,v]of ['A','B'].entries()){
    const source=neutral(d,v),id=rigged(d,source,v),a=inspect(id);audit[v]??={};audit[v][d]=[]
    for(const [i,index]of indices.entries()){
     const f=a.frames[index],pos=a.frames.slice(0,index).filter(x=>x.tag===f.tag).length,p=stance(d,f.tag,pos,v)
     paintFrame(a,d,index,p);const im=decode(render(id,index));blit(board,im,(di*3+i)*32,(vi+1)*32)
     audit[v][d].push({tag:f.tag,pos,...visible(a,index,im)})
    }
   }
  }
  put('candidates-1x.png',png(board));put('candidates-4x.png',png(resize(board,board.w*4,board.h*4)));put('candidate-a-b.json',JSON.stringify(audit,null,2));console.log('PREVIEW READY');process.exit(0)
 }
 const sourceIds={},viewIds={},poseRecords={}
 for(const d of dirs){sourceIds[d]=neutral(d,selected);const id=rigged(d,sourceIds[d],selected),a=inspect(id);poseRecords[d]=[]
  for(const [index,f]of a.frames.entries()){const pos=a.frames.slice(0,index).filter(x=>x.tag===f.tag).length,p=stance(d,f.tag,pos,selected);paintFrame(a,d,index,p);poseRecords[d].push({frame:index,tag:f.tag,position:pos,pose:p})}
  viewIds[d]=id;console.log('NATIVE',d)
 }
 const group=go('character.create_direction_set',{name:'Orchard V5 final native worker',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:viewIds[d]}]))}).directionSet.members
 const duplicate=go('character.duplicate_direction_set',{assetId:group.down,name:'Orchard V5 editable copy'}).directionSet.members
 const walk=bitmap(32*8,32*4),beforeAfter=bitmap(32*8,32*8),all=bitmap(32*8,32*dirs.length*tags.length),neutralBoard=bitmap(32*4,32*2),reports={},visibility={},contactsByView={},summary={}
 for(const im of [walk,beforeAfter,all,neutralBoard])fill(im)
 for(const [di,d]of dirs.entries()){
  const a=inspect(group[d]);assert.equal(a.layers.length,18);assert.equal(a.skeleton.bindings.length,18);assert.deepEqual(a.frames.map(f=>[f.tag,f.duration,f.event]),oldAssets[d].frames.map(f=>[f.tag,f.duration,f.event]));assert.deepEqual(a.anchor,oldAssets[d].anchor);assert.deepEqual(a.pivot,oldAssets[d].pivot)
  reports[d]={frames:[],anchor:a.anchor,pivot:a.pivot,bindings:a.skeleton.bindings.length,clips:a.clips};visibility[d]=[]
  const specs=[...contactSpecs(a.id,d),...[0,4].map((start,k)=>({assetId:a.id,tag:'run',boneId:k?'far-foot':'near-foot',start,end:start+2,velocity:vectors[d].map(x=>x*v4.speed.run),axis:'xy',tolerance:.01}))]
  const validation=go('quality.audit_animation',{assetId:a.id,tags,contacts:specs}).validation
  contactsByView[d]={specs,after:validation.contacts}
  assert.ok(validation.contacts.every(c=>c.drift<=.01),JSON.stringify(validation.contacts))
  blit(neutralBoard,decode(render(v4.sourceIds[d],0)),di*32,0);blit(neutralBoard,decode(render(sourceIds[d],0)),di*32,32)
  for(const [index,f]of a.frames.entries()){
   const bytes=render(a.id,index),im=decode(bytes),hash=sha(bytes),b=bounds(im),pos=a.frames.slice(0,index).filter(x=>x.tag===f.tag).length
   assert.ok(b&&b.x>0&&b.y>0&&b.x+b.w<32&&b.y+b.h<32,JSON.stringify({d,index,b}));assert.deepEqual(bytes,render(duplicate[d],index))
   for(let p=3;p<im.data.length;p+=4)assert.ok([0,255].includes(im.data[p]))
   blit(all,im,pos*32,(di*tags.length+tags.indexOf(f.tag))*32)
   if(f.tag==='walk'){blit(walk,im,pos*32,di*32);blit(beforeAfter,decode(render(v4.group[d],index)),pos*32,di*64);blit(beforeAfter,im,pos*32,di*64+32)}
   reports[d].frames.push({frame:index,tag:f.tag,duration:f.duration,event:f.event??null,hash,bounds:b,maxIK:null,activeIKContacts:0})
   visibility[d].push({frame:index,tag:f.tag,position:pos,...visible(a,index,im),celOverrides:Object.keys(e.store.load(projectId).p.assets[a.id].frames[index].overrides).filter(k=>e.store.load(projectId).p.assets[a.id].frames[index].overrides[k].pixels).length})
  }
  const rows=visibility[d].filter(x=>x.tag==='walk')
  const soleMetrics=[];for(const spec of specs){const r=visibility[d].filter(x=>x.tag===spec.tag),s=spec.boneId.split('-')[0];let first=null,max=0,unmeasurable=[];for(let p=spec.start;p<=spec.end;p++){const v=r[p].sole[s],t=(p-spec.start)*(spec.tag==='walk'?95:65)/1000;if(!v){unmeasurable.push(p);continue}const w=[v.x+spec.velocity[0]*t,v.y+spec.velocity[1]*t];first??=w;max=Math.max(max,Math.hypot(w[0]-first[0],w[1]-first[1]))}soleMetrics.push({tag:spec.tag,leg:s,start:spec.start,end:spec.end,maxDrift:max,unmeasurable})}
  summary[d]={soleMetrics,walkMinLegHeight:Math.min(...rows.flatMap(r=>Object.values(r.leg).map(v=>v.height))),walkMinShinThigh:Math.min(...rows.flatMap(r=>Object.values(r.leg).map(v=>v.shinThigh))),bootMinimum:Math.min(...rows.map(r=>r.visible['Far boot']+r.visible['Near boot'])),bothThighsInvisible:visibility[d].filter(r=>!r.visible['Far thigh']&&!r.visible['Near thigh']).length,zeroOneBoot:rows.filter(r=>!r.visible['Far boot']||!r.visible['Near boot']).length}
  assert.deepEqual(inspect(v4.group[d]),oldAssets[d]);assert.ok(oldAssets[d].frames.every((_,i)=>sha(render(v4.group[d],i))===oldHashes[d][i]));console.log('QA',d,JSON.stringify(summary[d]))
 }
 const qa=go('quality.audit_animation',{assetId:group.down,linkedSet:true,tags,palette:{source:{kind:'colors',colors:Object.values(palette)}},anatomy:{parts:[{name:'Boot pair',layerNames:['Far boot','Near boot'],minVisibleLayers:2},{name:'Thigh visibility',layerNames:['Far thigh','Near thigh']},{name:'Water bag',layerNames:['Backpack'],directions:['down'],tags:['water']},{name:'Water equipment',layerNames:['Watering can'],tags:['water']}],stableColorLayers:['Tunic'],fragments:{connectivity:4,maxPixels:2}}}).validation
 const exported=go('character.export_direction_set',{assetId:group.down,tags,columns:8}),godot=go('export.engine',{ids:Object.values(group),engine:'godot'}),project=data(go('project.export_file'))
 put('worker-directional.zip',data(exported));put('worker-godot.zip',data(godot));put('worker-motion.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const d of dirs)for(const f of reports[d].frames)assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:group[d],frame:f.frame}))),f.hash)
 for(const [n,im]of [['neutral-before-after',neutralBoard],['walk-before-after',beforeAfter],['walk',walk],['all-clips',all]]){put(n+'-1x.png',png(im));put(n+'-4x.png',png(resize(im,im.w*4,im.h*4)))}
 for(const d of dirs)for(const scale of [1,4])put(d+'-walk-'+scale+'x.gif',data(go('export.asset',{assetId:group[d],tag:'walk',format:'gif',scale})))
 const proof={version:'V5 final visual pro candidate '+selected,priorV4Hash:sha(source),sourceSha256:sha(source),projectId,group,sourceIds,duplicate,tags,speed:v4.speed,phases,palette,poseRecords,reports,visibility,contactsByView,summary,qa,allClipsChanged:dirs.reduce((n,d)=>n+reports[d].frames.filter((f,i)=>f.hash!==oldHashes[d][i]).length,0),sourceProtected:true,duplicateExact:true,portableReopenExact:true,exportMetadata:exported.metadata,godotMetadata:godot.metadata,artDimensions:32}
 put('proof.json',JSON.stringify(proof,null,2));console.log('COMPLETE',JSON.stringify({group,sourceIds,summary,anatomy:qa.anatomy,palette:qa.palette}))
}finally{e.store.db.close()}
