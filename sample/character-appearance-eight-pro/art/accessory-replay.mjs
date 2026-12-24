import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,bounds,png,resize} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const capName='Cap',itemName='Basket'
const colors={o:'#342a32',z:'#4e3c39',h:'#694936',b:'#896047',k:'#b47b52',B:'#ae8154',y:'#e0b969',L:'#f5d49b',m:'#747149',g:'#504e38'}
const hex=p=>Buffer.from(p.slice(1),'hex'),paint=(m,w,x,y,c)=>{assert.ok(x>=1&&y>=1&&x<w-1&&y<w-1,'Accessory edge '+x+','+y);m.set(y*w+x,colors[c])}
const px=(m,w,x,y,rows)=>{for(const [a,row]of rows.entries())for(const [b,c]of [...row].entries())if(c!=='.')paint(m,w,x+b,y+a,c)}
function cap(w,hair,d){const b=bounds(hair),m=new Map
 // Native straw crown over top hair, no rescaling, face below retained.
 // The rounded silhouette is authored in native row clusters independently per resolution.
 if(w===32){
 const x=b.x+(d==='left'?0:0),y=b.y,side=d==='left'||d==='right'
 const rows=side?['..ohhhho...','.hLyyyBho..','hLyyyyBBhz.','hBBBBBBbhzo','.zgggggghz.']:['..ohhhhho...','.hLyyyyBho..','hLyyyyyBBhzo','hBBBBBBBbhzo','.zggggggghz.']
 px(m,w,x,y,d.endsWith('left')?rows.map(r=>[...r].reverse().join('')):rows)
 }else{
 const x=b.x,y=b.y,rows=['..ohho..','.hLyyBho','hBBBBbhz']
 px(m,w,x,y,d.endsWith('left')?rows.map(r=>[...r].reverse().join('')):rows)
 }
 return m
}
function basket(w,hand,d){const [x,y]=hand,m=new Map
 // Grip at hand pivot, continuous handle into body of the basket.
 // Upper pixel covered by actual palm; item remains behind palm.
 if(w===32){const rows=['..z..','.zBz.','zByBz','zBkBz','.zzz.'];px(m,w,x-2+(d==='down'?1:d==='up'?-1:0),y+1,rows)}
 else{px(m,w,x-1+(d==='down'?1:d==='up'?-1:0),y+1,['.z.','ByB','.zz'])}
 return m
}
function asBitmap(w,m){let b=bitmap(w,w);for(const [i,c]of m)b.data.set([...hex(c),255],i*4);return b}
function shifted(w,b,delta){const m=bitmap(w,w);for(let y=0;y<w;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4;if(!b.data[i+3])continue;const u=x+delta[0],v=y+delta[1];assert.ok(u>=1&&v>=1&&u<w-1&&v<w-1,'Accessory reaches edge');m.data.set(b.data.subarray(i,i+4),(v*w+u)*4)}return m}
function connected(im){const w=im.w,s=new Set;for(let i=0;i<w*w;i++)if(im.data[i*4+3])s.add(i);let sizes=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%w,y=Math.floor(i/w);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<w&&b>=0&&b<w&&s.delete(b*w+a))q.push(b*w+a)}sizes.push(n)}return sizes}
const inputs=[{w:32,p:'../../character-stylized-walk-pro/art/',file:'styled-walk.spriteforge'},{w:16,p:'../../character-compact-rig-pro/art/',file:'compact-walk.spriteforge'}]
for(const {w,p,file} of inputs){
 const dir=new URL(p,here),source=read(file,dir),proof=JSON.parse(read('walk-art-proof.json',dir));assert.equal(sha(source),proof.projectHash)
 const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],render=(id,f,l)=>e.store.render(get(id),f,l),records={},sourceIds=proof.group
 const hashImage=im=>sha(im.data),sourceSnapshot=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
 const group=go('character.duplicate_direction_set',{assetId:sourceIds.down,name:'Farm accessory master '+w}).directionSet.members
 try{
 const board=bitmap(w*8,w*4);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 for(const [di,d]of proof.dirs.entries()){
 const assetId=group[d],a=get(assetId),o=get(sourceIds[d]),baseOrder=a.layers.map(l=>l.name),oldIds=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}).joints,points=Object.fromEntries(rest.map(j=>[j.boneId,[j.x,j.y]])),alias=Object.keys(proof.records[d].physicalAliases).find(k=>proof.records[d].physicalAliases[k]==='left-hand'),handName=alias.startsWith('near')?'Near hand':'Far hand',far=alias.startsWith('far')
 const capPixels=cap(w,render(assetId,0,oldIds.Hair),d),itemPixels=basket(w,points[alias],d),capId=go('layer.create',{assetId,name:capName}).layerId,itemId=go('layer.create',{assetId,name:itemName}).layerId
 for(const [layerId,m,boneId]of [[capId,capPixels,'head'],[itemId,itemPixels,alias]]){
  batch([...m].map(([i,color])=>({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[i%w,Math.floor(i/w)]],color}})))
  go('skeleton.bind_layer',{assetId,layerId,boneId,pivot:points[boneId]})
 }
 const rows=[]
 for(let f=0;f<a.frames.length;f++){
  // In source stacking the far hand is behind torso. Keep the item
  // immediately behind that hand, close cap on top of hair.
  go('timeline.layer_order',{assetId,index:f,layerId:itemId,referenceId:oldIds[handName],position:'behind'})
  go('timeline.layer_order',{assetId,index:f,layerId:capId,referenceId:oldIds.Hair,position:'front'})
  const v=get(assetId),order=v.frames[f].layerOrder,oldOrder=(a.frames[f].layerOrder??a.layers.map(l=>l.id)).map(i=>a.layers.find(l=>l.id===i).name)
  assert.deepEqual(order.filter(i=>i!==capId&&i!==itemId).map(i=>v.layers.find(l=>l.id===i).name),oldOrder)
  const joints=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:f}).joints.map(j=>[j.boneId,[j.x,j.y]]))
  assert.deepEqual(joints,Object.fromEntries(go('skeleton.inspect_pose',{assetId:sourceIds[d],index:f}).joints.map(j=>[j.boneId,[j.x,j.y]])))
  const actualCap=render(assetId,f,capId),actualBasket=render(assetId,f,itemId)
  const delta=(key)=>joints[key].map((n,i)=>n-points[key][i])
  assert.deepEqual(actualCap.data,shifted(w,asBitmap(w,capPixels),delta('head')).data)
  assert.deepEqual(actualBasket.data,shifted(w,asBitmap(w,itemPixels),delta(alias)).data)
  // Actual isolated layer RGBA and ownership across original frame order.
  let owned=new Map
  for(const l of order){let im=render(assetId,f,l);for(let i=0;i<w*w;i++)if(im.data[i*4+3])owned.set(i,l)}
  const own=name=>[...owned].filter(([i,l])=>l===name).map(([i])=>i),itemVisible=own(itemId),handVisible=own(oldIds[handName]),capVisible=own(capId)
  const touches=(i,j)=>Math.abs(i%w-j%w)+Math.abs(Math.floor(i/w)-Math.floor(j/w))<=1
  const visibleGrip=itemVisible.some(i=>handVisible.some(j=>touches(i,j)))
  const actualItemPixels=[...Array(w*w).keys()].filter(i=>actualBasket.data[4*i+3])
  const actualHand=render(assetId,f,oldIds[handName]),gripContact=actualItemPixels.some(i=>[i,i-1,i+1,i-w,i+w].some(j=>j>=0&&j<w*w&&touches(i,j)&&actualHand.data[j*4+3]))
  assert.ok(gripContact,d+' '+f+' grip disconnected isolated layer')
  const composite=render(assetId,f),components=connected(composite)
  assert.equal(components.length,1,d+' '+f+' floating island '+components)
  assert.ok(capVisible.length>0)
  for(const l of o.layers)assert.equal(hashImage(render(sourceIds[d],f,l.id)),hashImage(render(assetId,f,oldIds[l.name])),d+' old layer '+l.name+' '+f)
  assert.deepEqual(v.frames[f].bonePose,o.frames[f].bonePose)
  Object.keys(o.frames[f]).filter(k=>!['overrides','layerOrder'].includes(k)).forEach(k=>assert.deepEqual(v.frames[f][k],o.frames[f][k]))
  const ownedCapGrip=actualCap.data.some(Boolean)
  rows.push({f,physicalHand:'left-hand',boneAlias:alias,position:joints[alias],head:joints.head,far,layerOrder:order.map(i=>v.layers.find(l=>l.id===i).name),visibleCapPixels:capVisible.length,visibleItemPixels:itemVisible.length,visibleHandPixels:handVisible.length,gripContact,visibleGrip,connected:components,hash:hashImage(composite),capHash:hashImage(actualCap),itemHash:hashImage(actualBasket)})
  put(w+'-'+d+'-'+f+'.png',png(composite))
 }
 const final=get(assetId);assert.equal(final.layers.length,18);assert.equal(final.skeleton.bindings.length,18);assert.deepEqual(final.skeleton.bones,o.skeleton.bones);assert.deepEqual(final.clips,o.clips);assert.deepEqual(final.anchor,o.anchor);assert.deepEqual(final.pivot,o.pivot)
 blit(board,render(sourceIds[d],0),di*w,0)
 blit(board,render(assetId,0),di*w,w*3)
 // Only temporary visibility on this duplicate; restore both after actual
 // captures. Existing source preserved and no extra permanent variants.
 go('layer.update',{assetId,layerId:itemId,patch:{visible:false}});blit(board,render(assetId,0),di*w,w)
 go('layer.update',{assetId,layerId:itemId,patch:{visible:true}})
 go('layer.update',{assetId,layerId:capId,patch:{visible:false}});blit(board,render(assetId,0),di*w,w*2)
 go('layer.update',{assetId,layerId:capId,patch:{visible:true}})
 assert.equal(hashImage(render(assetId,0)),rows[0].hash)
 records[d]={assetId,sourceId:sourceIds[d],capLayerId:capId,itemLayerId:itemId,alias,physicalHand:'left-hand',sourceLayers:baseOrder,frames:rows,anchor:final.anchor}
 console.log(w,d,'done',rows.map(r=>r.visibleItemPixels).join(','),'visible grip',rows.filter(r=>r.visibleGrip).length)
 }
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),sourceSnapshot[d],d+' source changed')
 const project=data(go('project.export_file')),reopen=call('project.import_file',{data:project.toString('base64')}).id
 for(const [d,r]of Object.entries(records))for(const row of r.frames){const a=e.store.load(reopen).p.assets[r.assetId];assert.equal(hashImage(e.store.render(a,row.f)),row.hash);assert.equal(hashImage(e.store.render(a,row.f,r.capLayerId)),row.capHash);assert.equal(hashImage(e.store.render(a,row.f,r.itemLayerId)),row.itemHash)}
 put('accessory-'+w+'.spriteforge',project);put('accessory-'+w+'-directional.zip',data(go('character.export_direction_set',{assetId:group.down,tags:['idle','walk'],columns:proof.frameCount})))
 put('accessory-'+w+'-1x.png',png(board));put('accessory-'+w+'-4x.png',png(resize(board,board.w*4,board.h*4)))
 put('accessory-'+w+'-proof.json',JSON.stringify({w,sourceProjectHash:sha(source),projectHash:sha(project),sourceProtected:true,portableReopenExact:true,group,records,capName,itemName,colors,sourcePalette:proof.palette,frameCount:proof.frameCount,frameMs:proof.frameMs,scope:'Actual source duplicate with two new editable native rigid-bound raster layers only. Four-view aliases follow same physical left hand through eight poses; far side occlusion allowed, visible grip separately reported. Source first row, cap-only second, basket-only third, both fourth.'},null,2))
 }finally{e.store.db.close()}
}
