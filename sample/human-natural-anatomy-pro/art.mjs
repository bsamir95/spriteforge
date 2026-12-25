// All shapes are original native horizontal pixel runs, not scaled photos or vector strokes.
// Coordinates are native 32px world pixels, with common ground anchor [16,29].
export const palette={d:'#322a35',h:'#503a3b',b:'#795042',c:'#ad7853',C:'#c08a60',s:'#b9795e',p:'#dfaa7c',P:'#f0c597',q:'#8c5348',g:'#29463e',m:'#3f6b58',l:'#578568',L:'#77a17a',w:'#31444f',e:'#485965',f:'#677785',B:'#28313d',k:'#654938',K:'#8f6548',v:'#b08b63',y:'#d4a86b'}
export const dirs=['down','left','right','up'];
const part=(x,y,...rows)=>({x,y,rows});
function mirrorShape(p){const n=Math.max(...p.rows.map(x=>x.length));return {x:32-p.x-n,y:p.y,rows:p.rows.map(x=>x.padEnd(n,'.').split('').reverse().join(''))}}
const down={
 Head:part(11,5,'..dddddd..','.dppppppd.','dpppppppsd','dPPPPPPpsd','dPPdPPdpsd','dPPPPpppsd','.dPpPpssd.','..dppssd..','...dddd...'),
 Hair:part(11,4,'..dddddd..','.dhccbbhd.','dhCccbcbhd','dccbhbbbhd','dhhbb..hhd','dh.......d'),
 Neck:part(14,12,'dpsd','dssd'),
 Torso:part(11,12,'...g..g...','..llwwmm..','.dlLlllmgd','dlLllmmmgd','dllmlmmmgd','dlmlmmmgd.','.dmmmmmgd.','.dmmmmmgd.','.dhKbbhgd.','..dddddd..'),
 'Far sleeve':part(8,14,'..dl.','.dlml','dlLml','dmlmd','.dmmd','.dgd.'),
 'Near sleeve':part(19,14,'.mg..','mmmgd','mmlgd','dmmgd','.dmgd','.dgd.'),
 'Far hand':part(8,19,'.dmd.','.dppd','dPpsd','dPpsd','.dssd'),
 'Near hand':part(20,19,'.dgd.','.dpsd','.dpsd','.dpsd','.dssd'),
 'Far leg':part(11,20,'dffed','dffed','dfeed','dfeed','.deed','.deed','.ddd.'),
 'Near leg':part(16,20,'dfeed','dfeed','dfeed','deeed','deeBd','deBd.','.ddd.'),
 'Far boot':part(10,25,'.ddd.','dKkbd','dvvKd','dhhhd','.ddd.'),
 'Near boot':part(17,25,'.ddd.','dKkbd','dKkkd','dhhhd','.ddd.'),
};
// Rear head narrows at the nape; rear shoulders read as a single mass, not individual tubes.
const up={
 Head:part(11,5,'.dddddddd.','dhhhhhhhhd','dhbbbbbbhd','dhbbbcbhhd','dhbbbhbhhd','dhbhhhbhhd','.dhhhhhhd.','..dhbbhd..','...dssd...'),
 Hair:part(11,4,'..dddddd..','.dhccbbhd.','dhCccbcbhd','dccbbhbbhd','dhbbhbbhhd','dhbbbhbhhd','.dhbhhhhd.','..dhhhhd..'),
 Neck:part(14,12,'dpsd','dssd'),
 Torso:part(11,12,'...g..g...','..llmmmmd.','.dlLlllmgd','dlLllmmmgd','dllmlmmmgd','dlmlmmmgd.','.dmmmmmgd.','.dmmmmmgd.','.dhKbbhgd.','..dddddd..'),
 'Far sleeve':part(19,14,'.mg..','mmmgd','mmlgd','dmmgd','.dmgd','.dgd.'),
 'Near sleeve':part(8,14,'..dl.','.dlml','dlLml','dmlmd','.dmmd','.dgd.'),
 'Far hand':part(20,19,'.dgd.','.dpsd','.dpsd','.dpsd','.dssd'),
 'Near hand':part(8,19,'.dmd.','.dppd','dPpsd','dPpsd','.dssd'),
 'Far leg':part(16,20,'dfeed','dfeed','dfeed','deeed','deeBd','deBd.','.ddd.'),
 'Near leg':part(11,20,'dffed','dffed','dfeed','dfeed','.deed','.deed','.ddd.'),
 'Far boot':part(17,25,'.ddd.','dkKkd','dkKkd','dhhhd','.ddd.'),
 'Near boot':part(10,25,'.ddd.','dkKkd','dkKkd','dhhhd','.ddd.'),
};
// Profile skull is oval, not a narrow jaw and a long protruding nose. Neck follows
// the base of the skull over the upper-back, shoulders and hips, not the nose.
const right={
 Head:part(11,5,'..dddddd..','.dhpppppsd','dhppPPppsd','dhppPPppsd','dhpPppdpdd','dhpPpppppsd','.dhpppssd.','..dhpssd..','...dddd...'),
 Hair:part(11,4,'..dddddd..','.dhccbbhd.','dhCccbcbhd','dccbbh.bhd','dhhbbb....','dhhhb.....','.dhh......'),
 Neck:part(14,12,'dpsd','dssd'),
 Torso:part(11,12,'...g..g..','..dllmd..','.dlLllmgd','dlLllmmgd','dlmlmmmgd','dmmmmlmgd','dmmmmmmgd','.dmmmmmmd','dhdKKbggd','.ddddddd.'),
 'Far sleeve':part(17,14,'.ddd.','dmmgd','dmmgd','dmggd','.dgd.','.ddd.'),
 'Near sleeve':part(12,14,'.lll.','dlLmm','dlLmd','dlmmd','dmlmd','.dmd.'),
 'Far hand':part(17,19,'.dgd.','.dpsd','.dpsd','.dssd'),
 'Near hand':part(12,19,'.dmd.','dPPsd','dPpsd','dppsd','.dssd'),
 'Far leg':part(15,20,'.dddd.','deeBdd','deeeBd','deeeBd','.deBd.','.deBd.','.dddd.'),
 'Near leg':part(12,20,'.dddd.','dffeed','dffeed','dfeed.','dfeed.','.deed.','.ddd..'),
 'Far boot':part(15,24,'.ddd.','dKkbd','dkkhkd','dhhhhd','.dddd.'),
 'Near boot':part(12,25,'.ddd..','dKkbd.','dvvKkd','dhhhhd','.dddd.'),
};
const left=Object.fromEntries(Object.entries(right).map(([k,v])=>[k,mirrorShape(v)]));
export const neutral={down,left,right,up};
export const orders={down:['Far leg','Far boot','Near leg','Near boot','Far sleeve','Far hand','Torso','Neck','Head','Hair','Near sleeve','Near hand'],up:['Far leg','Far boot','Near leg','Near boot','Far sleeve','Far hand','Near sleeve','Near hand','Torso','Neck','Head','Hair'],right:['Far leg','Far boot','Far sleeve','Far hand','Near leg','Near boot','Torso','Neck','Head','Hair','Near sleeve','Near hand'],left:['Far leg','Far boot','Far sleeve','Far hand','Near leg','Near boot','Torso','Neck','Head','Hair','Near sleeve','Near hand']};
export function shapePixels(p){const cells=new Map;for(let j=0;j<p.rows.length;j++)for(let i=0;i<p.rows[j].length;i++){const glyph=p.rows[j][i];if(glyph==='.')continue;const x=p.x+i,y=p.y+j;if(!palette[glyph]||x<0||x>=32||y<0||y>=32)throw new Error(`bad glyph ${glyph} @ ${x},${y}`);cells.set(y*32+x,glyph)}return cells}
export function maps(dir){return Object.fromEntries(Object.entries(neutral[dir]).map(([k,p])=>[k,shapePixels(p)]))}
export function drawSteps(assetId,layerId,points,frame){const steps=[];for(let y=0;y<32;y++)for(let x=0;x<32;){const glyph=points.get(y*32+x);if(!glyph){x++;continue}let end=x+1;while(end<32&&points.get(y*32+end)===glyph)end++;steps.push({tool:'draw.stroke',args:{assetId,layerId,...(frame===undefined?{}:{frame}),kind:'pencil',points:[[x,y],[end-1,y]],color:palette[glyph]}});x=end}return steps}

export const frameMs=83;
export const worldSpeed=24;
export const phases=['Contact A','Down A','Passing A','Swing B','Contact B','Down B','Passing B','Swing A'];
const BOB=[0,1,-1,0,0,1,-1,0];
const sideFootX=[20,18,16,14,12,14,17,19];
const sideSoleY=[29,29,29,29,27,26,27,28];
// Explicit authored row center + cluster shape per pose. These are integer-native
// key drawing guides, not geometric line rasterization or synthesized rotations.
const sidePants=[
 [[14,'dddd'],[14,'dffed'],[15,'dffed'],[16,'dfeed'],[17,'dfeed'],[18,'deed'],[19,'deed'],[19,'ddd']],
 [[14,'dddd'],[15,'dffed'],[15,'dffed'],[16,'dfeed'],[17,'deed'],[18,'deed'],[18,'ddd']],
 [[14,'dddd'],[14,'dffed'],[15,'dffed'],[15,'dfeed'],[15,'dfeed'],[16,'deed'],[16,'deed'],[16,'ddd']],
 [[14,'dddd'],[14,'dffed'],[13,'dfeed'],[13,'dfeed'],[14,'deed'],[14,'deed'],[14,'ddd']],
 [[14,'dddd'],[14,'dffed'],[13,'dfeed'],[12,'deed'],[12,'deed'],[12,'ddd']],
 [[14,'dddd'],[14,'dffed'],[13,'dfeed'],[14,'deed'],[14,'ddd']],
 [[14,'dddd'],[15,'dffed'],[16,'dffed'],[17,'dfeed'],[17,'deed'],[17,'deed'],[17,'ddd']],
 [[14,'dddd'],[15,'dffed'],[16,'dffed'],[17,'dfeed'],[18,'dfeed'],[19,'deed'],[19,'ddd']]
];
const sideSleeves=[
 ['...lll...','..dlLmm..','..dLmd...','.dLmd....','.dmmd....','.dmd.....'],
 ['...lll...','..dlLmm..','..dLmd...','..dLmd...','.dmmd....','.dmd.....'],
 ['...lll...','..dlLmm..','..dLmd...','..dlmd...','..dmmd...','..dmd....'],
 ['...lll...','..dlLmm..','...dLmd..','...dlmd..','....dmmd.','....dmd..'],
 ['...lll...','...dlLmm.','....dLmd.','....dLmd.','.....dmmd','.....dmd.'],
 ['...lll...','...dlLmm.','....dLmd.','....dlmd.','....dmmd.','....dmd..'],
 ['...lll...','..dlLmm..','..dLmd...','..dlmd...','..dmmd...','..dmd....'],
 ['...lll...','..dlLmm..','..dLmd...','.dLmd....','.dmmd....','.dmd.....']
];
const sideHandOffset=[1,1,2,4,5,4,2,1];
const sideHandRise=[0,0,0,-1,-1,-1,0,0];
const frontSoles={down:[29,27,25,25,25,26,27,28],up:[25,27,29,29,28,27,26,25]};
// Projected leg cases are deliberately chosen per authored phase. Length does
// not rescale a texture: these are separately drawn native silhouettes.
const frontPants={
 down:[['dffed','dffed','dfeed','dfeed','.deed','.deed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','dfeed','.ddd.'],['dffed','dfeed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','dffed','dfeed','.deed','.ddd.'],['dffed','dffed','dfeed','dfeed','.deed','.ddd.']],
 up:[['dffed','dfeed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','dffed','dffed','dfeed','dfeed','.deed','.deed','.ddd.'],['dffed','dffed','dfeed','dfeed','.deed','.deed','.ddd.'],['dffed','dffed','dfeed','dfeed','.deed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','dfeed','.deed','.ddd.'],['dffed','.ddd.']]
};
const frontCuffs={down:[17,18,19,19,20,19,18,17],up:[20,19,18,17,17,18,19,19]};
const frontArmRows={4:['.dll.','dlLmd','dmlmd','.dmd.'],5:['.dll.','dlLmd','dmlmd','.dmmd','.dmd.'],6:['.dll.','dlLmd','dlLmd','dmlmd','.dmmd','.dmd.'],7:['.dll.','dlLmd','dlLmd','dmlmd','dmlmd','.dmmd','.dmd.'],8:['.dll.','dlLmd','dlLmd','dmlmd','dmlmd','dmmd','.dmmd','.dmd.']};
function translate(p,dx=0,dy=0){return {...p,x:p.x+dx,y:p.y+dy}}
function shadeFar(p){return {...p,rows:p.rows.map(r=>r.replace(/[fLlPvK]/g,c=>({f:'e',L:'l',l:'m',P:'p',v:'K',K:'k'})[c]))}}
function shiftedRows(y,rows){const pts=new Map;for(const[j,[center,row]]of rows.entries()){const x=center-Math.floor(row.length/2);for(const[i,c]of [...row].entries()){if(c!=='.')pts.set((y+j)*32+x+i,c)}}return pts}
function splitPart(points,cut){return [new Map([...points].filter(([k])=>Math.floor(k/32)<cut)),new Map([...points].filter(([k])=>Math.floor(k/32)>=cut))]}
function flipPoints(points){return new Map([...points].map(([k,v])=>[(Math.floor(k/32))*32+31-k%32,v]))}
const roleLayers={'Torso':'torso','Neck':'neck','Head':'head','Hair':'head'};
for(const s of ['Far','Near'])for(const [name,id]of [['thigh','thigh'],['shin','shin'],['boot','foot'],['upper sleeve','upper-arm'],['forearm','forearm'],['hand','hand']])roleLayers[s+' '+name]=s.toLowerCase()+'-'+id;
export const bindings=roleLayers;
export function expandedOrder(dir){return orders[dir].flatMap(n=>n.endsWith(' leg')?[n.replace(' leg',' thigh'),n.replace(' leg',' shin')]:n.endsWith(' sleeve')?[n.replace(' sleeve',' upper sleeve'),n.replace(' sleeve',' forearm')]:[n])}
export const parents={root:null,hips:'root',torso:'hips',neck:'torso',head:'neck','far-thigh':'hips','far-shin':'far-thigh','far-foot':'far-shin','near-thigh':'hips','near-shin':'near-thigh','near-foot':'near-shin','far-upper-arm':'torso','far-forearm':'far-upper-arm','far-hand':'far-forearm','near-upper-arm':'torso','near-forearm':'near-upper-arm','near-hand':'near-forearm'};
// All 4 stand guides correspond to the drawn joints (native support anchor is 16,29).
export function restJoints(dir){const side=dir==='right'||dir==='left';if(dir==='left'){const j=restJoints('right');return Object.fromEntries(Object.entries(j).map(([id,[x,y]])=>[id,[id==='root'?16:31-x,y]]))}
 const j={root:[16,29],hips:side?[15,20]:[16,20],torso:side?[15,15]:[16,15],neck:[15,13],head:[15,9]};
 for(const s of ['far','near']){const n=s==='near',x=side?(n?14:17):(dir==='up'?(n?13:19):(n?19:13)),a=side?(n?14:18):(dir==='up'?(n?10:21):(n?21:10));Object.assign(j,{[s+'-thigh']:[x,20],[s+'-shin']:[x,23],[s+'-foot']:[side?(n?14:17):x,side&&!n?26:27],[s+'-upper-arm']:[a,15],[s+'-forearm']:[a,18],[s+'-hand']:[a,22]})}
 return j}
export function neutralPose(dir){const raw=maps(dir),j=restJoints(dir),out={};for(const [name,points] of Object.entries(raw)){if(name.endsWith(' leg')){const s=name.split(' ')[0],cut=j[s.toLowerCase()+'-shin'][1],[a,b]=splitPart(points,cut);out[s+' thigh']=a;out[s+' shin']=b}else if(name.endsWith(' sleeve')){const s=name.split(' ')[0],cut=j[s.toLowerCase()+'-forearm'][1],[a,b]=splitPart(points,cut);out[s+' upper sleeve']=a;out[s+' forearm']=b}else out[name]=points}return {maps:out,joints:j,order:expandedOrder(dir),contacts:[]}}
export function walkPose(dir,index){if(dir==='left'){const r=walkPose('right',index);return {...r,maps:Object.fromEntries(Object.entries(r.maps).map(([k,p])=>[k,flipPoints(p)])),joints:Object.fromEntries(Object.entries(r.joints).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]])),contacts:r.contacts.map(c=>({...c,sole:[31-c.sole[0],c.sole[1]]}))}}
 const d=neutral[dir],bob=BOB[index],side=dir==='right',j=restJoints(dir),out={},contacts=[];for(const n of ['Torso','Neck','Head','Hair'])out[n]=shapePixels(translate(d[n],0,bob));for(const n of ['hips','torso','neck','head'])j[n][1]+=bob;
 for(const s of ['Far','Near']){const n=s==='Near',id=s.toLowerCase(),q=(index+(n?0:4))%8;let pants,boot,sleeve,hand,knee,ankle,elbow,handJoint,sole,hip;const hipY=20+bob;
  if(side){const depth=n?0:-1,offset=n?0:1;const legRows=sidePants[q].map(([x,r])=>[x+offset,n?r:r.replaceAll('f','e').replaceAll('e','B')]);pants=shiftedRows(hipY+depth,legRows);knee=[sidePants[q][Math.floor(legRows.length/2)][0]+offset,hipY+depth+Math.floor(legRows.length/2)];const bx=sideFootX[q]+offset,by=sideSoleY[q]+depth;const rows=q===4?['.ddd..','dKkd..','dkkhdd','.dhhhd','..ddd.']:q===5||q===6?['.ddd..','dKkbd.','dkkhdd','.dhhhd','.ddd..']:['.ddd..','dKkbd.','dvvKkd','dhhhhd','.dddd.'];const b=part(bx-3,by-4,...rows);boot=shapePixels(n?b:shadeFar(b));ankle=[bx-1,by-2];sole=[bx-.5,by];hip=[14+offset,hipY+depth];const sx=n?10:13,sy=14+bob;const arm=part(sx,sy,...sideSleeves[q]);sleeve=shapePixels(n?arm:shadeFar(arm));const hx=sx+sideHandOffset[q],hy=19+bob+sideHandRise[q];const h=part(hx,hy,'.dmd.','dPPsd','dPpsd','.dssd');hand=shapePixels(n?h:shadeFar(h));elbow=[sx+(q===0||q===7?2:q===4||q===5?5:3),sy+3];handJoint=[hx+2,hy+2];j[id+'-upper-arm']=[sx+4,sy+1];
  }else{const nearOnLeft=dir==='up',left=n===nearOnLeft,x=left?11:16,legRows=frontPants[dir][q],y=hipY;const p=part(x,y,...legRows);pants=shapePixels(left?p:shadeFar(p));const by=frontSoles[dir][q],bx=left?10:17;const b=part(bx,by-4,...(dir==='up'?['.ddd.','dkKkd','dkKkd','dhhhd','.ddd.']:['.ddd.','dKkbd','dvvKd','dhhhd','.ddd.']));boot=shapePixels(left?b:shadeFar(b));hip=[x+2,y];knee=[x+2,y+Math.max(1,Math.floor(legRows.length/2))];ankle=[bx+2,by-2];sole=[bx+2,by];const ax=left?8:20,sy=14+bob,hy=frontCuffs[dir][q]+bob,len=Math.max(4,Math.min(8,hy-sy+1));const a=part(ax,sy,...frontArmRows[len]);sleeve=shapePixels(left?a:shadeFar(a));const h=part(ax+(left?0:1),hy,'.dm.','dPpd','dPsd','.ds.');hand=shapePixels(left?h:shadeFar(h));elbow=[ax+2,sy+Math.floor(len/2)];handJoint=[ax+2,hy+2];j[id+'-upper-arm']=[ax+2,sy+1];}
  const [thigh,shin]=splitPart(pants,knee[1]),[upper,forearm]=splitPart(sleeve,elbow[1]);Object.assign(out,{[s+' thigh']:thigh,[s+' shin']:shin,[s+' boot']:boot,[s+' upper sleeve']:upper,[s+' forearm']:forearm,[s+' hand']:hand});Object.assign(j,{[id+'-thigh']:hip,[id+'-shin']:knee,[id+'-foot']:ankle,[id+'-forearm']:elbow,[id+'-hand']:handJoint});if(q<=2)contacts.push({role:id,phase:q,sole});
 }
 return {maps:out,joints:j,order:expandedOrder(dir),contacts,bob,phase:phases[index]}
}
