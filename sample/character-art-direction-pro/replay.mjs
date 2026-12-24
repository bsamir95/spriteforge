import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../core/raster.js'
import {compileRig} from '../character-balanced-body-pro/profile-rig.mjs'
import {art,palette} from './design.mjs'
const here=new URL('./',import.meta.url),old=new URL('../character-profile-motion-pro/arm-study/',here),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),read=(n,b=here)=>fs.readFileSync(new URL(n,b)),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result}
const src=read('turntable.spriteforge',old),prev=JSON.parse(read('turntable-proof.json',old)),projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,layerId)=>data(go('render.preview',{assetId,frame:0,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
const directions=process.argv.includes('--eight')?['down','down-right','right','up-right','up','up-left','left','down-left']:['down','down-right','right']
const profile={canvas:[32,32],tileUnits:[2,2],anchor:[16,29]}
function connected(im){let cells=new Set;for(let i=0;i<1024;i++)if(im.data[i*4+3])cells.add(i);const out=[];while(cells.size){let q=[...cells].slice(0,1),n=0;cells.delete(q[0]);while(q.length){const i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(const [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&cells.delete(b*32+a))q.push(b*32+a)}out.push(n)}return out.sort((a,b)=>b-a)}
try{
 const baseline={},records={},views={},board=bitmap(directions.length*38,70)
 for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 for(const [i,d]of directions.entries()){
  const original=prev.records[d].assetId
  baseline[d]={id:original,sha:sha(render(original))}
  assert.equal(baseline[d].sha,prev.records[d].hash)
  blit(board,decode(render(original)),i*38+3,1)
  const a=go('asset.create',{name:'Herbalist native '+d,width:32,height:32,category:'Characters'}).asset,assetId=a.id
  const spec=art(d)
  for(const [i,name]of spec.order.entries()){
   const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
   if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
   batch([...spec.layers[name]].map(([i,color])=>({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[i%32,Math.floor(i/32)]],color}})))
  }
  const before=sha(render(assetId)),recipe=compileRig(e.store.load(projectId).p.assets[assetId],profile,{joints:spec.joints})
  batch(recipe.steps);assert.equal(sha(render(assetId)),before)
  const b=inspect(assetId),bytes=render(assetId),im=decode(bytes),pose=go('skeleton.inspect_pose',{assetId,index:0})
  assert.equal(b.layers.length,16);assert.equal(b.skeleton.bindings.length,16);assert.equal(pose.joints.length,16)
  const box=bounds(im);assert.ok(box.y===3&&box.y+box.h===30,JSON.stringify(box));assert.ok(box.x>0&&box.x+box.w<32)
  const parts=connected(im);console.log(d,box,parts)
  put(d+'.png',bytes);blit(board,im,i*38+3,37)
  records[d]={assetId,hash:sha(bytes),bounds:box,connectedComponents:parts,bones:b.skeleton.bones,joints:pose.joints,layers:b.layers.map(l=>l.name),anchor:b.anchor,pivot:b.pivot}
  views[d]={kind:'asset',assetId}
 }
 let group
 if(directions.length===8){
  group=go('character.create_direction_set',{name:'Herbalist native eight views',views,directionCount:8}).directionSet.members
  for(const d of directions){assert.equal(sha(render(group[d])),records[d].hash);records[d].assetId=group[d]}
 }
 const project=data(go('project.export_file'));put('herbalist.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const r of Object.values(records))assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:0}))),r.hash)
 for(const [d,b]of Object.entries(baseline))assert.equal(sha(render(b.id)),b.sha)
 put('comparison-1x.png',png(board));put('comparison-4x.png',png(resize(board,board.w*4,board.h*4)))
 const turn=bitmap(directions.length*32,32);for(let i=0;i<turn.data.length;i+=4)turn.data.set([218,214,196,255],i)
 for(const [i,d]of directions.entries())blit(turn,decode(render(records[d].assetId)),i*32,0)
 put('turntable-1x.png',png(turn));put('turntable-4x.png',png(resize(turn,turn.w*4,128)))
 put('proof.json',JSON.stringify({sourceHash:sha(src),sourceProtected:true,projectHash:sha(project),baseline,records,group,linked:group,order:directions,palette,portableReopenExact:true,scope:'Original native hand-authored neutral art; 16 named body layers and 16 solved joints, no motion claim.'},null,2))
 console.log('PORTABLE EXACT',directions.length)
}finally{e.store.db.close()}
