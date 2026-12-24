import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {compileRig} from '../../character-balanced-body-pro/profile-rig.mjs'
import {diagonal} from './diagonal.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const proof=JSON.parse(read('proof.json')),src=read('arm-study.spriteforge'),e=new Engine(':memory:'),dirs=['down','down-right','right','up-right','up','up-left','left','down-left']
const call=(tool,args)=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,layerId)=>data(go('render.preview',{assetId,frame:0,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
function connected(im){const cells=new Set;for(let i=0;i<1024;i++)if(im.data[i*4+3])cells.add(i);const todo=[cells.values().next().value];cells.delete(todo[0]);while(todo.length){const i=todo.pop(),x=i%32,y=Math.floor(i/32);for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&cells.delete(b*32+a))todo.push(b*32+a)}return cells.size===0}
const board=bitmap(256,32);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
const profile={canvas:[32,32],tileUnits:[2,2],anchor:[16,29]},views={},records={}
try{
 assert.equal(sha(src),proof.projectSha256)
 for(const d of dirs){
  if(!d.includes('-')){views[d]={kind:'asset',assetId:proof.candidates.C.group[d]};continue}
  const art=diagonal(d),a=go('asset.create',{width:32,height:32,name:'Native turntable '+d,category:'Characters'}).asset
  const assetId=a.id
  for(const [i,n]of art.order.entries()){
   const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name:n}).layerId
   if(i===0)go('layer.update',{assetId,layerId,patch:{name:n}})
   batch([...art.layers[n]].map(([i,color])=>({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[i%32,Math.floor(i/32)]],color}})))
  }
  const before=sha(render(assetId)),recipe=compileRig(e.store.load(projectId).p.assets[assetId],profile,{joints:art.joints})
  batch(recipe.steps);assert.equal(sha(render(assetId)),before);assert.equal(inspect(assetId).skeleton.bones.length,16)
  views[d]={kind:'asset',assetId}
 }
 const group=go('character.create_direction_set',{name:'Arm study C – native eight neutral views',views,directionCount:8}).directionSet.members
 for(const [i,d] of dirs.entries()){
  const assetId=group[d],a=inspect(assetId),bytes=render(assetId),im=decode(bytes),pose=go('skeleton.inspect_pose',{assetId,index:0});assert.equal(pose.joints.length,16);assert.equal(a.layers.length,16);assert.equal(a.skeleton.bindings.length,16)
  assert.ok(connected(im),'disconnected visible pixels '+d);assert.equal(bounds(im).y,3);assert.equal(bounds(im).y+bounds(im).h,30)
  if(!d.includes('-'))assert.equal(sha(bytes),proof.candidates.C.views[d].sha256)
  put('turn-'+d+'.png',bytes);blit(board,im,i*32,0);records[d]={assetId,hash:sha(bytes),bounds:bounds(im),bones:a.skeleton.bones,joints:pose.joints,layers:a.layers.map(l=>l.name)}
 }
 const project=data(go('project.export_file'));put('turntable.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const r of Object.values(records))assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:0}))),r.hash)
 put('turntable-1x.png',png(board));put('turntable-4x.png',png(resize(board,1024,128)))
 put('turntable-proof.json',JSON.stringify({sourceProtected:sha(read('arm-study.spriteforge'))===proof.projectSha256,source:proof.projectSha256,linked:group,records,order:dirs,portableReopenExact:true,scope:'Eight neutral original native views, four explicitly authored diagonal rigs; left diagonals mirrored. No locomotion or diagonal movement proof.',projectHash:sha(project)},null,2))
 console.log('8 neutral views,16 joints/16 editable bound layers each, exact reopen, original C cardinals exact')
}finally{e.store.db.close()}
