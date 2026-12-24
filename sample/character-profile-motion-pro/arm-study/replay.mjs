import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {arms,volume} from './recipe.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const rig=JSON.parse(read('../../character-balanced-body-pro/qa/native-rig-proof.json')).profiles.find(p=>p.id==='adult-2x2'),src=read('../../character-balanced-body-pro/'+rig.projectFile),e=new Engine(':memory:'),dirs=['down','up','right','left']
const call=(tool,args)=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,layerId)=>data(go('render.preview',{assetId,frame:0,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
const board=bitmap(128,128),oldboard=bitmap(128,64)
for(const b of [board,oldboard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
const proof={sourceHash:sha(src),candidates:{},scope:'adult-2x2 neutral arm layers and C selective color detail only, skeletal joints unchanged; no animation validation'}
function alpha(im,x,y){return im.data[(y*32+x)*4+3]!==0}
function components(im){let todo=new Set;for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(alpha(im,x,y))todo.add(y*32+x);const out=[];while(todo.size){const first=[...todo][0],q=[first];todo.delete(first);let n=0;while(q.length){const i=q.pop();n++;const x=i%32,y=Math.floor(i/32);for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&todo.delete(b*32+a))q.push(b*32+a)}out.push(n)}return out.sort((a,b)=>b-a)}
function gaps(im){const row=[];for(let y=17;y<=21;y++){const chunks=[];for(let x=2;x<30;x++)if(!alpha(im,x,y)&&alpha(im,x-1,y)){let end=x;while(end<30&&!alpha(im,end,y))end++;if(end<30)chunks.push([x,end-1]);x=end-1}row.push([y,chunks])}return row}
try{
 assert.equal(sha(src),rig.sha256);const base=rig.group.dressed.set,originals={}
 for(const [di,d]of dirs.entries()){const a=inspect(base[d]),bytes=render(a.id);originals[d]={hash:sha(bytes),layers:Object.fromEntries(a.layers.map(l=>[l.name,sha(render(a.id,l.id))])),skeleton:a.skeleton,bounds:bounds(decode(bytes)),gaps:gaps(decode(bytes)),parts:components(decode(bytes))};blit(board,decode(bytes),di*32,0);put('source-'+d+'.png',bytes)}
 for(const [vi,v]of ['A','B','C'].entries()){
  const clone=go('character.duplicate_direction_set',{assetId:base.down,name:'Arm study '+v}).directionSet.members,rec={}
  for(const [di,d]of dirs.entries()){
   const a=inspect(clone[d]),before=originals[d],m=arms(d,v),patch=[],detail={}
   if(v==='C'){
    const source={}
    for(const l of a.layers){const im=decode(render(a.id,l.id));source[l.name]=new Map;for(let i=0;i<1024;i++)if(im.data[i*4+3])source[l.name].set(i,'#'+Buffer.from(im.data.slice(i*4,i*4+3)).toString('hex'))}
    Object.assign(detail,volume(d,m,source))
    for(const l of a.layers){if(!detail[l.name])continue;for(const [i,col]of detail[l.name])patch.push({tool:'draw.stroke',args:{assetId:a.id,layerId:l.id,kind:'pencil',points:[[i%32,Math.floor(i/32)]],color:col}})}
   }
   for(const l of a.layers){if(!m[l.name])continue;const old=decode(render(a.id,l.id));for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=y*32+x,col=m[l.name].get(i);if(col){patch.push({tool:'draw.stroke',args:{assetId:a.id,layerId:l.id,kind:'pencil',points:[[x,y]],color:col}})}else if(alpha(old,x,y)){patch.push({tool:'draw.stroke',args:{assetId:a.id,layerId:l.id,kind:'eraser',points:[[x,y]],color:'#000000'}})}}}
   batch(patch)
   const updated=inspect(a.id);assert.deepEqual(updated.skeleton,before.skeleton);for(const l of updated.layers){const bytes=render(a.id,l.id);if(!m[l.name]){if(!detail[l.name])assert.equal(sha(bytes),before.layers[l.name]);else{const src=decode(render(base[d],inspect(base[d]).layers.find(x=>x.name===l.name).id)),aft=decode(bytes);for(let i=0;i<1024;i++)assert.equal(aft.data[i*4+3],src.data[i*4+3]);}}else{const im=decode(bytes),want=m[l.name];for(let i=0;i<1024;i++){const c=want.get(i);if(!c)assert.equal(im.data[i*4+3],0);else assert.equal('#'+Buffer.from(im.data.slice(i*4,i*4+3)).toString('hex'),c)}}}
   assert.equal(sha(render(base[d])),before.hash)
   const bytes=render(a.id),im=decode(bytes),b=bounds(im);assert.equal(b.y,before.bounds.y);assert.equal(b.y+b.h,before.bounds.y+before.bounds.h);assert.ok(b.x>=1&&b.x+b.w<32)
   const parts=components(im);assert.equal(parts.length,1,JSON.stringify({v,d,parts}))
   const gap=gaps(im);blit(board,im,di*32,(vi+1)*32);put(v+'-'+d+'.png',bytes)
   rec[d]={id:a.id,sha256:sha(bytes),bounds:b,connectedComponents:parts,gaps:gap,unchangedBodyLayers:10-Object.keys(detail).length,detailRoles:Object.keys(detail),editedArmLayers:6,rigUnchanged:true}
  }
  proof.candidates[v]={group:clone,views:rec}
 }
 proof.originals=originals
 const project=data(go('project.export_file'));put('arm-study.spriteforge',project);proof.projectSha256=sha(project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const v of Object.values(proof.candidates))for(const rec of Object.values(v.views))assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:rec.id,frame:0}))),rec.sha256)
 proof.portableReopenExact=true;assert.equal(sha(read('../../character-balanced-body-pro/'+rig.projectFile)),proof.sourceHash)
 put('comparison-1x.png',png(board));put('comparison-4x.png',png(resize(board,512,512)));put('proof.json',JSON.stringify(proof,null,2));console.log('12 candidate views; non-target body-layer matches, rig exact, source exact, portable exact, one connected component each')
 for(const [row,path] of ['../../character-motion-foundation-pro/','../../character-final-visual-pro/'].entries()){
  const q=JSON.parse(read(path+'proof.json')),p=call('project.import_file',{data:read(path+'worker-motion.spriteforge').toString('base64')}).id
  for(const [di,d]of dirs.entries()){const id=q.sourceIds[d],im=decode(data(call('render.preview',{projectId:p,assetId:id,frame:0})));blit(oldboard,im,di*32,row*32)}
 }
 put('historical-1x.png',png(oldboard));put('historical-4x.png',png(resize(oldboard,512,256)))
}finally{e.store.db.close()}
