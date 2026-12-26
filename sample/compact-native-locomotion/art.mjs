// Native gait study for the original compact gardener: explicit projected pose
// drawings, no procedural generator, rotation, resampling or donor raster.
import {poseMaps as neutralMaps,palette,dirs} from '../human-native-visual-master/compact-art.mjs'
export {palette,dirs}
export const W=32,H=32
const shift=(p,dx=0,dy=0)=>new Map([...p].map(([k,c])=>[(k/W|0)*W+dy*W+k%W+dx,c]))
const flip=p=>new Map([...p].map(([k,c])=>[(k/W|0)*W+31-k%W,c]))
const part=(x,y,rows)=>new Map(rows.flatMap((r,j)=>[...r].flatMap((c,i)=>c==='.'?[]:[[(y+j)*W+x+i,c]])))
const rows=(y,table)=>new Map(table.flatMap(([cx,r],j)=>[...r].flatMap((c,i)=>c==='.'?[]:[[(y+j)*W+cx-Math.floor(r.length/2)+i,c]])))
const split=(p,cut)=>[new Map([...p].filter(([k])=>(k/W|0)<cut)),new Map([...p].filter(([k])=>(k/W|0)>=cut))]
const shade=p=>new Map([...p].map(([k,c])=>[k,({F:'e',P:'p',i:'P',B:'A',A:'a',v:'K',V:'v',l:'m'})[c]??c]))
export function restJoints(d){
 if(d==='left')return Object.fromEntries(Object.entries(restJoints('right')).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]]))
 const side=d==='right',up=d==='up',j={root:[16,29],hips:[15,20],torso:[15,16],neck:[15,12],head:[15,7]}
 for(const s of ['far','near']){const near=s==='near',leg=side?(near?14:17):(near!==up?18:12),arm=side?(near?13:18):(near!==up?21:9)
 j[s+'-thigh']=[leg,20];j[s+'-shin']=[leg,24];j[s+'-foot']=[leg,side&&!near?27:28]
 j[s+'-upper-arm']=[arm,14];j[s+'-forearm']=[arm,18];j[s+'-hand']=[arm,22]}
 return j
}
// Walk: contact/down/pass/heel lift, repeated opposite side. 20 px/s, 90/110ms
// spacing compensates the two-pixel support shift. Head moves as one cluster.
export const timing={walk:[90,110,90,110,90,110,90,110],run:[65,60,65,65,60,65]}
const bob={walk:[0,1,0,-1,0,1,0,-1],run:[0,1,-1,0,1,-1]}
export const phases={
 walk:['Contact A','Weight A','Passing A','Toe-off A / swing B','Contact B','Weight B','Passing B','Toe-off B / swing A'],
 run:['Contact A','Compression A','Flight A','Contact B','Compression B','Flight B']
}
export const travel={walk:20,run:48}
// Carefully authored side thigh/shin clusters. Near limb with far counterpart
// spatially/temporally offset; silhouettes deliberately bend at knee.
const sideLeg={
 walk:[
 [[14,'dFFed'],[15,'dFFed'],[16,'dFeed'],[17,'deeed'],[18,'deeed'],[19,'.ddd.']],
 [[14,'dFFed'],[14,'dFFed'],[15,'dFeed'],[16,'deeed'],[17,'deeed'],[17,'.ddd.']],
 [[14,'dFFed'],[14,'dFFed'],[14,'dFeed'],[15,'deeed'],[15,'deeed'],[15,'.ddd.']],
 [[14,'dFFed'],[13,'dFFed'],[13,'dFeed'],[13,'deeed'],[13,'deeed'],[13,'deeed'],[13,'.ddd.']],
 [[14,'dFFed'],[13,'dFFed'],[12,'dFeed'],[11,'deeed'],[11,'.ddd.']],
 [[14,'dFFed'],[15,'dFFed'],[16,'dFeed'],[14,'deeed'],[13,'.ddd.']],
 [[14,'dFFed'],[16,'dFFed'],[17,'dFeed'],[17,'deeed'],[16,'.ddd.']],
 [[14,'dFFed'],[16,'dFFed'],[17,'dFeed'],[18,'deeed'],[18,'deeed'],[19,'.ddd.']]
 ],
 run:[
 [[14,'dFFed'],[16,'dFFed'],[17,'dFeed'],[19,'deeed'],[20,'deeed'],[21,'.ddd.']],
 [[14,'dFFed'],[15,'dFFed'],[16,'dFeed'],[17,'deeed'],[17,'deeed'],[18,'.ddd.']],
 [[14,'dFFed'],[13,'dFFed'],[12,'dFeed'],[11,'deeed'],[12,'.ddd.']],
 [[14,'dFFed'],[12,'dFFed'],[10,'dFeed'],[9,'deeed'],[8,'.ddd.']],
 [[14,'dFFed'],[13,'dFFed'],[12,'dFeed'],[12,'deeed'],[13,'.ddd.']],
 [[14,'dFFed'],[16,'dFFed'],[18,'dFeed'],[17,'deeed'],[18,'.ddd.']]
 ]
}
const sideFoot={
 walk:{x:[19,17,15,13,11,13,16,18],y:[29,29,29,29,27,26,26,28]},
 run:{x:[21,18,12,8,13,18],y:[29,29,26,26,25,26]}
}
// The opposite arm swings backwards during forward foot contact. Row-specific
// cuff silhouette and exposed skin change at the elbow, rather than a rigid
// rotate/scale. Positions below correspond to the hand/elbow rig markers.
const sideArm={
 walk:[
 {s:[[13,'.naa.'],[12,'aABBa'],[12,'nABAn'],[11,'nBAAn'],[11,'annaa']],f:[[11,'dPps'],[11,'dPps'],[10,'dpps']],h:[10,20],j:[11,18]},
 {s:[[13,'.naa.'],[13,'aABBa'],[12,'nABAn'],[12,'nBAAn'],[12,'annaa']],f:[[12,'dPps'],[12,'dPps'],[12,'dpps']],h:[12,21],j:[12,18]},
 {s:[[13,'.naa.'],[13,'aABBa'],[13,'nABAn'],[13,'nBAAn'],[13,'annaa']],f:[[13,'dPps'],[13,'dPps'],[13,'dpps']],h:[13,21],j:[13,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[14,'nABAn'],[15,'nBAAn'],[15,'annaa']],f:[[15,'dPps'],[15,'dPps'],[16,'dpps']],h:[16,21],j:[15,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[15,'nABAn'],[16,'nBAAn'],[16,'annaa']],f:[[16,'dPps'],[17,'dPps'],[18,'dpps']],h:[18,20],j:[16,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[14,'nABAn'],[15,'nBAAn'],[15,'annaa']],f:[[15,'dPps'],[16,'dPps'],[17,'dpps']],h:[17,20],j:[15,18]},
 {s:[[13,'.naa.'],[13,'aABBa'],[13,'nABAn'],[13,'nBAAn'],[13,'annaa']],f:[[13,'dPps'],[14,'dPps'],[14,'dpps']],h:[14,21],j:[13,18]},
 {s:[[13,'.naa.'],[13,'aABBa'],[12,'nABAn'],[12,'nBAAn'],[12,'annaa']],f:[[12,'dPps'],[11,'dPps'],[11,'dpps']],h:[11,20],j:[12,18]}
 ],
 run:[
 {s:[[13,'.naa.'],[12,'aABBa'],[11,'nABAn'],[10,'nBAAn'],[10,'annaa']],f:[[10,'dPps'],[10,'dPps'],[11,'dpps']],h:[11,19],j:[10,18]},
 {s:[[13,'.naa.'],[12,'aABBa'],[12,'nABAn'],[11,'nBAAn'],[11,'annaa']],f:[[11,'dPps'],[12,'dPps'],[13,'dpps']],h:[13,19],j:[11,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[15,'nABAn'],[16,'nBAAn'],[16,'annaa']],fy:17,f:[[18,'dPps'],[17,'dPps'],[16,'dpps']],h:[18,17],j:[16,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[15,'nABAn'],[16,'nBAAn'],[16,'annaa']],fy:16,f:[[19,'dPps'],[18,'dPps'],[17,'dpps']],h:[19,16],j:[16,18]},
 {s:[[13,'.naa.'],[14,'aABBa'],[14,'nABAn'],[15,'nBAAn'],[15,'annaa']],fy:17,f:[[17,'dPps'],[16,'dPps'],[15,'dpps']],h:[17,17],j:[15,18]},
 {s:[[13,'.naa.'],[12,'aABBa'],[11,'nABAn'],[10,'nBAAn'],[10,'annaa']],f:[[10,'dPps'],[9,'dPps'],[10,'dpps']],h:[10,19],j:[10,18]}
 ]
}
// Foreshortened front/rear projected contact and swing depth. Shapes are native
// redraws of compact trousers rather than stretched cels.
const frontY={
 down:{walk:[29,27,25,23,24,25,27,28],run:[29,26,25,24,25,27]},
 up:{walk:[24,26,28,29,29,28,26,25],run:[24,27,26,29,25,25]}
}
const pantsRows=[
 ['dFFed','dFeed'],['dFFed','dFeed','.ddd.'],['dFFed','dFFed','dFeed','.ddd.'],
 ['dFFed','dFFed','dFeed','deeed','.ddd.'],['dFFed','dFFed','dFeed','deeed','deeed','.ddd.'],
 ['dFFed','dFFed','dFFed','dFeed','deeed','deeed','.ddd.']
]
const frontHands={
 down:{walk:[19,20,21,22,22,21,20,19],run:[20,20,18,17,19,20]},
 up:{walk:[22,21,20,19,19,20,21,22],run:[17,19,20,20,19,18]}
}
const sleeveRows={
 3:['.aAa.','nABAn','annaa'],
 4:['.aAa.','aABBa','nABAn','annaa'],
 5:['.aAa.','aABBa','nABAn','nBAAn','annaa'],
 6:['.aAa.','aABBa','nABAn','nBAAn','nAAnn','annaa']
}
function bootShape(cx,sole,side,kind,q,back){
 if(side){
  // Forward foot extends horizontally; raised foot draws shorter toe silhouette.
  const rs=kind==='run'&&q>=2||kind==='walk'&&q>=4&&q<=6?
   ['.dKd..','dKKKkd','dKvkdd','.dddd.']:['.dKd..','dKKKkd','dvvKkd','.dddd.']
  return part(cx-3,sole-3,rs)
 }
 return part(cx-2,sole-3,back?['.dKd.','dKkkd','dkkkd','.ddd.']:['.dKd.','dKKkd','dvvkd','.ddd.'])
}
export function gaitPose(d,kind,i){
 if(d==='left'){
  const p=gaitPose('right',kind,i);return {...p,maps:Object.fromEntries(Object.entries(p.maps).map(([k,v])=>[k,flip(v)])),
   joints:Object.fromEntries(Object.entries(p.joints).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]])),
   contacts:p.contacts.map(c=>({...c,sole:[31-c.sole[0],c.sole[1]]}))}
 }
 const p=neutralMaps(d),j=restJoints(d),b=bob[kind][i],side=d==='right',half=timing[kind].length/2,contacts=[]
 const lean=side&&kind==='run'?1:0
 for(const n of ['Head','Hair','Neck','Torso'])p.maps[n]=shift(p.maps[n],lean,b)
 for(const id of ['hips','torso','neck','head']){j[id][1]+=b;if(id!=='hips')j[id][0]+=lean}
 for(const s of ['Far','Near']){
  const near=s==='Near',id=s.toLowerCase(),q=(i+(near?0:half))%timing[kind].length
  let pants,boot,upper,forearm,hand,hip,knee,ankle,shoulder,elbow,wrist,sole
  const hipY=20+b
  if(side){
   const depth=near?0:-1,offset=near?0:2,table=sideLeg[kind][q],start=hipY+depth
   pants=rows(start,table.map(([cx,r])=>[cx+offset,r]));const cut=start+Math.max(2,Math.floor(table.length/2))
   hip=[14+offset,start];knee=[table[Math.floor(table.length/2)][0]+offset,cut]
   const bx=sideFoot[kind].x[q]+offset,by=sideFoot[kind].y[q]+depth
   boot=bootShape(bx,by,true,kind,q,false);sole=[bx-.5,by];ankle=[bx-1,by-2]
   // near-arm movement follows opposed leg while articulated shoulder mounts
   const a=sideArm[kind][q],ox=(near?0:4)+lean,oy=near?0:-1,sy=14+b+oy
   upper=rows(sy,a.s.map(([x,r])=>[x+ox,r]));forearm=rows((a.fy===undefined?sy+4:a.fy+b+oy),a.f.map(([x,r])=>[x+ox,r]))
   hand=part(a.h[0]+ox-2,a.h[1]+b+oy,['dpps.','dPPps','.dpsd','..dd.'])
   shoulder=[13+ox,sy];elbow=[a.j[0]+ox,a.j[1]+b+oy];wrist=[a.h[0]+ox,a.h[1]+b+oy+1]
  }else{
   const left=near===(d==='up'),cx=left?12:18,by=frontY[d][kind][q]
   let start=Math.min(hipY,by-4),len=Math.max(2,Math.min(7,by-2-start))
   const r=pantsRows[len-2]??pantsRows.at(-1),inward=left?1:-1
   // Bent swing knee slightly approaches center at passing/recovery. Support
   // stays on its projected track; the forward ankle is not a dangling stick.
   const tuck=(kind==='walk'?[5,6]:[4,5]).includes(q)?inward:0
   pants=rows(start,r.map((row,k)=>[cx+(k>=Math.floor(r.length/2)?tuck:0),row]))
   hip=[cx,start];knee=[cx+tuck,start+Math.max(1,Math.floor(r.length/2))]
   boot=bootShape(cx+tuck,by,false,kind,q,d==='up')
   ankle=[cx+tuck,by-2];sole=[cx+tuck,by]
   const armX=left?9:21,sy=14+b,hy=frontHands[d][kind][q]+b
   const lenSleeve=Math.max(3,Math.min(6,hy-sy-2)),r2=sleeveRows[lenSleeve]
   const outward=left?-1:1,drive=(kind==='run'?[0,2,3,5]:[0,4]).includes(q)?outward:0
   const wristX=armX+(kind==='run'&&[2,3].includes(q)?-outward:drive)
   upper=rows(sy,r2.map((r,i)=>[armX+(i>=2?drive:0),r]));elbow=[armX+drive,sy+r2.length-1]
   const fs=Math.max(1,hy-elbow[1]+1),r3=Array.from({length:fs},(_,n)=>[n===0?elbow[0]:wristX,n===0?'aAa.':'dPps'])
   forearm=rows(elbow[1],r3);hand=part(wristX-2,hy,['.dpps','dPpps','.dpsd','..dd.'])
   shoulder=[armX,sy];wrist=[wristX,hy+1]
  }
  const [thigh,shin]=split(pants,knee[1])
  const shadeRole=side?!near:(near===(d==='up')?false:true)
  const color=p=>shadeRole?shade(p):p
  for(const[n,m]of Object.entries({[s+' thigh']:thigh,[s+' shin']:shin,[s+' boot']:boot,[s+' upper sleeve']:upper,[s+' forearm']:forearm,[s+' hand']:hand}))p.maps[n]=color(m)
  Object.assign(j,{[id+'-thigh']:hip,[id+'-shin']:knee,[id+'-foot']:ankle,[id+'-upper-arm']:shoulder,[id+'-forearm']:elbow,[id+'-hand']:wrist})
  // Walk support first 3 phases; run landing/compression before aerial frame.
  if(q<(kind==='walk'?4:2))contacts.push({role:id,phase:q,sole})
 }
 return {...p,joints:j,contacts,bob:b,phase:phases[kind][i]}
}
export function drawSteps(assetId,layerId,points,frame){
 const steps=[]
 for(let y=0;y<H;y++)for(let x=0;x<W;){const c=points.get(y*W+x);if(!c){x++;continue}let end=x+1;while(end<W&&points.get(y*W+end)===c)end++
 steps.push({tool:'draw.stroke',args:{assetId,layerId,frame,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[c]}});x=end}
 return steps
}
