// Native V5: hand-authored shape rows + a bounded 32px projected pose recipe.
// Artwork is original. The older worker remains an independent asset.
import {stance as v4Stance,dirs,phases,contactSpecs,vectors,speed} from '../character-motion-foundation-pro/phase-recipe.mjs'
export {dirs,phases,contactSpecs,vectors,speed}
const snap=x=>Math.round(x+1e-8)
const mirror=([x,y,rows])=>[32-x-Math.max(...rows.map(s=>s.length)),y,rows.map(s=>s.padEnd(Math.max(...rows.map(s=>s.length)),'.').split('').reverse().join(''))]
// Head/hat narrowed by ~2 pixels and face shortened one row. Torso stays
// recognisably green, with collar and a single lower hem, not a second thick belt.
const down={
 Face:[12,7,['.dddddd.','dppqppkd','dppppppd','dpdpdpbd','.dpppbd.','..dkkd..','...dd...']],
 Hair:[11,6,['..hhhhhh..','.dhbbbbhd.','dhbbhbbhhd','.h......h.']],
 Hood:[10,3,['....ddd....','...dbkhd...','..dbkbbhd..','.dbbbbbhhhd','dbbkkbbhhhhd','.dddddddddd.']],
 Tunic:[10,12,['...dddddd...','..dlvplmgd..','.dllllllmmgd','.dmlllllmmgd','..dmmmmsgd..','..dmmymmgd..','...dddddd...']],
 Backpack:[17,13,['.h...','..h..','...hd','..dbd','..dhd','...d.']]
}
const up={
 Face:[12,7,['.dddddd.','dhbbbbhd','dhbbhhhd','dhbhhhhd','.dhhhhd.','..dhhd..','...dd...']],
 Hair:[11,6,['..hhhhhh..','.dhbbhhhd.','dhbbhhhhhd','.dhhhhhhd.','..dhhhhd..','...dddd...']],
 Hood:[10,3,['....ddd....','...dbbhd...','..dbkkbhhd.','.dbbbbhhhhd','dbbbbbbhhhhd','.dddddddddd.']],
 Tunic:[10,12,['...dddddd...','..dlvllmgd..','.dllllllmmgd','.dmlllllmmgd','..dmmmmsgd..','..dmmmmmmd..','...dddddd...']],
 Backpack:[12,13,['..ddd.','.dhkhd','dhbbhd','dhhhhd','.dddd.']]
}
const right={
 Face:[12,7,['..dddddd..','.dhpppkd..','dhbpppkd..','dhbpdpdd..','dhbpppppd.','.dhpkdd...','..dddd....']],
 Hair:[12,6,['..hhhhh...','.dhbbhhd..','dhbbhhh...','.dhb......','.dh.......']],
 Hood:[10,3,['....ddd....','...dbbhd...','..dbkkhhd..','.dbbbbhhhd.','dbbkkbbhhhdd','.dddddddddd.']],
 Tunic:[11,12,['...dddd....','..dlvpmgd..','.dmllllmgd.','.dmllmmmmgd','..dmmmmsgd.','..dmmymmgd.','...dddddd..']],
 Backpack:[9,13,['.dd.','dhkd','dhbd','dhhd','.dd.']]
}
const left=Object.fromEntries(Object.entries(right).map(([k,v])=>[k,mirror(v)]))
const fixed={down,up,right,left}
export const coords={
 down:{head:[16,11],torso:[16,14],far:{hip:[13,17],knee:[13,22],ankle:[13,27],shoulder:[12,14],elbow:[11,18],hand:[11,21]},near:{hip:[19,17],knee:[19,22],ankle:[19,27],shoulder:[20,14],elbow:[21,18],hand:[21,21]}},
 up:{head:[16,11],torso:[16,14],far:{hip:[19,17],knee:[19,22],ankle:[19,27],shoulder:[20,14],elbow:[21,18],hand:[21,21]},near:{hip:[13,17],knee:[13,22],ankle:[13,27],shoulder:[12,14],elbow:[11,18],hand:[11,21]}},
 right:{head:[16,11],torso:[16,14],far:{hip:[17,17],knee:[18,22],ankle:[19,26],shoulder:[18,14],elbow:[19,18],hand:[20,20]},near:{hip:[15,17],knee:[15,22],ankle:[14,27],shoulder:[14,14],elbow:[13,18],hand:[13,21]}},
 left:{head:[15,11],torso:[15,14],far:{hip:[14,17],knee:[13,22],ankle:[12,26],shoulder:[13,14],elbow:[12,18],hand:[11,20]},near:{hip:[16,17],knee:[16,22],ankle:[17,27],shoulder:[17,14],elbow:[18,18],hand:[18,21]}}
}
export function stance(d,tag,pos,variant='B'){
 const c=coords[d],side=d==='left'||d==='right',dir=d==='left'?-1:1
 const bob=tag==='idle'?[0,0,-1,0][pos]:tag==='walk'?[0,1,-1,0,0,1,-1,0][pos]:tag==='run'?[0,-1,-2,0,0,-1,-2,0][pos]:[0,0,-1,-1,0,0][pos]
 // Candidate A leaves the pelvis 1px lower to compare readable leg lengths,
 // without modifying foot endpoints or movement speed.
 const pelvis=variant==='A'?18:17,hipOffset=pelvis-17
 const pose={head:[c.head[0],c.head[1]+bob],torso:[c.torso[0],c.torso[1]+bob],hips:[c.torso[0],pelvis+bob],bob,tag,position:pos,variant}
 for(const s of ['far','near']){
  const near=s==='near',sc=c[s],q=(pos+(near?0:4))%8
  const hip=[sc.hip[0],pelvis+bob],shoulder=[sc.shoulder[0],sc.shoulder[1]+bob]
  let ankle=[...sc.ankle],knee=[sc.knee[0],sc.knee[1]+hipOffset*.5],hand=[sc.hand[0],sc.hand[1]+bob],elbow=[sc.elbow[0],sc.elbow[1]+bob]
  if(tag==='walk'){
   if(side){
    const footX=[20,17.72,15.44,13.16,12.8,13.2,15.9,19.3][q]
    ankle=[d==='right'?footX:31-footX, (near?27:26)+[0,0,0,0,-1,-2,-2,-1][q]]
    knee=[(hip[0]+ankle[0])/2+dir*[.3,.9,.15,.35,1.1,1.7,1.5,.6][q],(hip[1]+ankle[1])/2+[0,.3,0,0,-.5,-.6,-.3,0][q]]
    const bend=[-2.1,-1.4,-.1,1.1,2.3,1.5,.1,-1.3][q]
    hand=[shoulder[0]+dir*bend,shoulder[1]+[6,6,6,5.8,5.9,5.7,6,6][q]]
    elbow=[(shoulder[0]+hand[0])/2-dir*.65,(shoulder[1]+hand[1])/2+.3]
   }else{
    const yy=d==='down'?[28,25.72,23.44,23.8,23.9,23.1,24.2,26.4]:[23,25.28,27.56,27.7,27.7,27.1,27,24.2]
    ankle=[sc.ankle[0],yy[q]]
    const inward=Math.sign(c.torso[0]-hip[0])
    knee=[hip[0]+inward*[0,.2,.3,.5,.35,.65,.45,.15][q],(hip[1]+ankle[1])/2]
    const arm=d==='down'?[19.5,20,20.5,21.5,21.5,21,20.5,20]:[21.5,21,20.5,20,19.5,20,20.5,21.5]
    const sign=Math.sign(sc.hand[0]-c.torso[0])
    hand=[sc.hand[0]+sign*[0,.1,0,-.15,0,.1,0,-.15][q],arm[q]+bob]
    elbow=[sc.elbow[0]-sign*.3,(shoulder[1]+hand[1])/2]
   }
  }else if(tag==='run'){
   const step=2
   if(side){
    const xx=[20,20-step,20-2*step,20-3*step,12.4,12.9,16.4,19.1][q]
    ankle=[dir===1?xx:31-xx,(near?27:26)+[0,0,0,-1,-2,-3,-3,-1][q]]
    knee=[(hip[0]+ankle[0])/2+dir*[.3,1,.2,.7,1.2,1.8,1.5,.8][q],(hip[1]+ankle[1])/2]
    const arm=[-3,-2,0,2,3,2,0,-2][q]
    hand=[shoulder[0]+dir*arm,shoulder[1]+[5,5,5,5,4,4,5,5][q]]
    elbow=[(shoulder[0]+hand[0])/2-dir*1.2,(shoulder[1]+hand[1])/2]
   }else{
    const yy=d==='down'?[28,26,24,24,22.9,22.2,25,27]:[23,25,27,27.5,27.3,26.8,25.9,23.1]
    ankle=[sc.ankle[0],yy[q]]
    knee=[hip[0]+Math.sign(c.torso[0]-hip[0])*[0,.2,.3,.5,.7,.5,.25,0][q],(hip[1]+ankle[1])/2]
    const arm=d==='down'?[18.5,19.5,21,22,22,21,19.5,18.5]:[22,21,19.5,18.5,18.5,19.5,21,22]
    hand=[sc.hand[0],arm[q]+bob];elbow=[sc.elbow[0],(shoulder[1]+hand[1])/2]
   }
  }else if(tag==='water'){
   if(side){
    if(near){hand=[(dir===1?20:11)+dir*[0,1,2,2,1,0][pos],19+[0,-1,-2,-2,-1,0][pos]];elbow=[shoulder[0]+dir*2,16.5+bob]}
    else{hand=[sc.hand[0]+dir,20+bob];elbow=[(shoulder[0]+hand[0])/2,17+bob]}
   }else{
    if(near){hand=[d==='down'?19:12,19+[0,-1,-2,-2,-1,0][pos]];elbow=[d==='down'?20:11,17+bob]}
    else{hand=[sc.hand[0],21+bob];elbow=[sc.elbow[0],18+bob]}
   }
  }
  pose[s]={hip,knee,ankle,shoulder,elbow,hand,phase:q,planted:tag==='walk'&&q<=(side?3:2)}
 }
 return pose
}
function rowsAt(rows,x,y){const result=new Map;for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const k=rows[j][i];if(k!=='.'&&x+i>=0&&x+i<32&&y+j>=0&&y+j<32)result.set((y+j)*32+x+i,k)}return result}
function nearestPoint(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy;const t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)):0;const center=[a[0]+dx*t,a[1]+dy*t];return {distance:Math.hypot(p[0]-center[0],p[1]-center[1]),t,center}}
function limb(a,b,c,near,kind,d){
 const cells=new Map,parts=[new Map,new Map],isArm=kind==='arm',P=[a,b,c].map(v=>v.map(snap))
 const r=isArm?[1.6,1.45,1.2]:[2,1.65,1.4]
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const f=nearestPoint([x,y],P[0],P[1]),g=nearestPoint([x,y],P[1],P[2])
  const a1=f.distance-(r[0]+(r[1]-r[0])*f.t),a2=g.distance-(r[1]+(r[2]-r[1])*g.t)
  if(Math.min(a1,a2)>.16)continue
  const i=a2<a1?1:0,F=i?g:f;cells.set(y*32+x,{i,F})
 }
 for(const [idx,v]of cells){
  const x=idx%32,y=Math.floor(idx/32),edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!cells.has((y+dy)*32+x+dx))
  const sideLit=d==='left'?x>v.F.center[0]:x<v.F.center[0]
  let col='d'
  if(!edge){
   if(isArm){
    if(v.i&&v.F.t>.4)col=near?(sideLit?'p':'k'):(sideLit?'k':'b')
    else col=near?(sideLit?'l':'m'):(sideLit?'m':'g')
   }else col=near?(sideLit?'f':'e'):(sideLit?'e':'s')
  }
  // Continuous trouser highlight at the knee on near-facing side; no
  // independent black seam through the joint.
  if(!isArm&&near&&!edge&&v.i===0&&v.F.t>.65) col='f'
  parts[v.i].set(idx,col)
 }
 return parts
}
function bootAt(ankle,near,d,q){
 const [x,y]=ankle.map(snap),h=near?'b':'h',k=near?'k':'b'
 if(d==='right'||d==='left'){
  const rows=q===4?['.dd...','d'+k+h+'d..','.'+h+'hhdd','.ddddd']:q===5||q===6?['.dd...','d'+k+h+'dd.','d'+h+'hhbd','.ddddd']:['.ddd..','d'+k+h+'hd.','d'+h+'hhbd','.ddddd']
  return d==='left'?rowsAt(rows.map(r=>r.split('').reverse().join('')),x-3,y-1):rowsAt(rows,x-2,y-1)
 }
 return rowsAt(['.ddd.','d'+k+h+'hd','d'+k+h+'bd','.dddd'],x-2,y-1)
}
function handAt(hand,near){const [x,y]=hand.map(snap);return rowsAt(['.d.','d'+(near?'p':'k')+'d','.d.'],x-1,y-1)}
function canAt(hand,d,pos){const [x,y]=hand.map(snap),tilt=pos===2||pos===3
 const rows=tilt?['.ddd.....','.d.td....','dttedd...','dtefddd..','dttfedddd','dfeggd.dd','.ddddd...']:['.ddd.....','.d.td..dd','dttedd.dd','dtefdddd.','dttfed...','dfeggd...','.ddddd...']
 return (d==='left'||d==='up')?rowsAt(rows.map(r=>r.split('').reverse().join('')),x-6,y-1):rowsAt(rows,x-2,y-1)
}
export function drawMaps(d,pose){
 const m={}
 for(const s of ['far','near']){
  const p=pose[s],near=s==='near',pre=s[0].toUpperCase()+s.slice(1)+' '
  const [thigh,shin]=limb(p.hip,p.knee,p.ankle,near,'leg',d),[sleeve,forearm]=limb(p.shoulder,p.elbow,p.hand,near,'arm',d)
  Object.assign(m,{[pre+'thigh']:thigh,[pre+'shin']:shin,[pre+'boot']:bootAt(p.ankle,near,d,p.phase),[pre+'upper sleeve']:sleeve,[pre+'forearm']:forearm,[pre+'glove']:handAt(p.hand,near)})
 }
 for(const [name,[x,y,rows]]of Object.entries(fixed[d]))m[name]=rowsAt(rows,x,y+pose.bob)
 if(pose.tag==='water')m['Watering can']=canAt(pose.near.hand,d,pose.position)
 else m['Watering can']=new Map()
 return m
}
export function drawSteps(assetId,index,layers,maps,palette){
 const steps=[]
 for(const [name,points]of Object.entries(maps)){
  const layerId=layers[name]
  steps.push({tool:'timeline.cel',args:{assetId,index,layerId,op:'clear'}})
  for(let y=0;y<32;y++)for(let x=0;x<32;){
   const col=points.get(y*32+x);if(!col){x++;continue}
   let end=x+1;while(end<32&&points.get(y*32+end)===col)end++
   steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[col]}})
   x=end
  }
 }
 return steps
}
