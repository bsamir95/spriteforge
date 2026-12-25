// Six hand-keyed rear-free front reel poses, normal timeline / rig tools only.
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,resize,png,decode,region} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const sourcePath=process.argv[2]??'output/human-cardinal-front-fishing/editable.spriteforge',out=process.argv[3]??'output/human-cardinal-front-reel',source=readFileSync(sourcePath),baseProof=JSON.parse(readFileSync('output/human-cardinal-front-fishing/proof.json')),phases=JSON.parse(readFileSync(new URL('./poses.json',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex'),clone=structuredClone,e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},imp=b=>call('project.import_file',{data:b.toString('base64')}).id,get=(pid,id)=>e.store.load(pid).p.assets[id]
const pix=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3])),touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1)),near=(a,b)=>[...a].some(i=>[...b].some(j=>Math.abs(i%32-j%32)<=1&&Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
const colors={wood:'#926b44',dark:'#533b2b',light:'#c8a36b',reel:'#374953',metal:'#a6b2ac',line:'#899893',shine:'#d2d0b2',red:'#b55c4e',redDark:'#773e37',white:'#eadac2'}
function segment(a,b){let[x,y]=a,[x2,y2]=b,dx=Math.abs(x2-x),dy=-Math.abs(y2-y),sx=x<x2?1:-1,sy=y<y2?1:-1,err=dx+dy,o=[];for(;;){o.push([x,y]);if(x===x2&&y===y2)break;let v=2*err;if(v>=dy){err+=dy;x+=sx}if(v<=dx){err+=dx;y+=sy}}return o}
const chain=ps=>ps.flatMap((p,i)=>i?segment(ps[i-1],p).slice(1):[p]);const put=(m,x,y,c)=>{assert.ok(x>0&&x<31&&y>0&&y<31,`edge ${x},${y}`);m.set(y*32+x,c)}
function equipment(p){const rod=new Map,line=new Map,float=new Map,reel=new Map,[rx,ry]=p.reel,[bx,by]=p.float;const rp=chain(p.rod);for(const [i,[x,y]]of rp.entries()){put(rod,x,y,i<4?colors.wood:i%4===0?colors.dark:colors.light);if(i<4)put(rod,x-1,y,colors.dark)};put(reel,rx,ry,colors.reel);put(reel,rx+1,ry,colors.metal);put(reel,rx,ry+1,colors.dark);for(const [k,c]of reel)rod.set(k,c)
 for(const [i,[x,y]]of chain(p.line).entries())if(i)put(line,x,y,i%3?colors.line:colors.shine)
 put(float,bx,by,colors.white);put(float,bx,by+1,colors.red);put(float,bx-1,by+1,colors.redDark);return {maps:[rod,line,float],reel}
}
mkdirSync(out,{recursive:true})
try{
 const pid=imp(source),original=clone(get(pid,baseProof.assetId)),api=(t,args)=>call(t,{projectId:pid,...args}),assetId=api('asset.duplicate',{assetId:original.id,name:'Native front reel'}).assetId,old=original.frames.length;assert.equal(old,95)
 const go=(t,args)=>api(t,{assetId,...args}),roles=Object.fromEntries(get(pid,assetId).layers.map(l=>[l.name,l.id])),equipIds=['Fishing rod','Fishing line','Fishing bobber'].map(n=>roles[n]),run=s=>{for(let i=0;i<s.length;i+=100)api('workflow.batch',{steps:s.slice(i,i+100)})}
 for(const [i,p]of phases.entries()){
  const index=old+i,src=p.sourceIndex??0;go('timeline.frame',{index:src,action:'duplicate'});go('timeline.frame',{index:src+1,action:'move',to:index});go('timeline.frame',{index,action:'update',tag:'fish-reel',...(p.event?{event:p.event}:{}),duration:p.duration})
  if(p.sourceIndex!==undefined)continue;
  for(const [side,point]of [['near',p.hand],['far',p.support]])if(point){go('skeleton.target',{index,chainId:side+'-grip',target:point});const j=go('skeleton.inspect_pose',{index}).joints;go('skeleton.pose',{index,boneId:side+'-hand',degrees:-j.find(x=>x.boneId===side+'-forearm').angle})}
  const {maps}=equipment(p),steps=[];for(const [k,layerId]of equipIds.entries()){
   steps.push({tool:'timeline.keyframe',args:{assetId,index,layerId,opacity:1}},{tool:'timeline.cel',args:{assetId,index,layerId,op:'clear'}});for(const [v,color]of maps[k])steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[v%32,Math.floor(v/32)]],color}})
  }
  const body=get(pid,assetId).layers.filter(l=>!equipIds.includes(l.id)).map(l=>l.id).filter(id=>![roles['Near hand'],roles['Far hand']].includes(id));const order=[...body,roles['Fishing line'],roles['Fishing bobber'],roles['Fishing rod'],roles['Far hand'],roles['Near hand']];for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index,layerId:order[k],referenceId:order[k-1],position:'front'}});run(steps)
 }
 go('timeline.clip',{tag:'fish-reel',direction:'down',loop:false,order:phases.map((_,i)=>old+i)})
 const a=get(pid,assetId),board=bitmap(32*phases.length,32),records=[];assert.deepEqual(get(pid,original.id),original);let oldLayers=0
assert.deepEqual(a.clips.slice(0,original.clips.length),original.clips);assert.deepEqual(a.skeleton.bones,original.skeleton.bones);
 const stripped={...a,layers:a.layers.filter(l=>!equipIds.includes(l.id)),frames:a.frames.map(f=>({...f,layerOrder:f.layerOrder?.filter(id=>!equipIds.includes(id))}))};
 for(const [i,p]of phases.entries()){
  const index=old+i,im=e.store.render(a,index),f=a.frames[index],owner=new Map,contact=go('skeleton.inspect_pose',{index}).contacts;for(const id of f.layerOrder)for(const k of pix(e.store.render(a,index,id)))owner.set(k,id)
  const mine=id=>new Set([...owner].filter(([,v])=>v===id).map(([k])=>k)),rod=mine(equipIds[0]),line=mine(equipIds[1]),float=mine(equipIds[2]),hand=mine(roles['Near hand']),support=mine(roles['Far hand']),sourceFrame=p.sourceIndex!==undefined,tip=p.rod?.at(-1),tipIndex=tip?tip[1]*32+tip[0]:null,floatIndex=p.float?p.float[1]*32+p.float[0]:null,reelPixels=new Set(p.reel?[...equipment(p).reel.keys()].filter(k=>rod.has(k)):[]);
  if(sourceFrame)assert.deepEqual(im,e.store.render(original,p.sourceIndex));
  for(const role of ['Near boot','Far boot'])assert.deepEqual(e.store.render(a,index,roles[role]),e.store.render(original,0,original.layers.find(l=>l.name===role).id));
  const body=pix(e.store.render(stripped,index)),remaining=new Set(body),stack=[remaining.values().next().value];remaining.delete(stack[0]);while(stack.length){const k=stack.pop();for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){const ax=k%32+x,ay=Math.floor(k/32)+y;if(ax>=0&&ax<32&&ay>=0&&ay<32&&remaining.delete(ay*32+ax))stack.push(ay*32+ax)}}
  let edge=0,partial=0;for(const k of pix(im)){if(k%32===0||k%32===31||k<32||k>=992)edge++;if(im.data[k*4+3]!==255)partial++}
  const record={index,phase:p.phase,held:touch(hand,rod),tip:sourceFrame?near(rod,line):rod.has(tipIndex)&&near(new Set([tipIndex]),line),float:sourceFrame?near(float,line):float.has(floatIndex)&&near(new Set([floatIndex]),line),supportRequired:!!p.support,supportReel:p.support?touch(support,reelPixels):null,visibleReelPixels:reelPixels.size,visibleReelCoordinates:[...reelPixels].map(k=>[k%32,Math.floor(k/32)]),supportCoordinates:p.support?[...support].map(k=>[k%32,Math.floor(k/32)]):null,visibleNearPalm:hand.size,visibleFarPalm:support.size,visibleRod:rod.size,visibleLine:line.size,visibleBobber:float.size,bodyDisconnectedPixels:remaining.size,edge,partial,contact:contact.map(c=>({chain:c.chainId,error:c.error}))};records.push(record);blit(board,im,i*32,0);writeFileSync(join(out,`frame-${i}.png`),png(im))
 }
 writeFileSync(join(out,'native-1x.png'),png(board));writeFileSync(join(out,'native-4x.png'),png(resize(board,board.w*4,board.h*4)));console.log(JSON.stringify(records,null,2))
 assert.ok(records.every(r=>r.held&&r.tip&&r.float&&(!r.supportRequired||r.supportReel)&&r.contact.every(c=>c.error<1e-8)&&!r.bodyDisconnectedPixels&&!r.edge&&!r.partial),'Grip/reel/tip/float failed')
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(a,i),e.store.render(original,i));for(const l of original.layers){assert.deepEqual(e.store.render(a,i,roles[l.name]),e.store.render(original,i,l.id));oldLayers++}}
 const packs={};for(const engine of ['godot','phaser']){const bytes=Buffer.from(api('export.engine',{engine,ids:[assetId]}).data,'base64');writeFileSync(join(out,engine+'.zip'),bytes);packs[engine]=unzipSync(bytes)}
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json']);const atlas=decode(Buffer.from(packs.godot['atlas.png'])),clips=JSON.parse(Buffer.from(packs.godot['animations.json']));let occurrences=0
 for(const c of clips){const exp=a.clips.find(x=>x.tag===c.tag);assert.deepEqual(c.frames.map(f=>f.index),exp.order);assert.equal(c.direction,'down');assert.equal(c.loop,exp.loop);for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null);occurrences++}}
 const portable=Buffer.from(api('project.export_file',{assetIds:[assetId]}).data,'base64'),r=get(imp(portable),assetId);assert.deepEqual({...r,projectId:a.projectId},a);for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(a,i),e.store.render(r,i));writeFileSync(join(out,'editable.spriteforge'),portable)
 const proof={sourceId:original.id,assetId,sourceHash:sha(source),archiveSha256:sha(portable),priorFramesExact:old,oldLayers,newFrames:phases.length,totalUniqueFrames:a.frames.length,totalClips:a.clips.length,engineOccurrences:occurrences,exportFrames:occurrences,exportClips:a.clips.length,sourceExact:true,portableReopenExact:true,engineExportsExact:true,records,scope:'Native down reel gesture with visible grip and support reel contacts; exact boundary poses to prior wait and cast. No fish, water, gameplay or long-range line; no premium artistic claim.'};writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{e.store.db.close()}
