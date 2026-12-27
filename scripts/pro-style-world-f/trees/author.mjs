// Production through existing native SDK/core tools. No procedural generator.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {C,elm,pine,deform,durations,fallingLeaves} from './recipe.mjs'
const out=resolve(process.argv[2]??'sample/pro-style-world-f/trees');mkdirSync(out,{recursive:true})
const profile=JSON.parse(readFileSync('sample/pro-style-world-f/style-profile.json')).style
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(name,b)=>writeFileSync(join(out,name),b),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const palette=new Set(profile.palette.map(c=>c.toLowerCase()))
const candidates=[],baseIds=[],assetReports=[],nativeFrames={},tools={}
const count=(t)=>tools[t]=(tools[t]??0)+1
const project=call('project.create',{name:'Misli Meşə · original lifecycle trees'}).id
const go=(tool,args={})=>{count(tool);return call(tool,{projectId:project,...args})}
const get=id=>e.store.load(project).p.assets[id]
const inspect=id=>go('asset.inspect',{assetId:id}).asset
const brushStep=(assetId,layerId,s,frame)=>({tool:'draw.stroke',args:{assetId,layerId,...s,...(frame===undefined?{}:{frame})}})
const draw=(a,items,frame)=>{const steps=[];for(const [name,shapes] of Object.entries(items)){const layer=a.layers.find(l=>l.name===name);assert.ok(layer,name);for(const s of shapes)steps.push(brushStep(a.id,layer.id,s,frame))}
 for(let i=0;i<steps.length;i+=48)go('workflow.batch',{steps:steps.slice(i,i+48)})}
const poly=(color,points)=>({kind:'polygon',filled:true,color,points})
const elmNames=elm.layers
const pineNames=pine.layers
const cast=(state)=>state==='summer'?elm.shadow:state==='autumn'?[poly(C.grass1,[[29,83],[38,81],[49,82],[61,84],[66,86],[56,88],[43,87],[32,86]]),poly(C.grass0,[[30,84],[38,82],[48,83],[57,85],[51,87],[37,86]])]:state==='winter'?[poly(C.grass1,[[31,83],[40,81],[48,83],[57,85],[58,86],[48,88],[37,87],[29,86]]),poly(C.grass0,[[33,84],[41,82],[47,83],[50,85],[43,87],[34,85]])]:[poly(C.grass1,[[32,83],[40,82],[48,83],[53,85],[51,87],[42,87],[32,86]]),poly(C.grass0,[[34,84],[41,83],[47,85],[45,86],[36,86]])]
const roleRules={
 grass:[...profile.materials.grass],bark:[...profile.materials.bark,C.wood],leaves:[...profile.materials.leaves],
 autumn:[C.autumn0,C.autumn1,C.autumn2,C.autumn3,C.rust],snow:[...profile.materials.snow],wood:[...profile.materials.wood,C.bark0,C.wood2]
}
const visiblePixels=im=>{let n=0;for(let k=3;k<im.data.length;k+=4)n+=!!im.data[k];return n}
function changed(a,b){let n=0;for(let k=0;k<a.data.length;k+=4)n+=a.data.readUInt32BE(k)!==b.data.readUInt32BE(k);return n}
function isOpaque(im,x,y){return !!im.data[(y*im.w+x)*4+3]}
function components(mask,w,h){
 const visited=new Set();let groups=[]
 for(let i=0;i<w*h;i++)if(mask[i]&&!visited.has(i)){const q=[i];visited.add(i);for(let j=0;j<q.length;j++){const z=q[j],x=z%w,y=Math.floor(z/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,k=v*w+u;if(u>=0&&u<w&&v>=0&&v<h&&mask[k]&&!visited.has(k)){visited.add(k);q.push(k)}}}groups.push(q.length)}
 return groups.sort((a,b)=>b-a)
}
function base(f,items){
 const a=go('asset.create',{name:f.name+' · editable structural base',width:f.width,height:f.height,category:'Nature'}).asset
 const [x,y]=f.anchor
 go('asset.update',{assetId:a.id,patch:{anchor:[x/f.width,y/f.height],pivot:[x/f.width,y/f.height],collision:{x:x-f.collision.width/2,y:y-f.collision.height/2,...f.collision},pixelScale:1,tileSize:32,worldScale:32,perspective:profile.perspective,tags:['Misli Meşə','native-structure']}})
 go('layer.update',{assetId:a.id,layerId:a.layers[0].id,patch:{name:f.layers[0]}})
 for(const name of f.layers.slice(1))go('layer.create',{assetId:a.id,name})
 const complete=inspect(a.id);draw(complete,items);baseIds.push(a.id);return a.id
}
function fork(f,baseId,state,{staticShapes={},dynamic=null,rename={},hide=[],moving=[]}){
 const id=go('asset.duplicate',{assetId:baseId,name:f.name+' · '+state}).assetId
 let a=inspect(id)
 go('asset.update',{assetId:id,patch:{description:'Original Misli Meşə native editable tree; '+state+' state, actual independent wind cels where present, integer native ground contact',tags:['Misli Meşə','Nature',f.key,state]}})
 for(const [old,name] of Object.entries(rename))go('layer.update',{assetId:id,layerId:a.layers.find(l=>l.name===old).id,patch:{name}})
 for(const name of hide)go('layer.update',{assetId:id,layerId:a.layers.find(l=>l.name===name).id,patch:{visible:false}})
 a=inspect(id);draw(a,staticShapes)
 const count=dynamic?8:1
 for(let n=0;n<count;n++)if(dynamic){
  if(n)go('timeline.frame',{assetId:id,index:n-1,action:'insert'})
  draw(a,dynamic(n),n)
  go('timeline.frame',{assetId:id,index:n,action:'update',tag:'breeze',duration:durations[n]})
 }
 if(dynamic)go('timeline.clip',{assetId:id,tag:'breeze',direction:'none',loop:true})
 const stored=get(id),frames=Array.from({length:count},(_,i)=>e.store.render(stored,i))
 assert.equal(stored.width,f.width);assert.equal(stored.height,f.height)
 assert.deepEqual(stored.anchor,[f.anchor[0]/f.width,f.anchor[1]/f.height])
 assert.ok(stored.collision.y+stored.collision.height<=stored.height)
 if(dynamic){assert.deepEqual(stored.frames.map(f=>f.duration),durations);assert.equal(stored.clips[0].loop,true)}
 const m=new Set(moving),layerReports={},motionUnion=new Uint8Array(f.width*f.height),hashes=[]
 for(const layer of stored.layers){
  const role=layer.name.split(' · ').at(-1),allowed=new Set(roleRules[role]??[]);assert.ok(allowed.size,'Explicit layer role missing '+layer.name)
  const frameHashes=[],colors=new Set(),rs=[]
  for(let i=0;i<count;i++){
   const im=e.store.render(stored,i,layer.id);rs.push(im);frameHashes.push(sha(im.data))
   for(let k=0;k<im.data.length;k+=4)if(im.data[k+3]){const c='#'+im.data.subarray(k,k+3).toString('hex');assert.ok(allowed.has(c),layer.name+' unexpected material RGB '+c);assert.equal(im.data[k+3],255);colors.add(c);if(m.has(layer.name)&&layer.visible)motionUnion[k/4]=1}
  }
  if(!m.has(layer.name))assert.equal(new Set(frameHashes).size,1,'Static layer changed: '+layer.name)
  const report={role,visible:layer.visible,moving:m.has(layer.name),colors:[...colors].sort(),frameHashes,framePixelCounts:rs.map(visiblePixels)}
  layerReports[layer.name]=report
  // N×native layer strip makes QA independent of internal hash implementation.
  const strip=bitmap(f.width*count,f.height);rs.forEach((im,i)=>blit(strip,im,i*f.width,0))
  put(f.key+'-'+state+'-layer-'+stored.layers.indexOf(layer)+'.png',png(strip))
 }
 const rootLayer=stored.layers.find(l=>l.name.includes('Root and trunk')),baseRoot=get(baseId).layers.find(l=>l.name===rootLayer.name)
 assert.equal(sha(e.store.render(stored,0,rootLayer.id).data),sha(e.store.render(get(baseId),0,baseRoot.id).data))
 const rooted=[],motionDiff=[]
 for(let i=0;i<count;i++){
  const im=frames[i],mask=new Uint8Array(f.width*f.height)
  for(const layer of stored.layers)if(layer.visible&&!/Cast shadow|Falling leaves|Ground litter/.test(layer.name)){const lay=e.store.render(stored,i,layer.id);for(let k=3;k<lay.data.length;k+=4)if(lay.data[k])mask[(k-3)/4]=1}
  const groups=components(mask,f.width,f.height)
  // A tree should be rooted and connected; isolated detached art pixels in
  // the tree itself are a failure. Falling leaves and cast shadow excluded.
  assert.equal(groups.length,1,f.key+' '+state+' disconnected tree frame '+i+': '+groups)
  rooted.push(groups[0])
  assert.deepEqual(im.data.subarray((f.anchor[1]-5)*f.width*4),frames[0].data.subarray((f.anchor[1]-5)*f.width*4),'Ground/root neighborhood drift')
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const k=(y*im.w+x)*4,a=im.data[k+3];assert.ok(a===0||a===255)
   if(a){assert.ok(x>0&&x<im.w-1&&y>0&&y<im.h-1,'Native edge clipping '+state+' '+x+','+y);assert.ok(palette.has('#'+im.data.subarray(k,k+3).toString('hex')))}
   if(im.data.readUInt32BE(k)!==frames[0].data.readUInt32BE(k))assert.ok(motionUnion[k/4],'Motion changed outside authored moving layers')
  }
  hashes.push(sha(im.data));motionDiff.push(changed(im,frames[(i+1)%count]))
 }
 if(dynamic){
  assert.ok(new Set(hashes).size>=4,'Native wind must contain meaningful frame variations')
  assert.ok(motionDiff.at(-1)<=Math.max(...motionDiff.slice(0,-1)),'Loop seam larger than maximum adjacent transition')
  const z=unzipSync(bytes(go('export.asset',{assetId:id,format:'frames',tag:'breeze'})))
  for(let i=0;i<count;i++)assert.deepEqual(decode(Buffer.from(z[i+'.png'])).data,frames[i].data)
  const gif=bytes(go('export.asset',{assetId:id,format:'gif',tag:'breeze'}));put(f.key+'-'+state+'.gif',gif)
 }
 const strip=bitmap(f.width*count,f.height);frames.forEach((im,i)=>blit(strip,im,i*f.width,0))
 put(f.key+'-'+state+'-frames-native.png',png(strip))
 put(f.key+'-'+state+'-native.png',png(frames[0]))
 const report={id,baseId,key:f.key,state,name:stored.name,width:f.width,height:f.height,anchor:f.anchor,collision:f.collision,localCollision:stored.collision,pixelScale:1,tileSize:32,clip:dynamic?'breeze':null,durationMs:dynamic?durations:[],frameHashes:hashes,uniqueFrames:new Set(hashes).size,transitionPixels:motionDiff,rootedComponents:rooted,rootAndContactStable:true,alphaPaletteExact:true,layerReports,rootHash:sha(e.store.render(stored,0,rootLayer.id).data),visibleBounds:bounds(frames[0])}
 assetReports.push(report);nativeFrames[f.key+'-'+state]=frames;candidates.push(id)
 return id
}
try{
 go('style.update',{patch:profile});const saved=e.store.load(project).p.style
 for(const [k,v] of Object.entries(profile))assert.deepEqual(saved[k],v,'Profile mismatch '+k)
 const elmBase=base(elm,{[elmNames[1]]:elm.trunk,[elmNames[3]]:elm.limbs})
 const elmSummer=fork(elm,elmBase,'summer',{staticShapes:{[elmNames[0]]:cast('summer'),[elmNames[2]]:elm.rearSummer,[elmNames[4]]:elm.frontSummer},
  dynamic:n=>({[elmNames[5]]:elm.summerTips.flatMap(p=>deform(p,n))}),moving:[elmNames[5]]})
 const autumnRename={[elmNames[2]]:'Far crown · autumn',[elmNames[4]]:'Near crown · autumn',[elmNames[5]]:'Wind leaf tips · autumn'}
 const elmAutumn=fork(elm,elmBase,'late-autumn',{rename:autumnRename,staticShapes:{[elmNames[0]]:cast('autumn'),[autumnRename[elmNames[2]]]:elm.autumnRear,[autumnRename[elmNames[4]]]:elm.autumnFront,[elmNames[9]]:elm.fallenGround},
  dynamic:n=>({[autumnRename[elmNames[5]]]:elm.autumnTips.flatMap(p=>deform(p,n)),[elmNames[8]]:fallingLeaves(n)}),moving:[autumnRename[elmNames[5]],elmNames[8]]})
 const elmWinter=fork(elm,elmBase,'winter-bare',{staticShapes:{[elmNames[0]]:cast('winter'),[elmNames[7]]:elm.winterSnow},
  dynamic:n=>({[elmNames[6]]:elm.bareTips.flatMap(p=>deform(p,n,p.shapes,.6))}),moving:[elmNames[6]]})
 const elmBroken=fork(elm,elmBase,'broken',{hide:[elmNames[3]],staticShapes:{[elmNames[0]]:cast('broken'),[elmNames[10]]:elm.broken}})
 const pineBase=base(pine,{[pineNames[1]]:pine.trunk,[pineNames[2]]:pine.needles})
 const pineSummer=fork(pine,pineBase,'summer',{staticShapes:{[pineNames[0]]:pine.shadow},
  dynamic:n=>({[pineNames[3]]:pine.tips.flatMap(p=>deform(p,n))}),moving:[pineNames[3]]})
 const pineSnow=fork(pine,pineBase,'snowy',{staticShapes:{[pineNames[0]]:pine.shadow,[pineNames[4]]:pine.snow},
  dynamic:n=>({[pineNames[3]]:pine.tips.flatMap(p=>deform(p,n)),[pineNames[5]]:pine.tips.flatMap((p,i)=>deform(p,n,pine.snowTips[i]))}),moving:[pineNames[3],pineNames[5]]})
 assert.equal(new Set(assetReports.filter(a=>a.key==='elm').map(a=>a.rootHash)).size,1)
 assert.equal(new Set(assetReports.filter(a=>a.key==='pine').map(a=>a.rootHash)).size,1)
 // Transferable complete portable pack. Layers and animation cels remain exact.
 const portable=bytes(go('project.export_file',{assetIds:[...candidates,...baseIds]}));put('trees.spriteforge',portable)
 const reopened=call('project.import_file',{data:portable.toString('base64')}).id,rp=e.store.load(reopened).p
 let portableFrames=0,portableLayerFrames=0
 for(const id of candidates.concat(baseIds)){const a=get(id),b=rp.assets[id];assert.ok(b)
  for(let i=0;i<a.frames.length;i++){assert.deepEqual(e.store.render(a,i).data,e.store.render(b,i).data);portableFrames++
   for(const layer of a.layers){assert.deepEqual(e.store.render(a,i,layer.id).data,e.store.render(b,i,layer.id).data);portableLayerFrames++}}}
 for(const report of assetReports)assert.deepEqual(rp.assets[report.id].collision,report.localCollision)
 // Align all native silhouettes by the same gameplay ground baseline.
 const board=bitmap(6*92,108);for(let i=0;i<board.data.length;i+=4)board.data.set([98,117,82,255],i)
 for(const [j,r] of assetReports.entries())blit(board,nativeFrames[r.key+'-'+r.state][0],j*92+46-r.anchor[0],96-r.anchor[1])
 put('lineup-native.png',png(board));put('lineup-3x.png',png(resize(board,board.w*3,board.h*3)))
 const report={scope:'Original native editable tree family and rooted wind cels, no auto generation; independent foliage and autumn leaves; explicit locked common profile',profileName:profile.name,palette:profile.palette,profileExact:true,candidates,baseIds,assets:assetReports,tools,portableSha256:sha(portable),portableFrames,portableLayerFrames,portableExact:true,artRating:null}
 put('proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({assets:assetReports.map(x=>({id:x.id,name:x.name,uniqueFrames:x.uniqueFrames,transitions:x.transitionPixels,root:x.rootHash})),tools,portableFrames,portableLayerFrames}))
}finally{e.store.db.close()}
