import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../core/raster.js'
import {profiles,dirs,design,palettes} from './native-design.mjs'
const here=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result},projectId=call('project.create',{name:'Native balanced body profiles'}).id
const go=(tool,args={})=>call(tool,{projectId,...args}),render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})),batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const out={version:'V6 balanced neutral prototype',perspective:'three-quarter top-down',nativeTileSize:16,profiles:[],palettes,projectId,artStatus:'unapproved neutral; no animation claim'}
const boards={mannequin:bitmap(128,128),dressed:bitmap(128,128),comparison:bitmap(256,128)}
for(const board of Object.values(boards))for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
function create(p,d,mode){
 const art=design(p,d,mode),[w,h]=p.canvas,a=go('asset.create',{name:p.id+' '+mode+' '+d,width:w,height:h,category:'Characters'}).asset,assetId=a.id,layerIds={}
 go('asset.update',{assetId,patch:{description:'Native balanced anatomy prototype; editable component layers, no scaled pixels.',anchor:[p.anchor[0]/w,p.anchor[1]/h],pivot:[.5,.5],tileSize:16,pixelScale:1,worldScale:1,perspective:'three-quarter top-down',tags:[mode,p.id,d,'balanced-neutral']}})
 for(const [i,name]of art.order.entries()){
  const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
  if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
  layerIds[name]=layerId;const m=art.layers[name],steps=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;){const col=m.get(y*w+x);if(!col){x++;continue}
    let end=x+1;while(end<w&&m.get(y*w+end)===col)end++
    steps.push({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[x,y],[end-1,y]],color:col}});x=end
  }
  batch(steps)
 }
 const bytes=render(assetId),im=decode(bytes),b=bounds(im),visible=Object.fromEntries(art.order.map(n=>[n,[...art.owners.values()].filter(x=>x===n).length]))
 assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=w&&b.y+b.h<=h)
 assert.ok(im.data.filter((_,i)=>i%4===3).every(x=>x===0||x===255))
 const composite=bitmap(w,h);for(const name of art.order)blit(composite,decode(render(assetId,0,layerIds[name])),0,0)
 assert.deepEqual(composite.data,im.data)
 return {assetId,layerIds,joints:art.joints,bounds:b,im,bytes,visible,sha256:sha(bytes)}
}
try{
 for(const [pi,p] of profiles.entries()){
  const rec={...p,profile:{head:p.head,torso:p.torso,leg:p.leg,arm:p.arm,shape:p.shape},views:{},groups:{}}
  for(const [di,d]of dirs.entries()){
   const pair={}
   for(const mode of ['mannequin','dressed']){
    const q=create(p,d,mode),{assetId,layerIds,joints,bounds,im,bytes,visible,sha256}=q
    const x=di*32+Math.floor((32-p.canvas[0])/2),y=pi*32+32-p.canvas[1]
    blit(boards[mode],im,x,y);blit(boards.comparison,im,x+(mode==='dressed'?128:0),y)
    put(p.id+'-'+mode+'-'+d+'.png',bytes)
    pair[mode]={assetId,layerIds,joints,bounds,visible,sha256}
    console.log('native',p.id,mode,d,JSON.stringify(bounds))
   }
   rec.views[d]={joints:pair.dressed.joints,assets:{mannequin:pair.mannequin.assetId,dressed:pair.dressed.assetId},layers:{mannequin:pair.mannequin.layerIds,dressed:pair.dressed.layerIds},bounds:pair.dressed.bounds,mannequin:pair.mannequin,dressed:pair.dressed}
  }
  for(const mode of ['mannequin','dressed'])rec.groups[mode]=go('character.create_direction_set',{name:p.id+' '+mode,views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:rec.views[d].assets[mode]}]))}).directionSet.members
  out.profiles.push(rec)
 }
 for(const [mode,im]of Object.entries(boards)){put(mode+'-1x.png',png(im));put(mode+'-4x.png',png(resize(im,im.w*4,im.h*4)))}
 const project=data(go('project.export_file'));put('balanced-body-pro.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const p of out.profiles)for(const d of dirs)for(const mode of ['mannequin','dressed']){const rec=p.views[d][mode];assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:rec.assetId,frame:0}))),rec.sha256)}
 out.portableReopenExact=true;out.projectSha256=sha(project);out.renderCount=32
 put('proof.json',JSON.stringify(out,null,2));console.log('complete',out.renderCount,out.projectSha256)
}finally{e.store.db.close()}
