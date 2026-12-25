import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,resize,png,decode,region} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const root='input/',sourcePath=process.argv[2]??root+'editable.spriteforge',out=process.argv[3]??'output/human-cardinal-rear-fishing',source=readFileSync(sourcePath),p=JSON.parse(readFileSync(root+'proof.json')),phases=JSON.parse(readFileSync(new URL('./poses.json',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex'),clone=structuredClone,e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},imp=b=>call('project.import_file',{data:b.toString('base64')}).id,get=(pid,id)=>e.store.load(pid).p.assets[id]
const pix=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3])),touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1)),near=(a,b)=>[...a].some(i=>[...b].some(j=>Math.abs(i%32-j%32)<=1&&Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
// Same wooden cane palette as original right fishing. Coordinates are manually keyed
// in down projection, not a transformed side-view sprite. Segments are pencil paths.
const colors={wood:'#926b44',dark:'#533b2b',light:'#c8a36b',reel:'#374953',metal:'#a6b2ac',line:'#899893',shine:'#d2d0b2',red:'#b55c4e',redDark:'#773e37',white:'#eadac2'}
function segment(a,b){let[x,y]=a,[x2,y2]=b,dx=Math.abs(x2-x),dy=-Math.abs(y2-y),sx=x<x2?1:-1,sy=y<y2?1:-1,err=dx+dy,o=[];for(;;){o.push([x,y]);if(x===x2&&y===y2)break;let v=2*err;if(v>=dy){err+=dy;x+=sx}if(v<=dx){err+=dx;y+=sy}}return o}
const chain=ps=>ps.flatMap((p,i)=>i?segment(ps[i-1],p).slice(1):[p]);const put=(m,x,y,c)=>{assert.ok(x>0&&x<31&&y>0&&y<31,`edge ${x},${y}`);m.set(y*32+x,c)}
function equipment(p){const rod=new Map,line=new Map,float=new Map,[hx,hy]=p.hand,[bx,by]=p.float;const rp=chain(p.rod);for(const [i,[x,y]]of rp.entries()){put(rod,x,y,i<4?colors.wood:i%4===0?colors.dark:colors.light);if(i<4)put(rod,x-1,y,colors.dark)};put(rod,hx-1,hy+1,colors.reel);put(rod,hx-2,hy+1,colors.metal);put(rod,hx-1,hy+2,colors.dark)
 for(const [i,[x,y]]of chain(p.line).entries())if(i)put(line,x,y,i%3?colors.line:colors.shine)
 put(float,bx,by,colors.white);put(float,bx,by+1,colors.red);put(float,bx-1,by+1,colors.redDark)
 return [rod,line,float]
}
mkdirSync(out,{recursive:true})
try{
 const pid=imp(source),original=clone(get(pid,p.assetId)),api=(t,args)=>call(t,{projectId:pid,...args}),assetId=api('asset.duplicate',{assetId:original.id,name:'Native rear fishing study'}).assetId,old=original.frames.length,ids={};assert.equal(old,43)
 const go=(t,args)=>api(t,{assetId,...args}),roles=Object.fromEntries(get(pid,assetId).layers.map(l=>[l.name,l.id]));
 for(const n of ['Fishing rod','Fishing line','Fishing bobber'])ids[n]=go('layer.create',{name:n}).layerId
 const equipIds=Object.values(ids),steps=[];for(let i=0;i<old;i++)for(const layerId of equipIds)steps.push({tool:'timeline.keyframe',args:{assetId,layerId,index:i,opacity:0}})
 const run=s=>{for(let i=0;i<s.length;i+=100)api('workflow.batch',{steps:s.slice(i,i+100)})};run(steps)
 for(const [i,p]of phases.entries()){
  const index=old+i;go('timeline.frame',{index:0,action:'duplicate'});go('timeline.frame',{index:1,action:'move',to:index});go('timeline.frame',{index,action:'update',tag:p.tag,...(p.event?{event:p.event}:{}),duration:p.duration})
  go('skeleton.target',{index,chainId:'near-grip',target:p.hand});const j=go('skeleton.inspect_pose',{index}).joints;go('skeleton.pose',{index,boneId:'near-hand',degrees:-j.find(x=>x.boneId==='near-forearm').angle})
  const maps=equipment(p),steps=[];for(const [k,layerId]of equipIds.entries()){
   steps.push({tool:'timeline.keyframe',args:{assetId,index,layerId,opacity:1}},{tool:'timeline.cel',args:{assetId,index,layerId,op:'clear'}});for(const [v,color]of maps[k])steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[v%32,Math.floor(v/32)]],color}})
  }
  const body=get(pid,assetId).layers.filter(l=>!equipIds.includes(l.id)).map(l=>l.id);const order=[ids['Fishing line'],ids['Fishing bobber'],ids['Fishing rod'],...body];for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index,layerId:order[k],referenceId:order[k-1],position:'front'}});run(steps)
 }
 const tags=[...new Set(phases.map(p=>p.tag))];for(const tag of tags)go('timeline.clip',{tag,direction:'up',loop:tag==='fish-wait',order:phases.flatMap((p,i)=>p.tag===tag?[old+i]:[])})
 const a=get(pid,assetId),board=bitmap(32*phases.length,32),records=[];assert.deepEqual(get(pid,original.id),original)
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(a,i),e.store.render(original,i));for(const l of original.layers)assert.deepEqual(e.store.render(a,i,l.id),e.store.render(original,i,l.id))};assert.deepEqual(a.clips.slice(0,original.clips.length),original.clips)
 for(const [i,p]of phases.entries()){
  const index=old+i,im=e.store.render(a,index),f=a.frames[index],owner=new Map,contact=go('skeleton.inspect_pose',{index}).contacts;for(const id of f.layerOrder)for(const k of pix(e.store.render(a,index,id)))owner.set(k,id)
  const mine=id=>new Set([...owner].filter(([,v])=>v===id).map(([k])=>k)),rod=mine(ids['Fishing rod']),line=mine(ids['Fishing line']),float=mine(ids['Fishing bobber']),hand=mine(roles['Near hand']),tip=p.rod.at(-1),tipIndex=tip[1]*32+tip[0],floatIndex=p.float[1]*32+p.float[0];
  const lineConnected=(a,b,allowed)=>{const q=[a],seen=new Set(q);while(q.length){const i=q.pop();if(i===b)return true;for(const j of allowed)if(!seen.has(j)&&near(new Set([i]),new Set([j]))){seen.add(j);q.push(j)}}return false};const record={index,tag:p.tag,phase:p.phase,hand:touch(hand,rod),lineConnected:lineConnected(tipIndex,floatIndex,new Set([...line,tipIndex,floatIndex])),tip:rod.has(tipIndex)&&near(new Set([tipIndex]),line),float:float.has(floatIndex)&&near(new Set([floatIndex]),line),contact:contact.find(c=>c.chainId==='near-grip')?.error,visibleRod:rod.size,visibleLine:line.size,visibleFloat:float.size,visibleHand:hand.size};records.push(record);blit(board,im,i*32,0);writeFileSync(join(out,`frame-${i}.png`),png(im))
 }
 writeFileSync(join(out,'native-1x.png'),png(board));writeFileSync(join(out,'native-4x.png'),png(resize(board,board.w*4,board.h*4)));console.log(records)
 assert.ok(records.every(r=>r.hand&&r.tip&&r.float&&r.lineConnected&&r.contact<1e-8),'Grip/tip/float failed')
 const packs={};for(const engine of ['godot','phaser']){const bytes=Buffer.from(api('export.engine',{engine,ids:[assetId]}).data,'base64');writeFileSync(join(out,engine+'.zip'),bytes);packs[engine]=unzipSync(bytes)}
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json']);const atlas=decode(Buffer.from(packs.godot['atlas.png'])),clips=JSON.parse(Buffer.from(packs.godot['animations.json']));let occurrences=0
 for(const c of clips){const exp=a.clips.find(x=>x.tag===c.tag);assert.deepEqual(c.frames.map(f=>f.index),exp.order);assert.equal(c.direction,'up');assert.equal(c.loop,exp.loop);for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null);occurrences++}}
 const portable=Buffer.from(api('project.export_file',{assetIds:[assetId]}).data,'base64'),r=get(imp(portable),assetId);assert.deepEqual({...r,projectId:a.projectId},a);for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(a,i),e.store.render(r,i));writeFileSync(join(out,'editable.spriteforge'),portable)
 const proof={sourceId:original.id,assetId,priorFramesExact:old,newFrames:phases.length,totalUniqueFrames:a.frames.length,totalClips:a.clips.length,engineOccurrences:occurrences,exportFrames:occurrences,exportClips:a.clips.length,sourceExact:true,portableReopenExact:true,engineExportsExact:true,records,scope:'Rear fishing hand-keyed rear projection, local line only. Prop behind true native body, no fish/water gameplay or long-range line simulation.'};writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{e.store.db.close()}
