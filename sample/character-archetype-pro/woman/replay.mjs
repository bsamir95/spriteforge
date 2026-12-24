import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,decode,resize,bounds} from '../../../core/raster.js'
import {compileRig} from '../../character-balanced-body-pro/profile-rig.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {art,p,hairPalettes} from './model.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),oldPath='../../character-stylized-walk-pro/art/styled-walk.spriteforge',oldHash=sha(read(oldPath)),motion=JSON.parse(read('../../character-stylized-walk-pro/framing/walk-proof.json')),neutral={...structuredClone(canonical),anchor:[16,28]},dirs=Object.keys(motion.directionYaw)
const e=new Engine(':memory:'),call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result},pid=call('project.create',{name:'Native woman archetype — 8-direction editable hair + hat + bag'}).id,go=(t,a={})=>call(t,{projectId:pid,...a}),inspect=assetId=>go('asset.inspect',{assetId}).asset,render=(assetId,frame=0,layerId)=>Buffer.from(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}).data,'base64'),batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const expected=m=>{const b=bitmap(32,32);for(const [i,c]of m)b.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return b}
function draw(assetId,layerId,index,points,clear=false){const steps=clear?[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}]:[];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=points.get(y*32+x);if(!c){x++;continue}let end=x+1;while(end<32&&points.get(y*32+end)===c)end++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[end-1,y]],color:c}});x=end}return steps}
function reorder(assetId,index,names,layers){return names.slice(1).map((name,i)=>({tool:'timeline.layer_order',args:{assetId,index,layerId:layers[name],referenceId:layers[names[i]],position:'front'}}))}
function modelBitmap(s){return expected(new Map([...s.composite].map(([i,v])=>[i,v.c])))}
const sheet=bitmap(9*32,8*32),variantSheet=bitmap(8*32,3*32),records={},views={}
const choices=[{hairStyle:'braid',hairColor:'chestnut',bag:true,hat:false},{hairStyle:'bob',hairColor:'copper',bag:false,hat:false},{hairStyle:'braid',hairColor:'ash',bag:true,hat:true}]
try{
 for(const [row,d]of dirs.entries()){
  const rest=art(d,neutral),hatRest=art(d,neutral,{hat:true});assert.equal(rest.connected.length,1);assert.equal(rest.outside.length,0);assert.equal(hatRest.outside.length,0)
  const a=go('asset.create',{name:'Market artisan woman '+d,width:32,height:32,category:'Characters'}).asset,assetId=a.id,layers={}
  for(const [i,name]of rest.order.filter(n=>!['Bag','Hat'].includes(n)).entries()){
   const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
   if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
   layers[name]=layerId;batch(draw(assetId,layerId,0,rest.layers[name]))
  }
  const rig=compileRig(e.store.load(pid).p.assets[assetId],neutral,{joints:rest.joints},{tileSize:16,kind:'dressed'});batch(rig.steps)
  const alternatives=[['Hair Copper Bob',{hairStyle:'bob',hairColor:'copper'}],['Hair Ash Braid',{hairStyle:'braid',hairColor:'ash'}]]
  const optionOrder=s=>{const order=[...s.order];order.splice(order.indexOf('Hair')+1,0,...alternatives.map(([n])=>n));return order}
  for(const [name,boneId,points]of [['Bag','torso',rest.layers.Bag],['Hat','head',hatRest.layers.Hat],...alternatives.map(([name,opts])=>[name,'head',art(d,neutral,opts).layers.Hair])]){
   const layerId=go('layer.create',{assetId,name}).layerId;layers[name]=layerId;batch(draw(assetId,layerId,0,points));go('skeleton.bind_layer',{assetId,layerId,boneId,pivot:rig.points[boneId]})
  }
  for(const name of ['Hat',...alternatives.map(([n])=>n)])go('layer.update',{assetId,layerId:layers[name],patch:{visible:false}})
  batch(reorder(assetId,0,optionOrder(rest),layers))
  const neutralBytes=render(assetId),neutralHash=sha(neutralBytes);assert.deepEqual(decode(neutralBytes).data,modelBitmap(rest).data,d+' neutral')
  put(d+'-idle.png',neutralBytes);blit(sheet,decode(neutralBytes),0,row*32)
  for(let variant=0;variant<choices.length;variant++){const v=art(d,neutral,choices[variant]);assert.equal(v.connected.length,1);assert.equal(v.outside.length,0);blit(variantSheet,modelBitmap(v),row*32,variant*32)}
  go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:200})
  const start=inspect(assetId);assert.equal(start.skeleton.bindings.length,20)
  for(const f of motion.frames){const i=f.index+1;go('timeline.frame',{assetId,index:i-1,action:'duplicate'});go('timeline.frame',{assetId,index:i,action:'update',tag:'walk',duration:motion.frameMs})}
  const modulePadding={}
  function checkPadding(name,index){
   const im=decode(render(assetId,index,layers[name])),box=bounds(im)
   assert.ok(box,'empty actual isolated module '+d+' '+name+' '+index)
   const padding=Math.min(box.x,box.y,32-box.x-box.w,32-box.y-box.h)
   assert.ok(padding>=1,'actual edge-touching isolated module '+d+' '+name+' '+index)
   ;(modulePadding[name]??=[]).push({frame:index,bounds:box,padding})
  }
  checkPadding('Hair',0);checkPadding('Bag',0)
  const frames=[{frame:0,tag:'idle',hash:neutralHash,bounds:bounds(decode(neutralBytes))}]
  for(const f of motion.frames){
   const i=f.index+1,s=art(d,f.rig),hat=art(d,f.rig,{hat:true}),target=Object.fromEntries(Object.entries(s.physicalAliases).map(([a,b])=>[a,f.views[d].nativeJoints[b]]));assert.equal(s.connected.length,1,d+' disconnected');assert.equal(s.outside.length,0,d+' cropped');assert.equal(hat.outside.length,0,d+' hat cropped')
   batch(start.skeleton.bones.map(b=>{const cur=target[b.id],parent=b.parentId?target[b.parentId]:[0,0],delta=cur.map((v,j)=>v-parent[j]-b.offset[j]);return {tool:'skeleton.pose',args:{assetId,index:i,boneId:b.id,x:delta[0],y:delta[1],degrees:0}}}))
   const steps=[]
   for(const l of start.layers){
    if(l.name==='Hat'||alternatives.some(([name])=>name===l.name))continue // hidden but its existing native art moves rigidly with head
    const desired=expected(s.layers[l.name]),actual=decode(render(assetId,i,l.id))
    if(!actual.data.equals(desired.data)){assert.ok(!['Head','Hair'].includes(l.name),d+' rigid head unexpected cel');steps.push(...draw(assetId,l.id,i,s.layers[l.name],true))}
   }
   steps.push(...reorder(assetId,i,optionOrder(s),layers));batch(steps)
   const bytes=render(assetId,i),im=decode(bytes),hash=sha(bytes);assert.deepEqual(im.data,modelBitmap(s).data,d+' actual walk '+f.index)
   checkPadding('Hair',i);checkPadding('Bag',i)
   const pose=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:i}).joints.map(j=>[j.boneId,[j.x,j.y]]));assert.deepEqual(pose,target)
   const sole=Object.fromEntries(['left','right'].map(side=>{const c=f.views[d].contacts[side],a=Object.keys(s.physicalAliases).find(k=>s.physicalAliases[k]===side+'-foot'),role=a.startsWith('near')?'Near boot':'Far boot',owner=s.owner.get(c.native[1]*32+c.native[0])??null;return [side,{planted:c.planted,visible:owner===role,owner,expectedRole:role,native:c.native,nativeWorld:owner===role?c.nativeWorld:null}]}))
   frames.push({frame:i,tag:'walk',position:f.index,phase:f.phase,hash,bounds:bounds(im),pose,sole,headMarkers:s.headMarkers,visibleBagPixels:[...s.owner.values()].filter(v=>v==='Bag').length,connected:s.connected,clipped:s.outside});put(d+'-walk-'+f.index+'.png',bytes);blit(sheet,im,i*32,row*32)
  }
  go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true,order:[0]});go('timeline.clip',{assetId,tag:'walk',direction:d,loop:true,order:[1,2,3,4,5,6,7,8]})
  // Explicit module visibility check: overlay hat in every actual frame and
  // compare native pixels; then restore hidden default. Bag is separately editable.
  go('layer.update',{assetId,layerId:layers.Hat,patch:{visible:true}})
  const hatProof=[]
  for(const f of [null,...motion.frames]){const idx=f?f.index+1:0,p=f?f.rig:neutral,bytes=render(assetId,idx)
   assert.deepEqual(decode(bytes).data,modelBitmap(art(d,p,{hat:true})).data,d+' hat actual '+idx);checkPadding('Hat',idx);hatProof.push({frame:idx,hash:sha(bytes)})}
  go('layer.update',{assetId,layerId:layers.Hat,patch:{visible:false}})
  go('layer.update',{assetId,layerId:layers.Bag,patch:{visible:false}})
  for(const f of [null,...motion.frames]){const idx=f?f.index+1:0,physical=f?f.rig:neutral;assert.deepEqual(decode(render(assetId,idx)).data,modelBitmap(art(d,physical,{bag:false})).data,d+' bag visibility '+idx)}
  go('layer.update',{assetId,layerId:layers.Bag,patch:{visible:true}})
  const hairProof={}
  for(const [name,opts]of alternatives){
   go('layer.update',{assetId,layerId:layers.Hair,patch:{visible:false}});go('layer.update',{assetId,layerId:layers[name],patch:{visible:true}})
   hairProof[name]=[]
   for(const f of [null,...motion.frames]){const idx=f?f.index+1:0,physical=f?f.rig:neutral,bytes=render(assetId,idx);assert.deepEqual(decode(bytes).data,modelBitmap(art(d,physical,opts)).data,d+' hair module '+name+' '+idx);checkPadding(name,idx);hairProof[name].push({frame:idx,hash:sha(bytes)})}
   go('layer.update',{assetId,layerId:layers[name],patch:{visible:false}});go('layer.update',{assetId,layerId:layers.Hair,patch:{visible:true}})
  }
  for(const f of frames)assert.equal(sha(render(assetId,f.frame)),f.hash)
  records[d]={assetId,neutralHash,frames,hatProof,hairProof,modulePadding,bagToggleVerified:true,layers:inspect(assetId).layers.map(l=>({name:l.name,id:l.id,visible:l.visible})),bindings:inspect(assetId).skeleton.bindings,projectedVelocity:motion.frames[0].views[d].projectedVelocity};views[d]={kind:'asset',assetId}
  console.log('verified',d,'8 Walk + Idle; hat/bag toggles exact')
 }
 const group=go('character.create_direction_set',{name:'Market artisan woman native 8-dir',views,directionCount:8}).directionSet.members
 for(const [d,r]of Object.entries(records)){r.assetId=group[d];for(const f of r.frames)assert.equal(sha(render(group[d],f.frame)),f.hash)}
 const directional=go('character.export_direction_set',{assetId:group.down,tags:['idle','walk'],columns:8});put('woman-directional.zip',Buffer.from(directional.data,'base64'))
 const exported=Buffer.from(go('project.export_file').data,'base64');put('woman.spriteforge',exported)
 const reopened=call('project.import_file',{data:exported.toString('base64')}).id
 for(const [d,r]of Object.entries(records))for(const f of r.frames){const bytes=Buffer.from(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:f.frame}).data,'base64');assert.equal(sha(bytes),f.hash)}
 assert.equal(sha(read(oldPath)),oldHash)
 put('woman-walk-1x.png',png(sheet));put('woman-walk-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)));put('woman-options-1x.png',png(variantSheet));put('woman-options-4x.png',png(resize(variantSheet,variantSheet.w*4,variantSheet.h*4)))
 const proof={scope:'independent native woman hair and tunic clusters on verified physical 32px skeleton; 8-way Idle + Walk. Default chestnut braid and satchel; separate rig-bound hidden hat and alternative hair modules, visible bag. Alternate chestnut braid, copper bob and ash braid verified by native visibility toggles for each frame.',oldSourceHash:oldHash,sourceProtected:true,projectHash:sha(exported),portableReopenExact:true,group,choices,records,exportMetadata:directional.metadata}
 put('proof.json',JSON.stringify(proof,null,2)+'\n')
}finally{e.store.db.close()}
