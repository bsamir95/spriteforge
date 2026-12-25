import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,join} from 'node:path'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,bounds,decode,region} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const sourcePath=resolve(process.argv[2]??'output/human-cardinal-left/editable.spriteforge'), donorPath=resolve(process.argv[3]??'output/human-hybrid/input/human-right/editable.spriteforge'), out=resolve(process.argv[4]??'output/human-cardinal-left-fishing')
fs.mkdirSync(out,{recursive:true})
const src=fs.readFileSync(sourcePath),donor=fs.readFileSync(donorPath),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},importFile=b=>call('project.import_file',{data:b.toString('base64')}).id
const sourceProject=importFile(src),donorProject=importFile(donor),go=(t,a={})=>call(t,{projectId:sourceProject,...a}),get=id=>e.store.load(sourceProject).p.assets[id]
const originals=structuredClone(e.store.load(sourceProject).p.assets),source=Object.values(originals).find(a=>a.name==='Manual actions — Native herbalist left'&&a.frames.length===70),sourceId=source.id,right=e.store.load(donorProject).p.assets['77ebc419-f80']
assert.ok(source&&right)
const assetId=go('asset.duplicate',{assetId:sourceId,name:'Native herbalist left · fishing action study'}).assetId
const a=structuredClone(get(assetId)),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),points=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:0}).joints.map(j=>[j.boneId,[j.x,j.y]]))
const aliases=JSON.parse(fs.readFileSync('sample/character-stylized-walk-pro/art/walk-art-proof.json')).records.left.physicalAliases
const phases=[...JSON.parse(fs.readFileSync('sample/character-native-interaction-pro/fish-right/proof.json')).records.map(r=>({...r,tag:'fish-cast'})),...JSON.parse(fs.readFileSync('sample/character-native-interaction-pro/fish-wait-reel-right/proof.json')).records]
assert.equal(phases.length,17)
const names=['Fishing rod','Fishing line','Fishing bobber'],rightIds=Object.fromEntries(right.layers.map(l=>[l.name,l.id])),ids={...roles}
const data=r=>Buffer.from(r.data,'base64'),put=(n,b)=>fs.writeFileSync(join(out,n),b),batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
const reflect=([x,y])=>[32-x,y]
const cells=im=>new Set(Array.from({length:1024},(_,i)=>i).filter(i=>im.data[i*4+3]))
const adjacent=(i,j,d=1)=>Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=d
const touch=(a,b,d=1)=>[...a].some(i=>[...b].some(j=>adjacent(i,j,d)))
function components(s){s=new Set(s);let n=0;while(s.size){n++;const q=[s.values().next().value];s.delete(q[0]);while(q.length){const i=q.pop();for(const j of [...s])if(adjacent(i,j)){s.delete(j);q.push(j)}}}return n}
function skinAt(j){const physical=structuredClone(canonical);physical.anchor=[16,28];const cos=Math.cos(Math.PI/6);for(const[alias,name]of Object.entries(aliases)){const v=j[alias],X=physical.joints[name].position[0];physical.joints[name].position=[X,16-v.x,(28+X*.5-v.y)/cos]}return baseArt('left',physical)}
function reflectedProp(name,index){const im=e.store.render(right,index,rightIds[name]),m=new Map;for(const i of cells(im)){const [x,y]=reflect([i%32,Math.floor(i/32)]);assert.ok(x>0&&x<31&&y>0&&y<31);assert.equal(im.data[i*4+3],255);m.set(y*32+x,'#'+im.data.subarray(i*4,i*4+3).toString('hex'))}return m}
const mapImage=m=>{const im=bitmap(32,32);for(const[i,c]of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
try{
for(const name of names)ids[name]=go('layer.create',{assetId,name}).layerId
// Never change original asset. New blank prop layers hidden in all prior frames.
for(let f=0;f<old;f++)for(const name of names)go('timeline.keyframe',{assetId,layerId:ids[name],index:f,opacity:0})
const records=[],sheet=bitmap(7*32,3*32)
for(const [i,p] of phases.entries()){
 const f=old+i,rf=60+i,hand=reflect(p.hand),support=p.support?reflect(p.support):[points['far-hand'][0],points['far-hand'][1]+p.hip]
 const df=right.frames[rf];assert.equal(df.tag,p.tag);assert.equal(df.duration,p.duration)
 // Duplicate native idle, then explicitly attach new left-facing pose and local cels.
 go('timeline.frame',{assetId,index:0,action:'duplicate'});go('timeline.frame',{assetId,index:1,action:'move',to:f})
 go('timeline.frame',{assetId,index:f,action:'update',tag:p.tag,duration:df.duration,...(df.event?{event:df.event}:{})})
 for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='torso'&&p.flex?-1:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:0,degrees:0})
 for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
 let joints=go('skeleton.inspect_pose',{assetId,index:f}).joints
 for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-joints.find(j=>j.boneId===side+'-shin').angle})
 for(const [side,target] of [['near',hand],['far',support]]){
 go('skeleton.target',{assetId,index:f,chainId:side+'-grip',target})
 const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId===side+'-forearm')
 go('skeleton.pose',{assetId,index:f,boneId:side+'-hand',degrees:-elbow.angle})
 }
 const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]))
 assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({name:p.name,contacts:pose.contacts}))
 const s=skinAt(j);assert.equal(s.outside.length,0)
 const order=[...s.order.filter(n=>!['Near hand','Neck','Head','Hair',...(p.support?['Far hand']:[])].includes(n)),'Fishing line','Fishing bobber','Fishing rod','Near hand',...(p.support?['Far hand']:[]),'Neck','Head','Hair']
 const extras=a.layers.filter(l=>!s.order.includes(l.name)).map(l=>l.name)
 const steps=[]
 for(const name of s.order)steps.push(...stepsFor(ids[name],f,s.layers[name]))
 for(const name of extras)steps.push({tool:'timeline.keyframe',args:{assetId,layerId:ids[name],index:f,opacity:0}})
 for(const name of names)steps.push({tool:'timeline.keyframe',args:{assetId,layerId:ids[name],index:f,opacity:1}},...stepsFor(ids[name],f,reflectedProp(name,rf)))
 // Inactive unrelated props stay behind the visible body.
 const full=[...extras,...order]
 for(let k=1;k<full.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[full[k]],referenceId:ids[full[k-1]],position:'front'}})
 batch(steps)
 const cur=get(assetId),im=e.store.render(cur,f),owner=new Map,body=bitmap(32,32)
 for(const id of cur.frames[f].layerOrder){const layer=e.store.render(cur,f,id);for(const k of cells(layer))owner.set(k,id);if(!names.some(n=>ids[n]===id))blit(body,layer,0,0)}
 for(const name of names)assert.deepEqual(e.store.render(cur,f,ids[name]),mapImage(reflectedProp(name,rf)))
 const mine=name=>new Set([...owner].filter(([_,v])=>v===ids[name]).map(([k])=>k)),rod=mine('Fishing rod'),line=mine('Fishing line'),bobber=mine('Fishing bobber'),palm=mine('Near hand'),far=mine('Far hand')
 const [tx,ty]=reflect(p.tip),[bx,by]=reflect(p.float),tip=ty*32+tx,float=by*32+bx
 const connected=(x,s)=>[...s].some(k=>Math.max(Math.abs(x%32-k%32),Math.abs(Math.floor(x/32)-Math.floor(k/32)))<=1)
 assert.ok(touch(rod,palm),'near grip '+p.name)
 if(p.support){const reel=new Set([[p.hand[0]+1,p.hand[1]+2],[p.hand[0]+2,p.hand[1]+2],[p.hand[0]+1,p.hand[1]+3]].map(reflect).map(([x,y])=>y*32+x).filter(k=>rod.has(k)));assert.ok(touch(reel,far),'reel grip '+p.name)}
 assert.ok(rod.has(tip)&&bobber.has(float)&&connected(tip,line)&&connected(float,line),'line endpoint '+p.name)
 assert.equal(components(cells(body)),1,'body detached '+p.name)
 const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31,p.name+' edge')
 for(const name of ['Near boot','Far boot'])assert.deepEqual(e.store.render(cur,f,ids[name]),e.store.render(get(assetId),old,ids[name]))
 records.push({frame:f,donorFrame:rf,tag:p.tag,name:p.name,hash:sha(im.data),contactError:Math.max(...pose.contacts.map(c=>c.error)),visibleRod:rod.size,visibleLine:line.size,visibleBobber:bobber.size,visiblePalm:palm.size,support:p.support?far.size:null,bodyComponents:1,tip:[tx,ty],float:[bx,by]})
 put('frame-'+i+'.png',png(im));blit(sheet,im,(i<7?i:i<11?i-7:i-11)*32,(i<7?0:i<11?1:2)*32)
 console.log('PASS',i,p.name,records.at(-1).visiblePalm,records.at(-1).support)
}
for(const c of right.clips.filter(c=>c.tag.startsWith('fish-')))go('timeline.clip',{assetId,tag:c.tag,direction:'left',loop:c.loop,order:c.order.map(i=>i+10)})
const final=get(assetId),images=final.frames.map((_,i)=>e.store.render(final,i))
assert.equal(final.frames.length,87);assert.equal(final.clips.length,15)
for(let i=0;i<old;i++){assert.deepEqual(images[i],e.store.render(a,i));for(const l of a.layers)assert.deepEqual(e.store.render(final,i,l.id),e.store.render(a,i,l.id))}
for(const [id,v] of Object.entries(originals))assert.deepEqual(get(id),v)
assert.deepEqual(final.skeleton,a.skeleton);assert.deepEqual(final.clips.slice(0,a.clips.length),a.clips)
for(const [i,j] of [[76,77],[77,79],[77,81],[70,86]])assert.deepEqual(images[i],images[j])
const archive=data(go('project.export_file',{assetIds:[assetId]}));put('editable.spriteforge',archive)
const reopened=e.store.load(importFile(archive)).p.assets[assetId]
assert.deepEqual({...reopened,projectId:final.projectId},final);for(let i=0;i<87;i++)assert.deepEqual(e.store.render(reopened,i),images[i])
const sheets={};for(const engine of ['godot','phaser']){const buf=data(go('export.engine',{engine,ids:[assetId]}));put(engine+'.zip',buf);sheets[engine]=unzipSync(buf)}
assert.deepEqual(sheets.godot['atlas.png'],sheets.phaser['atlas.png']);assert.deepEqual(sheets.godot['animations.json'],sheets.phaser['animations.json'])
const atlas=decode(Buffer.from(sheets.godot['atlas.png'])),clips=JSON.parse(Buffer.from(sheets.godot['animations.json']))
let count=0;for(const c of clips){const expected=final.clips.find(d=>d.tag===c.tag);assert.deepEqual(c.frames.map(f=>f.index),expected.order);assert.equal(c.direction,'left');assert.equal(c.loop,expected.loop);for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),images[f.index]);assert.equal(f.ms,final.frames[f.index].duration);assert.equal(f.event||null,final.frames[f.index].event||null);count++}}
put('native-1x.png',png(sheet));put('native-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)))
assert.equal(sha(fs.readFileSync(sourcePath)),sha(src));assert.equal(sha(fs.readFileSync(donorPath)),sha(donor))
put('proof.json',JSON.stringify({sourceId,assetId,sourceHash:sha(src),donorHash:sha(donor),priorFramesExact:70,priorLayersExact:70*a.layers.length,frames:87,clips:15,exportOccurrences:count,portableExact:true,engineAtlasExact:true,records,scope:'Original left native art, existing left IK and native editable cels; rod, line and bobber only reflected in source world coordinates about x=16. No fish catch/water/world gameplay.'},null,2))
console.log('COMPLETE',assetId,count)
}finally{e.store.db.close()}
