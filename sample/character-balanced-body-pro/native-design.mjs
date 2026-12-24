// Original native pixel silhouette recipes. All dimensions are logical pixels,
// not enlargements of a smaller sprite. World scale: one 16px terrain tile.
// Same body construction and light rules apply to all profiles and four views.
export const dirs=['down','up','right','left']
export const profiles=[
 {id:'compact-1x1',canvas:[16,16],tileUnits:[1,1],head:{width:8,sideWidth:7,top:1,bottom:6},torso:{width:8,sideWidth:5,top:6,bottom:10},leg:{width:3,top:10,knee:12,ankle:13,sole:14},arm:{width:2,shoulder:7,elbow:9,hand:11},anchor:[8,14],shape:'compact'},
 {id:'adult-1x2',canvas:[16,32],tileUnits:[1,2],head:{width:9,sideWidth:8,top:3,bottom:11},torso:{width:10,sideWidth:7,top:11,bottom:20},leg:{width:4,top:19,knee:24,ankle:27,sole:29},arm:{width:3,shoulder:12,elbow:16,hand:21,frontalInset:1},anchor:[8,29],shape:'standard'},
 {id:'adult-2x2',canvas:[32,32],tileUnits:[2,2],head:{width:12,sideWidth:11,top:3,bottom:11},torso:{width:15,sideWidth:12,top:11,bottom:21},leg:{width:6,top:20,knee:24,ankle:27,sole:29},arm:{width:4,shoulder:13,elbow:17,hand:22},anchor:[16,29],shape:'broad'},
 {id:'lean-2x2',canvas:[32,32],tileUnits:[2,2],head:{width:11,sideWidth:10,top:2,bottom:11},torso:{width:12,sideWidth:10,top:11,bottom:20},leg:{width:5,top:19,knee:24,ankle:27,sole:29},arm:{width:3,shoulder:12,elbow:16,hand:21},anchor:[16,29],shape:'lean'}
]
const shades={
 dressed:{
 outline:'#40363a',hair:'#634333',hairDark:'#493238',hairLight:'#96603f',head:'#e1ae7c',headLight:'#f5c78b',headDark:'#b87a63',
 neck:'#b87a63',torso:'#56846b',torsoLight:'#87ac7d',torsoDark:'#345a58',upperArm:'#56846b',upperArmLight:'#87ac7d',upperArmDark:'#345a58',forearm:'#e1ae7c',forearmLight:'#f5c78b',forearmDark:'#b87a63',hand:'#e1ae7c',handLight:'#f5c78b',handDark:'#b87a63',
 thigh:'#535e75',thighLight:'#75829b',thighDark:'#39445b',shin:'#535e75',shinLight:'#75829b',shinDark:'#39445b',boot:'#79553e',bootLight:'#ae8154',bootDark:'#4e3c39',eye:'#44363a',collar:'#c0ce9a',heel:'#4e3c39'},
 mannequin:{
 outline:'#353034',hair:'#bc7f48',hairDark:'#a65c37',hairLight:'#dca65e',head:'#f4cc80',headLight:'#f4cc80',headDark:'#dba466',
 neck:'#dba466',torso:'#5aa9ad',torsoLight:'#5aa9ad',torsoDark:'#347b84',upperArm:'#e68e64',upperArmLight:'#e68e64',upperArmDark:'#bd6856',forearm:'#d8b7db',forearmLight:'#d8b7db',forearmDark:'#a88eb8',hand:'#f4cc80',handLight:'#f4cc80',handDark:'#dba466',
 thigh:'#8aa96d',thighLight:'#8aa96d',thighDark:'#567e56',shin:'#719dc2',shinLight:'#719dc2',shinDark:'#476f98',boot:'#9a7662',bootLight:'#9a7662',bootDark:'#684c49',eye:'#44363a',collar:'#5aa9ad',heel:'#684c49'}
}
export const palettes=shades
const half=(a)=>Math.floor(a/2)
const range=(center,width)=>[Math.floor(center-(width-1)/2),Math.floor(center-(width-1)/2)+width-1]
const roleName={thigh:'thigh',shin:'shin',boot:'boot',upperArm:'upper arm',forearm:'forearm',hand:'hand'}
export function design(p,d,mode='dressed'){
 const [w,h]=p.canvas
 if(d==='left'){
  const art=design(p,'right',mode),mirrorIndex=i=>Math.floor(i/w)*w+(w-1-i%w),mirrorPoint=([x,y])=>[w-1-x,y]
  const layers=Object.fromEntries(art.order.map(n=>[n,new Map([...art.layers[n]].map(([i,v])=>[mirrorIndex(i),v]))]))
  const j=art.joints,joints={root:p.anchor,head:mirrorPoint(j.head),torso:mirrorPoint(j.torso),hips:mirrorPoint(j.hips),near:Object.fromEntries(Object.entries(j.near).map(([n,v])=>[n,mirrorPoint(v)])),far:Object.fromEntries(Object.entries(j.far).map(([n,v])=>[n,mirrorPoint(v)]))}
  // The symmetric geometry mirrors; both views retain the same upper-edge
  // lighting. Side-specific directional material highlights are future work.
  return {layers,order:art.order,joints,owners:new Map([...art.owners].map(([i,v])=>[mirrorIndex(i),v]))}
 }
 const x=p.anchor[0]-.5,small=w===16&&h===16,side=d==='right'||d==='left',left=d==='left',back=d==='up',c=shades[mode],layers={},order=[],raw={},joints={root:p.anchor,head:[Math.round(x),p.head.top+half(p.head.bottom-p.head.top)],torso:[Math.round(x),p.torso.top+2],hips:[Math.round(x),p.leg.top],near:{},far:{}}
 const map=(name,role)=>{const m=new Map();layers[name]=m;raw[name]=role;order.push(name);return m}
 function row(m,yy,xx,width,color){const [a,b]=range(xx,width);for(let px=a;px<=b;px++){if(px<0||px>=w||yy<0||yy>=h)throw Error('out of canvas '+p.id+' '+d+' '+px+','+yy);m.set(yy*w+px,color)}}
 function trimmed(m,role,xc,y0,y1,width,{near=true,ends=0,taper=0,footDir=0}={}){
  for(let yy=y0;yy<=y1;yy++){
   const top=yy===y0,bottom=yy===y1,ww=Math.max(1,width-(top||bottom?ends:0)-(bottom?taper:0)),cc=xc+(footDir&&bottom?footDir:0)
   row(m,yy,cc,ww,c[role])
   const [a,b]=range(cc,ww)
   if(mode==='dressed'&&ww>=3){m.set(yy*w+a,c[role+'Light']||c[role]);if(ww>=4)m.set(yy*w+b,c[role+'Dark']||c[role])}
   if(!near){for(let px=a;px<=b;px++)m.set(yy*w+px,c[role+'Dark']||c[role])}
  }
 }
 const dirSign=left?-1:1
 const torsoW=side?p.torso.sideWidth:p.torso.width
 const legSpacing=side?(small?1.4:2.2):(p.leg.width+1)/2
 const legX=(s)=>side?x+(s==='near'?-1:1)*legSpacing*dirSign:x+(s==='near'?(back?-1:1):(back?1:-1))*legSpacing
 const armX=(s)=>side?x+(s==='near'?-1:1)*(small?1:2)*dirSign:x+(s==='near'?(back?-1:1):(back?1:-1))*(torsoW/2+p.arm.width/2-1-(p.arm.frontalInset??0))
 function limb(s,kind){
  const near=s==='near',label=near?'Near ':'Far '
  if(kind==='leg'){
   const xc=legX(s),dy=side&&!near?(small?-1:-2):0,top=p.leg.top,knee=p.leg.knee+dy,ankle=p.leg.ankle+dy,sole=p.leg.sole+dy
   const legW=side?Math.max(2,p.leg.width-1):p.leg.width,bootW=legW+(side?1:0)
   const hip=[Math.round(xc),top],kneeP=[Math.round(xc),knee],ankleP=[Math.round(xc),ankle]
   Object.assign(joints[s],{hip,knee:kneeP,ankle:ankleP})
   trimmed(map(label+roleName.thigh,'thigh'),'thigh',xc,top,knee,legW,{near:near||!side,taper:0})
   trimmed(map(label+roleName.shin,'shin'),'shin',xc,knee,ankle,Math.max(2,legW-(small?0:1)),{near:near||!side})
   trimmed(map(label+roleName.boot,'boot'),'boot',xc+(side?dirSign*.5:0),ankle,sole,bootW,{near:near||!side,ends:bootW>=4?1:0,footDir:side?dirSign:0})
  }else{
   const xc=armX(s),shoulder=p.arm.shoulder+(side&&near&&!small?1:0),elbow=p.arm.elbow,hand=p.arm.hand-(side&&!near?1:0),aw=p.arm.width
   const inward=side?dirSign:Math.sign(x-xc),sx=xc+(!small?inward*.8:0),ex=xc-inward*(small?0:.5),hx=xc+(!small?inward*.55:0)
   Object.assign(joints[s],{shoulder:[Math.round(sx),shoulder],elbow:[Math.round(ex),elbow],hand:[Math.round(hx),hand]})
   function bent(part,role,y1,y2,cx1,cx2,width){const m=map(label+roleName[part],role)
    for(let y=y1;y<=y2;y++){const t=y2===y1?0:(y-y1)/(y2-y1),cx=cx1+(cx2-cx1)*t,ww=Math.max(2,width-((y===y1||y===y2)&&width>=4?1:0))
     trimmed(m,role,cx,y,y,ww,{near:near||!side})
    }
   }
   bent('upperArm','upperArm',shoulder,elbow,sx,ex,aw)
   bent('forearm','forearm',elbow,hand-1,ex,hx,Math.max(2,aw-1))
   trimmed(map(label+roleName.hand,'hand'),'hand',hx,hand-1,hand,Math.max(2,aw-1),{near:near||!side})

  }
 }
 // Layers follow visibility: far limbs behind torso, near arm in front.
 limb('far','leg');limb('near','leg');limb('far','arm')
 const torso=map('Torso','torso')
 for(let y=p.torso.top;y<=p.torso.bottom;y++){
  const fromTop=y-p.torso.top,toBottom=p.torso.bottom-y
  const trim=fromTop===0?(small?2:4):fromTop===1?2:toBottom===0?2:toBottom===1&&torsoW>=12?2:0
  const tw=torsoW-trim,[a,b]=range(x,tw)
  row(torso,y,x,tw,c.torso)
  if(mode==='dressed'&&tw>=3){
   for(let xx=a;xx<=b;xx++)if(y===p.torso.bottom||xx===b)torso.set(y*w+xx,c.torsoDark);else if(xx===a||y===p.torso.top+1||(fromTop===2&&xx<a+Math.ceil(tw*.42)))torso.set(y*w+xx,c.torsoLight)
  }
 }
 if(mode==='dressed'&&!back){const cy=p.torso.top+2;row(torso,cy,x,small?2:3,c.collar);if(!small){const [a,b]=range(x,3);torso.set((cy+1)*w+a+1,c.torsoDark)}}
 limb('near','arm')
 const neck=map('Neck','neck');row(neck,p.head.bottom,x,small?2:4,c.neck);row(neck,p.head.bottom+1,x,small?2:4,c.neck)
 const head=map('Head','head'),hair=map('Hair','hair'),ht=p.head.top,hb=p.head.bottom,hw=side?p.head.sideWidth:p.head.width
 for(let y=ht;y<=hb;y++){
  const i=y-ht,bot=hb-y,ww=Math.max(2,hw-(i===0||bot===0?4:i===1||bot===1?2:0))
  row(head,y,x+(side?dirSign*.5:0),ww,c.head)
  const [a,b]=range(x+(side?dirSign*.5:0),ww)
  if(mode==='dressed'){head.set(y*w+a,c.headLight);if(ww>=4)head.set(y*w+b,c.headDark)}
  // Back view contains hair, not visible facial features.
  if(back||i<=(small?1:2)){
   row(hair,y,x+(side?dirSign*.5:0),ww,c.hair)
   if(mode==='dressed'&&ww>=4){hair.set(y*w+a,c.hairLight);hair.set(y*w+b,c.hairDark)}
  }else if(side&&i<=(small?3:5)){
   const hx=left?b:a;hair.set(y*w+hx,c.hairDark);if(!small)hair.set(y*w+hx-dirSign*-1,c.hair)
  }else if(!side&&i===(small?2:3)){
   hair.set(y*w+a,c.hair);hair.set(y*w+b,c.hairDark);if(!small&&hw>=9)hair.set(y*w+a+1,c.hair)
  }
 }
 // The turntable shows noses facing their actual direction. Two eyes in
 // front only. Brows/hair, neck, nose and jaw share the head height.
 if(!back){
  const eyeY=ht+(small?3:5)
  if(side){const [a,b]=range(x+dirSign*.5,hw),eye=left?a+1:b-1;head.set(eyeY*w+eye,c.eye)
   if(!small){const nose=left?a-1:b+1;head.set((eyeY+1)*w+nose,c.head);head.set((eyeY+2)*w+(left?a:b),c.headDark)}
  }else{const center=half(w),dx=small?1:2;head.set(eyeY*w+center-1-dx,c.eye);head.set(eyeY*w+center+dx,c.eye);if(!small){head.set((eyeY+2)*w+center-1,c.headDark);if(hw>=11)head.set((eyeY+2)*w+center,c.headDark)}}
 }
 // The outer silhouette is outlined only around actual body mass; don't
 // put black seams between limb segments. Keep editable component colors.
 const owners=new Map
 for(const name of order)for(const idx of layers[name].keys())owners.set(idx,name)
 if(mode==='dressed'){
  for(const [idx,name]of owners){const X=idx%w,Y=Math.floor(idx/w),edge=[[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>X+dx<0||X+dx>=w||Y+dy<0||Y+dy>=h||!owners.has((Y+dy)*w+X+dx))
   if(edge&&(!small||Y===ht||Y>=p.leg.ankle||name==='Torso'||name==='Head'||name==='Hair')){const role=raw[name];if(small&&name==='Head')layers[name].set(idx,c.headDark);else layers[name].set(idx,c.outline)}
  }
 }
 return {layers,order,joints,owners}
}
