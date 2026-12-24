// Native 16px compact character: deliberate cluster art, not downsampling.
// Rest head/torso templates, rigid translated head, editable limbs at physical joints.
import {compact} from '../motion/compact-rig.mjs'
import {projectRig,directionYaw} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
export const palette={o:'#342a32',d:'#493238',h:'#694936',b:'#896047',k:'#b47b52',s:'#e1ae7c',r:'#b87a63',L:'#f5c78b',g:'#345a58',m:'#56846b',v:'#6f9877',G:'#87ac7d',C:'#c0ce9a',n:'#39445b',p:'#535e75',P:'#75829b',z:'#4e3c39',B:'#ae8154',eye:'#392a3d',nose:'#a87567'}
const cap=s=>s[0].toUpperCase()+s.slice(1),round=p=>p.map(Math.round),W=16
const headSpecs={
 down:[4,1,['..oooo..','.oLLLsro','oLLLLsro','oLssssro','.Lssssr.','..rssr..']],
 right:[4,1,['..oooo..','.oLLLsro','oLLLssro','oLssssro','.rsssssL','..rrsr..']],
 'down-right':[4,1,['..oooo..','.oLLLsro','oLLLssro','oLssssro','.LsssssL','..rssr..']],
 up:[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohbhhhdo','.dhhhhd.','..dddd..']],
 'up-right':[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohbhhhdo','.dhhhhs.','..dddr..']]
}
const hairSpecs={
 down:[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohh...do','.d.....d']],
 right:[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohhh....','.dd.....']],
 'down-right':[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohh.....','.d......']],
 up:headSpecs.up,
 'up-right':[4,1,['..oooo..','.ohkkhdo','ohkkhhdo','ohbhhhdo','.dhhhh..','..ddd...']]
}
const torsos={
 down:[5,6,['.gCCg.','gGvCmg','gGvmmg','gmvmgg','.bhbg.','.nnnn.']],
 up:[5,6,['.gggg.','gGvvmg','gGvmmg','gmmggg','.bhbg.','.nnnn.']],
 right:[5,6,['.gggg.','gGvvCg','gGvvmg','gmmvg g'.replace(' ',''),'.bhbg.','.nnnn.']],
 'down-right':[5,6,['.gCCg.','gGvCmg','gGvvmg','gmmvgg','.bhbg.','.nnnn.']],
 'up-right':[5,6,['.gggg.','gGvvmg','gGvmmg','gmmggg','.bhbg.','.nnnn.']]
}
function rows(spec,d,dx,dy,out,role){let [x,y,rr]=spec,m=new Map
 for(const [j,row]of rr.entries())for(const [i,key]of [...row].entries()){if(key==='.')continue;let px=x+i,py=y+j;if(d.endsWith('left'))px=16-px;px+=dx;py+=dy;set(m,px,py,palette[key],out,role)}
 return m
}
function set(m,x,y,c,out,role){if(x<0||y<0||x>=W||y>=W){out.push({role,x,y});return}if(!c)throw Error('unknown color');m.set(y*W+x,c)}
function shift(m,dx,dy,out,role){let n=new Map;for(const [i,c]of m)set(n,i%16+dx,Math.floor(i/16)+dy,c,out,role);return n}
const cache=new Map
function rigidHead(d){if(cache.has(d))return cache.get(d)
 const dir=d.replace('left','right'),out=[],h=rows(headSpecs[dir],d,0,0,out,'Head'),hair=rows(hairSpecs[dir],d,0,0,out,'Hair'),p=projectRig(directionYaw[d],compact),markers={}
 // Nose may project into the one native eye pixel in the profile; retain
 // eye and explicitly record non-renderable nose distinction.
 for(const [key,l]of Object.entries(p.landmarks).filter(([key,l])=>l.visible&&(key.endsWith('eye')||key==='nose')).sort(([a],[b])=>Number(a==='nose')-Number(b==='nose'))){
  const v=round(l.screen),i=v[1]*16+v[0];if(key==='nose'&&[...Object.values(markers)].some(m=>m.native.join()===v.join())){markers[key]={native:v,visible:false,reason:'same-native-cell-as-eye'};continue}
  h.set(i,key==='nose'?palette.nose:palette.eye);hair.delete(i);markers[key]={native:v,color:h.get(i),visible:true}
 }
 const H={h,hair,markers};cache.set(d,H);return H
}
function near(p,a,b){let dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0,x=a[0]+dx*t,y=a[1]+dy*t;return {dist:Math.hypot(p[0]-x,p[1]-y),t,x,y}}
function segment(a,b,r,col,out,role){const m=new Map;for(let y=Math.floor(Math.min(a[1],b[1])-r);y<=Math.ceil(Math.max(a[1],b[1])+r);y++)for(let x=Math.floor(Math.min(a[0],b[0])-r);x<=Math.ceil(Math.max(a[0],b[0])+r);x++){const q=near([x,y],a,b);if(q.dist<=r)set(m,x,y,x<q.x-.2?col[0]:x>q.x+.3?col[2]:col[1],out,role)}
 // Every semantic role keeps its native pivot pixel, even if occluded.
 for(const p of [a,b]){const [x,y]=round(p);if(!m.has(y*16+x))set(m,x,y,col[1],out,role)}return m
}
function limbs(p,A,d,out){const layers={}
 for(const s of ['far','near']){const name=cap(s),nearer=s==='near',j=key=>p.physicalJoints[A[s+'-'+key]].screen,side=A[s+'-foot'].split('-')[0],role=k=>name+' '+k
  layers[role('thigh')]=segment(j('thigh'),j('shin'),1.02,nearer?[palette.P,palette.p,palette.n]:[palette.p,palette.n,palette.n],out,role('thigh'))
  layers[role('shin')]=segment(j('shin'),j('foot'),.78,[palette.p,palette.p,palette.n],out,role('shin'))
  const boot=new Map,[x,y]=round(p.landmarks[side+'-sole'].screen),dir=d.endsWith('right')?1:d.endsWith('left')?-1:0
  for(const [dx,dy,c]of [[-1,-1,nearer?'B':'b'],[0,-1,'b'],[1,-1,'z'],[-1,0,'z'],[0,0,'z'],[1,0,'z']])set(boot,x+dx,y+dy,palette[c],out,role('boot'))
  if(dir)set(boot,x+2*dir,y-1,palette.b,out,role('boot'))
  layers[role('boot')]=boot
  layers[role('upper arm')]=segment(j('upper-arm'),j('forearm'),.9,nearer?[palette.G,palette.m,palette.g]:[palette.v,palette.m,palette.g],out,role('upper arm'))
  layers[role('forearm')]=segment(j('forearm'),j('hand'),.67,[palette.L,palette.s,palette.r],out,role('forearm'))
  const hand=new Map,[hx,hy]=round(j('hand'));set(hand,hx,hy,palette.s,out,role('hand'));set(hand,hx,hy+1,palette.r,out,role('hand'));if(nearer)set(hand,hx-1,hy,palette.L,out,role('hand'));layers[role('hand')]=hand
 }
 return layers
}
export function art(d,physical=compact){const p=projectRig(directionYaw[d],physical),rest=projectRig(directionYaw[d],compact),A=rest.aliases,outside=[],j=Object.fromEntries(Object.entries(A).map(([a,k])=>[a,round(p.physicalJoints[k].screen)]))
 const h=rigidHead(d),[dx,dy]=j.head.map((v,i)=>v-round(rest.physicalJoints.head.screen)[i]),[tx,ty]=j.torso.map((v,i)=>v-round(rest.physicalJoints.torso.screen)[i]),layers=limbs(p,A,d,outside)
 layers.Head=shift(h.h,dx,dy,outside,'Head');layers.Hair=shift(h.hair,dx,dy,outside,'Hair');layers.Torso=rows(torsos[d.replace('left','right')],d,tx,ty,outside,'Torso');layers.Neck=rows([7,6,['rr','ss']],d,dx,dy,outside,'Neck')
 const dep=s=>p.physicalJoints[A[s]].cameraDepth,leg=['far','near'].sort((a,b)=>dep(a+'-foot')-dep(b+'-foot')).flatMap(s=>['thigh','shin','boot'].map(n=>cap(s)+' '+n)),arm=s=>['upper arm','forearm','hand'].map(n=>cap(s)+' '+n),axial=d==='down'||d==='up',order=axial?[...leg,'Torso',...arm('far'),...arm('near'),'Neck','Head','Hair']:[...leg,...arm('far'),'Torso',...arm('near'),'Neck','Head','Hair']
 const owner=new Map,composite=new Map;for(const role of order)for(const [i,c]of layers[role]){owner.set(i,role);composite.set(i,{name:role,c})}
 const cells=new Set(owner.keys()),connected=[];while(cells.size){const first=cells.values().next().value,q=[first];cells.delete(first);let n=0;while(q.length){const i=q.pop(),x=i%16,y=Math.floor(i/16);n++;for(const [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<16&&b>=0&&b<16&&cells.delete(b*16+a))q.push(b*16+a)}connected.push(n)}
 const joints={root:j.root,hips:j.hips,torso:j.torso,head:j.head};for(const s of ['near','far'])joints[s]=Object.fromEntries([['hip','thigh'],['knee','shin'],['ankle','foot'],['shoulder','upper-arm'],['elbow','forearm'],['hand','hand']].map(([k,b])=>[k,j[s+'-'+b]]))
 const headMarkers=Object.fromEntries(Object.entries(h.markers).map(([k,m])=>[k,{...m,native:[m.native[0]+dx,m.native[1]+dy],landmark:p.landmarks[k].screen}]))
 const visibleCounts=Object.fromEntries(order.map(n=>[n,[...owner.values()].filter(v=>v===n).length]))
 return {layers,order,owner,composite,joints,eyeMarkers:headMarkers,visibleCounts,connected,outside,physicalAliases:A,limbs:p.limbs}
}
