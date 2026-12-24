// Native idle breathing pilot: actual rig keys, no painted animation cels.
// Existing authored 8-view body/face and Walk remain intact.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,bounds} from '../../../core/raster.js'
const relaxed=!process.argv.includes('--fixed-hands')
const here=new URL('./',import.meta.url),out=relaxed?here:new URL('fixed-hands/',here);fs.mkdirSync(out,{recursive:true})
const src=new URL('../../character-stylized-walk-pro/art/',here),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,out),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),group=go('character.duplicate_direction_set',{assetId:sourceIds.down,name:'Native stylized 8-view breathing idle'}).directionSet.members
// 5 playback samples, 3 actual unique silhouettes, 1.6s cycle. Frame0
// remains the original 200ms static Idle and is included in the new loop.
// Opposite pixel phase uses the same posture, duration not body identity.
const phase=[
 {name:'rest',duration:200,keys:{}},
 {name:'rest-hold',duration:380,keys:{}},
 {name:'inhale-start',duration:250,keys:{'near-upper-arm':[0,-1],'far-upper-arm':[0,-1],'near-hand':[0,1],'far-hand':[0,1]}},
 {name:'expanded-chest',duration:460,keys:{torso:[0,-1],head:[0,1],'near-hand':[0,1],'far-hand':[0,1]}},
 {name:'exhale',duration:280,keys:{'near-upper-arm':[0,-1],'far-upper-arm':[0,-1],'near-hand':[0,1],'far-hand':[0,1]}}
]
if(relaxed)for(const p of phase){delete p.keys['near-hand'];delete p.keys['far-hand']}
function cells(im){const s=new Set;for(let i=0;i<W*W;i++)if(im.data[4*i+3])s.add(i);return s}
function components(im){const s=cells(im),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let[a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out}
try{
 const records={},board=bitmap(phase.length*W,proof.dirs.length*W);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 for(const [di,d]of proof.dirs.entries()){
  const assetId=group[d],a=get(assetId),o=originals[d],old=a.frames.length,ids=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]]))
  const order=[0],pbase=e.store.render(a,0)
  for(let i=1;i<phase.length;i++){
    const p=phase[i],index=old+i-1;go('timeline.frame',{assetId,index:index-1,action:'insert'});go('timeline.frame',{assetId,index,action:'update',tag:'idle',duration:p.duration});order.push(index)
    for(const [boneId,[x,y]]of Object.entries(p.keys))go('skeleton.pose',{assetId,index,boneId,x,y,degrees:0})
  }
  go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true,order})
  const final=get(assetId)
  // Preserve original static frame and each of the Walk frames, including
  // authored transforms, cels, metadata and actual render. No edits to source.
  for(let j=0;j<old;j++){assert.deepEqual(final.frames[j],a.frames[j]);assert.deepEqual(e.store.render(final,j).data,e.store.render(o,j).data);for(const l of o.layers)assert.deepEqual(e.store.render(final,j,ids[l.name]).data,e.store.render(o,j,l.id).data)}
  assert.deepEqual(final.clips.find(c=>c.tag==='walk'),o.clips.find(c=>c.tag==='walk'))
  const rows=[]
  for(let [i,index]of order.entries()){
   const im=e.store.render(final,index),pose=go('skeleton.inspect_pose',{assetId,index}),joint=Object.fromEntries(pose.joints.map(j=>[j.boneId,[j.x,j.y]])),comp=components(im),box=bounds(im),newEdge=[...cells(im)].filter(k=>(k%W===0||k%W===W-1||Math.floor(k/W)===0||Math.floor(k/W)===W-1)&&!pbase.data[4*k+3])
   for(const k of ['root','hips','head','near-thigh','near-shin','near-foot','far-thigh','far-shin','far-foot',...(relaxed?[]:['near-hand','far-hand'])])assert.deepEqual(joint[k],points[k],d+' '+i+' '+k)
   for(const l of ['Head','Hair','Neck','Near thigh','Near shin','Near boot','Far thigh','Far shin','Far boot',...(relaxed?[]:['Near hand','Far hand'])])assert.deepEqual(e.store.render(final,index,ids[l]).data,e.store.render(a,0,ids[l]).data,d+' '+i+' stationary '+l)
   assert.ok(Object.values(final.frames[index].overrides).every(o=>!o.pixels),'Unexpected idle cel')
   const changed=[...cells(im)].filter(k=>!im.data.subarray(4*k,4*k+4).equals(pbase.data.subarray(4*k,4*k+4))).length+[...cells(pbase)].filter(k=>!im.data[4*k+3]).length
   rows.push({position:i,index,phase:phase[i].name,duration:final.frames[index].duration,hash:hashImage(im),bounds:box,components:comp,newEdgePixels:newEdge,changedPixels:changed,joints:joint,layerHashes:Object.fromEntries(final.layers.map(l=>[l.name,hashImage(e.store.render(final,index,l.id))]))})
   put(d+'-idle-'+i+'.png',png(im));blit(board,im,i*W,di*W)
  }
  const unique=new Set(rows.map(r=>r.hash)).size
  console.log(d,'unique',unique,'change',rows.map(r=>r.changedPixels),'components',rows.map(r=>r.components.join('+')),'edge',rows.map(r=>r.newEdgePixels.length))
  records[d]={assetId,sourceId:sourceIds[d],order,rows,clip:final.clips.find(c=>c.tag==='idle'),anchor:final.anchor,unique,sourceIdleHash:hashImage(pbase)}
 }
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 const project=data(go('project.export_file'));put('native-idle.spriteforge',project)
 const rid=call('project.import_file',{data:project.toString('base64')}).id,p=e.store.load(rid).p
 for(const r of Object.values(records))for(const f of r.rows)assert.equal(hashImage(e.store.render(p.assets[r.assetId],f.index)),f.hash)
 put('native-idle-directional.zip',data(go('character.export_direction_set',{assetId:group.down,tags:['idle','walk'],columns:8})))
 put('native-idle-godot.zip',data(go('export.engine',{ids:Object.values(group),engine:'godot'})))
 put('native-idle-1x.png',png(board));put('native-idle-4x.png',png(resize(board,board.w*4,board.h*4)))
 put('native-idle-proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(project),sourceProtected:true,portableReopenExact:true,group,records,phase,dirs:proof.dirs,scope:'All eight actual native views, 5-frame 1570ms idle loop. Existing source 72 frames and duplicate original 9 each preserved, pure pose keys no new cels, head/hair/neck/feet/root stable; relaxed hands option follows shoulder movement.'},null,2))
 console.log('COMPLETE',sha(project))
}finally{e.store.db.close()}
