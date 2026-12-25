// Independent 1:1 native pixel clusters. Profiles declare authored row widths,
// landmark coordinates and head artwork; no resizing prior characters.
export const W=32,H=32,ground=[16,29],dirs=['down','left','right','up'];
export const palette={d:'#35333a',e:'#46404b',h:'#543837',b:'#78503a',B:'#996743',c:'#bc8758',C:'#cd9e69',s:'#a56c54',p:'#d6a17a',P:'#edc598',q:'#b37b5f',u:'#ece1c3',g:'#2f4a48',m:'#466c5e',l:'#66917a',L:'#91ac87',t:'#52616b',T:'#70818a',j:'#39464e',k:'#765443',K:'#a9764c',v:'#cb9860',z:'#584034'};
export const profiles=[
 {id:'stout',name:'Stout craftsperson',top:5,headW:11,shoulderY:16,neckY:14,hipY:23,armW:5,armReach:5,handW:4,neckW:4,sideFarDepth:1,sideShoulderOffset:1,thighBonus:1,legW:5,sideLegW:5,sideShinW:4,apronW:6,halfHip:3.5,halfShoulder:6.5,torsoRows:[7,11,13,13,12,12,11,11,9],sideTorsoRows:[6,8,10,10,10,9,9,8,7],armRows:[4,5,5,4],legRows:5,bootW:5,bootH:3,stride:1,ms:105,worldSpeed:1000/105,head:{
  down:['...ddddd...','..dBBBBBd..','.dbBccccbd.','dbbBCCbccbd','dbpppppppbd','dbPPppPPpbd','dpPdppdPpsd','dpPPpppPpsd','.dpqppqqsd.','..dhbbbhd..','...dhhhd...'],
  up:['...ddddd...','..dBBBBBd..','.dbBccccbd.','dbbBCCbccbd','dbBBbbbcbbd','dbbbbBbbbhd','dbbhbbbbhhd','dhbbhbbhhhd','.dhbbhbhhd.','..dhhhhhd..','...dsd.....'],
  right:['...ddddd...','..dbBccbd..','.dbBBccbd..','dbbbccbbhd.','dbbppppppsd','dhbpPPpppsd','dhbpPPdpsdd','dhbppppPPsd','.dhqpppqsdd','..dhbbbhhd.','...dhhhdd..']},hairRows:5,faceOffsetY:3,headJoint:10,shoulderOffsetY:3,
 },
 {id:'tall',name:'Tall fieldhand',top:2,headW:9,shoulderY:13,neckY:11,hipY:20,armW:4,armReach:6,handW:3,neckW:3,sideFarDepth:1,sideShoulderOffset:0,thighBonus:1,legW:4,sideLegW:5,sideShinW:4,apronW:4,halfHip:2.5,halfShoulder:4.5,torsoRows:[5,9,9,9,8,8,7,8,8,7],sideTorsoRows:[5,7,7,7,7,7,6,7,7,6],armRows:[3,4,4,3,3],legRows:8,bootW:5,bootH:4,stride:2,ms:100,worldSpeed:20,head:{
  down:['..ddddd..','.dhbbbbd.','dhbBBbbhd','dbppppphd','dPPppPPsd','dPdppdpsd','.dppPpsd.','.dpppssd.','..dpssd..','...ddd...'],
  up:['..ddddd..','.dhbbbbd.','dhbBBbbhd','dhbBbbhhd','dhbbhbhhd','dhbbhbhhd','.dhbhhhd.','.dhbhhhd.','..dhhhd..','...dsd...'],
  right:['..ddddd..','.dhbbbbd.','dhbBBbbhd','dhbppppsd','dhbpPppsd','dhbpPdpdd','dhbppPPsd','.dhpPpssd','..dhpssd.','...ddd...']},hairRows:5,faceOffsetY:3,headJoint:8,shoulderOffsetY:3,
 }
];
// The profiles use the same native body hierarchy; every part, including
// separate upper/lower limbs, can be edited and hidden without deleting others.
export const parents={root:null,hips:'root',torso:'hips',neck:'torso',head:'neck','far-thigh':'hips','far-shin':'far-thigh','far-foot':'far-shin','near-thigh':'hips','near-shin':'near-thigh','near-foot':'near-shin','far-upper-arm':'torso','far-forearm':'far-upper-arm','far-hand':'far-forearm','near-upper-arm':'torso','near-forearm':'near-upper-arm','near-hand':'near-forearm'};
export const bindings={Torso:'torso',Neck:'neck',Head:'head',Hair:'head','Work apron':'torso'};
for(const s of ['Far','Near'])for(const [n,id]of [['thigh','thigh'],['shin','shin'],['boot','foot'],['upper sleeve','upper-arm'],['forearm','forearm'],['hand','hand']])bindings[s+' '+n]=s.toLowerCase()+'-'+id;
const names=Object.keys(bindings);
const farLeg=['Far thigh','Far shin','Far boot'],nearLeg=['Near thigh','Near shin','Near boot'];const farArm=['Far upper sleeve','Far forearm','Far hand'],nearArm=['Near upper sleeve','Near forearm','Near hand'];
export const orders={down:[...farLeg,...nearLeg,...farArm,'Torso','Work apron','Neck','Head','Hair',...nearArm],up:[...farLeg,...nearLeg,...farArm,...nearArm,'Torso','Work apron','Neck','Head','Hair'],right:[...farLeg,...farArm,...nearLeg,'Torso','Work apron','Neck','Head','Hair',...nearArm],left:[...farLeg,...farArm,...nearLeg,'Torso','Work apron','Neck','Head','Hair',...nearArm]};
export const phases=['Contact A','Down A','Passing A','Swing B','Contact B','Down B','Passing B','Swing A'];
function add(m,x,y,c){if(c==='.')return;if(!Number.isInteger(x)||!Number.isInteger(y)||x<1||x>30||y<1||y>30||!palette[c])throw new Error(`Art pixel ${x},${y} ${c}`);m.set(y*W+x,c)}
function rows(a,x,y,r){for(const [j,line]of r.entries())for(const [i,c]of [...line].entries())add(a,x+i,y+j,c);return a}
function centered(m,cx,y,row){return rows(m,Math.floor(cx-(row.length-1)/2),y,[row])}
const edge=(inside,left='d',right='d')=>left+inside+right;
function cluster(w,y,kind,far,side=false,back=false){
 if(w===1)return kind==='boot'?'z':'d';if(w===2)return kind==='boot'?'zk':'dj';
 const ramp=kind==='arm'||kind==='shirt'?(far?['g','m','g']:['l','m','g']):kind==='leg'?(far?['j','t','j']:['T','t','j']):kind==='neck'||kind==='hand'?(far?['q','p','q']:['P','p','q']):['v','K','z'];
 let inner='';for(let i=0;i<w-2;i++)inner+=i<Math.ceil((w-2)*.4)?ramp[0]:i<Math.ceil((w-2)*.75)?ramp[1]:ramp[2];return edge(inner,kind==='neck'||kind==='hand'?'e':'d',far?'d':(back&&kind==='shirt'?'e':'d'));
}
function stampHead(p,dir,bob,maps){const r=p.head[dir],x=16-Math.floor(p.headW/2),head=maps.Head,hair=maps.Hair;
 // Crown and sideburns are independent authored hair pixels; remaining head
 // composition contains only its native face and silhouette shading.
 for(const[j,line]of r.entries())for(const[i,c]of [...line].entries()){
   const isHair=(j<p.hairRows-1||dir==='up'&&j<r.length-1)&&['h','b','B','c','C','d'].includes(c) || ['h','b','B','c','C'].includes(c)&&j>=p.hairRows-1;
   // Head base remains under hair where hair is removable. This is authored
   // native silhouette, not a flattened donor copy.
   if(isHair){add(hair,x+i,p.top+j+bob,c);if(c!=='d')add(head,x+i,p.top+j+bob, c==='h'?'q':'p')}
   else add(head,x+i,p.top+j+bob,c)
 }
}
function split(m,y){return [new Map([...m].filter(([k])=>Math.floor(k/W)<y)),new Map([...m].filter(([k])=>Math.floor(k/W)>=y))]}
const lerp=(a,b,t)=>a+(b-a)*t;
function segmentedRows(p,hip,ankle,bootTop,far,side,kneeBend){
 const cells=new Map,top=hip[1],last=Math.max(top+1,bootTop+1),len=last-top+1,kneeY=Math.min(last-1,top+Math.max(1,Math.floor(len*.5))),kneeX=Math.round((hip[0]+ankle[0])/2+kneeBend),knee=[kneeX,kneeY];
 for(let y=top;y<=last;y++){const x=y<kneeY?lerp(hip[0],kneeX,(y-top)/Math.max(1,kneeY-top)):lerp(kneeX,ankle[0],(y-kneeY)/Math.max(1,last-kneeY));let w=side?(y>=kneeY?p.sideShinW:p.sideLegW):p.legW-(y>=kneeY&&p.legW>3?1:0);if(side&&y===top)w=p.sideLegW+p.thighBonus;centered(cells,x,y,cluster(w,y-top,'leg',far,side));}
 return {knee,parts:split(cells,kneeY)};
}
function sleeve(p,shoulder,hand,elbowBias,far,side,back){const cells=new Map,len=Math.max(3,hand[1]-shoulder[1]+1),elbowY=shoulder[1]+Math.max(1,Math.floor(len/2)),elbowX=Math.round((shoulder[0]+hand[0])/2+elbowBias);
 for(let j=0;j<len;j++){const y=shoulder[1]+j,x=y<=elbowY?lerp(shoulder[0],elbowX,j/Math.max(1,elbowY-shoulder[1])):lerp(elbowX,hand[0],(y-elbowY)/Math.max(1,hand[1]-elbowY));let w=p.armW-(j===0?2:j>=len-2?1:0);centered(cells,x,y,cluster(w,j,'arm',far,side,back));}
 return {parts:split(cells,elbowY),elbow:[elbowX,elbowY]};}
function boot(p,cx,soleY,dir,far,raised=false){const m=new Map,side=dir==='right',back=dir==='up',w=p.bootW+(side?1:0),height=p.bootH,top=soleY-height+1;
 for(let j=0;j<height;j++){let ww=w-(j===0?2:j===height-1?1:0),offset=side?(j===0?-1:j>=height-2?1:0):0;if(raised&&side&&j===height-1)offset++;
  const line=j===height-1?edge('z'.repeat(ww-2)):j===0?edge('k'.repeat(ww-2)):edge((far||back?'k':'v')+'K'.repeat(Math.max(0,ww-4))+'k');centered(m,cx+offset,top+j,line);}
 return {m,top,nominal:[cx+(side?1:0),soleY]};}
function torso(p,dir,bob,maps){const side=dir==='right',back=dir==='up',r=side?p.sideTorsoRows:p.torsoRows,top=p.shoulderY-1+bob,cx=side?15:16;for(const[i,w]of r.entries()){
  let line=cluster(w,i,'shirt',back,side,back);
  if(i===0)line=edge('m'.repeat(w-2));
  if(i===1&& !back){const a=[...line];const mid=Math.floor(a.length/2);a[mid]='u';if(mid+1<a.length-1)a[mid+1]='g';line=a.join('')}
  if(i===r.length-3){line=edge('k'.repeat(Math.floor((w-2)/2))+'K'.repeat(Math.ceil((w-2)/2)));if(!back&&!side){const a=[...line];a[Math.floor(w/2)]='v';line=a.join('')}}
  if(i===r.length-1)line=edge('g'.repeat(w-2));centered(maps.Torso,cx,top+i,line)
 }
 const y=p.neckY+bob;for(let j=0;j<=Math.max(1,top-y);j++)centered(maps.Neck,side?15:16,y+j,cluster(p.neckW,j,'neck',back,side));
}
function apron(p,dir,bob,maps){const m=maps['Work apron'],body=maps.Torso;const top=p.shoulderY+bob,waist=p.hipY+bob-1;const paint=(x,y,c)=>{if(body.has(y*W+x))add(m,x,y,c)};
 if(dir==='up'){for(let y=top+1;y<=waist;y++){paint(14+(y-top>2?1:0),y,'z');paint(18-(y-top>2?1:0),y,'k')}return;}
 if(dir==='right'){for(let y=top+1;y<=waist+2;y++){paint(18,y,'z');paint(19,y,y<waist?'K':'k')}return;}
 for(let y=top+1;y<=waist+2;y++){const w=y<top+3?Math.max(2,p.apronW-2):p.apronW;for(let x=16-Math.floor(w/2);x<16+Math.ceil(w/2);x++)paint(x,y,x===16-Math.floor(w/2)?'z':y===waist||y===waist+2?'k':x<16?'K':'k');}
 // Two short shoulder straps anchor the removable panel in the same layer.
 paint(14,top+1,'k');paint(18,top+1,'z');
}
const bobAt=[0,0,-1,-1,0,0,-1,-1];
function rawPose(p,dir,index){const neutral=index===null,phase=neutral?null:phases[index],side=dir==='right',back=dir==='up',bob=neutral?0:bobAt[index],cx=side?15:16,maps=Object.fromEntries(names.map(n=>[n,new Map]));torso(p,dir,bob,maps);apron(p,dir,bob,maps);stampHead(p,dir,bob,maps);const j={root:[16,29],hips:[cx,p.hipY+bob],torso:[cx,p.shoulderY+1+bob],neck:[15,p.neckY+bob],head:[15,p.headJoint+bob]},contacts=[];
 for(const role of ['Far','Near']){const near=role==='Near',id=role.toLowerCase(),q=neutral?null:(index+(near?0:4))%8,left=near===back;let hipX,hipY,footX,soleY,shoulderX,shoulderY,handX,handY;
  if(side){
    hipX=near?14:17;hipY=p.hipY+bob-(near?0:p.sideFarDepth);
    if(neutral){footX=hipX;soleY=29-(near?0:p.sideFarDepth)}
    else{
      const move=p.stride===2?[4,2,0,-2,-4,-2,0,2]:[3,2,1,0,-2,-1,1,2],ys=p.stride===2?[29,29,29,29,27,26,27,28]:[29,29,29,29,28,27,28,28];footX=15+move[q]+(near?0:1);soleY=ys[q]-(near?0:p.sideFarDepth)
    }
    shoulderX=(near?13:17)+(near?0:p.sideShoulderOffset);shoulderY=p.shoulderY+bob+(near?0:-1);
    const swing=neutral?0:[-2,-1,0,1,2,1,0,-1][q];handX=shoulderX+swing;handY=shoulderY+p.armReach-(Math.abs(swing)===2?1:0);
  }else{
    hipX=left?Math.floor(16-p.halfHip):Math.ceil(16+p.halfHip-1);hipY=p.hipY+bob;
    footX=hipX+(left?-1:1);
    if(neutral)soleY=29;else{const bottom=p.stride===2?[29,28,27,26,26,27,28,29]:[29,28,27,27,27,27,28,29];soleY=back?(p.stride===2?55:56)-bottom[q]:bottom[q]}
    shoulderX=left?Math.floor(16-p.halfShoulder):Math.ceil(16+p.halfShoulder-1);shoulderY=p.shoulderY+bob;
    const swing=neutral?0:[-1,-1,0,1,1,0,0,-1][q];handY=shoulderY+p.armReach+(back?-swing:swing);handX=shoulderX+(left?-1:1)*(neutral?0:Math.abs(swing));
  }
  const bas=boot(p,footX,soleY,dir,!near,q===4||q===5),ankle=[footX+(side?-1:0),bas.top+1];const {knee,parts}=segmentedRows(p,[hipX,Math.min(hipY,bas.top)],ankle,bas.top,!near,side,side&&q!==null&&q>=4&&q<=6?-1:0);
  maps[role+' thigh']=parts[0];maps[role+' shin']=parts[1];maps[role+' boot']=bas.m;
  const arm=sleeve(p,[shoulderX,shoulderY],[handX,handY],side?0:left?-.25:.25,!near,side,back);maps[role+' upper sleeve']=arm.parts[0];maps[role+' forearm']=arm.parts[1];
  const handW=p.handW;for(let u=0;u<3;u++)centered(maps[role+' hand'],handX,handY+u,cluster(u===2?handW-1:handW,u,'hand',!near,side,back));
  Object.assign(j,{[id+'-thigh']:[hipX,Math.min(hipY,bas.top)],[id+'-shin']:knee,[id+'-foot']:ankle,[id+'-upper-arm']:[shoulderX,shoulderY],[id+'-forearm']:arm.elbow,[id+'-hand']:[handX,handY+1]});
  if(!neutral&&q<=2)contacts.push({role:id,phase:q,nominal:bas.nominal});
 }
 return {maps,joints:j,order:orders[dir],contacts,phase,bob};
}
export function pose(p,dir,index=null){if(dir!=='left')return rawPose(p,dir,index);const r=rawPose(p,'right',index),flip=m=>new Map([...m].map(([k,v])=>[Math.floor(k/W)*W+W-1-k%W,v]));return {...r,maps:Object.fromEntries(Object.entries(r.maps).map(([k,m])=>[k,flip(m)])),joints:Object.fromEntries(Object.entries(r.joints).map(([k,[x,y]])=>[k,[k==='root'?16:W-1-x,y]])),contacts:r.contacts.map(c=>({...c,nominal:[W-1-c.nominal[0],c.nominal[1]]})),order:orders.left};}
export function drawSteps(assetId,layerId,points,frame){const steps=[];for(let y=0;y<H;y++)for(let x=0;x<W;){const glyph=points.get(y*W+x);if(!glyph){x++;continue}let end=x+1;while(end<W&&points.get(y*W+end)===glyph)end++;steps.push({tool:'draw.stroke',args:{assetId,layerId,...(frame===undefined?{}:{frame}),kind:'pencil',points:[[x,y],[end-1,y]],color:palette[glyph]}});x=end}return steps;}
