// A native pixel-cluster skin fitted to the canonical physical pose.
// Unlike the preceding rounded solid sampler, head/torso are explicitly
// authored silhouettes and motion-rigid material clusters; limbs are
// pose-aware native strokes with deliberate palette clusters and boot tips.
import {canonical,projectRig,projectPoint,directionYaw} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {art as oldArt} from '../../character-art-direction-pro/side-refinement/design.mjs'
export const palette={o:'#342a32',d:'#493238',h:'#694936',b:'#896047',k:'#b47b52',s:'#e1ae7c',r:'#b87a63',L:'#f5c78b',
 g:'#345a58',m:'#56846b',v:'#6f9877',G:'#87ac7d',C:'#c0ce9a',n:'#39445b',p:'#535e75',P:'#75829b',z:'#4e3c39',B:'#ae8154',y:'#e0b969',eye:'#392a3d',nose:'#a87567'}
const cap=n=>n[0].toUpperCase()+n.slice(1),round=v=>v.map(Math.round)
const torsoFront=[9,11,['....ggggg....','..gGvCvvmgg..','.gGGvCCvmmg..','ogGvvmmmvvmmgo','ogGvmmmvvmmgo','ogvmmmmmvmmgo','ogvmmmmmvmggo','.gmmmmmggmgo.','.gmmbbbbbggo.','.gbbhyyhbggo.','..ngggggggo..']]
const torsoBack=[9,11,['....ggggg....','..gGvvvmgg...','.gGGvvmmvvg..','ogGvmmgmmmmgo','ogGvmmgmmvmgo','ogvvmmmmvmmgo','ogmmmvmmmmmgo','.gmmmmmmmggo.','.gmmbbbbbggo.','.gbbbhhbbggo.','..ngggggggo..']]
const torsoRight=[11,11,['...gggg....','..gGvCCg...','.gGvvCvmg..','ogvvmvvmmgo','ogvvmvvmmgo','ogmmvmmmmgo','ogmmmvmmggo','.gmmmmmmggo','.gmbbhhbggo','.gbhybbhggo','..ngggggnn.']]
const torsoDiag=[9,11,['....ggggg....','..gGGCCvgg...','.gGGvCmvvmg..','ogGvmmmvvmmgo','ogGvmmmvvmmgo','ogvvmmmmvmmgo','ogmmmvmmmmmgo','.gmmmmmmmggo.','.gmbbhhbbggo.','.gbbhyhbbggo.','..ngggggggoo.']]
const torsoBackDiag=[9,11,['....ggggg....','..gGGvvvgg...','.gGGvvmmvmg..','ogGvmmgmmmmgo','ogGvmmgmmvmgo','ogvvmmmmvmmgo','ogmmmvmmmmmgo','.gmmmmmmmggo.','.gmbbhhbbggo.','.gbbbhhbbggo.','..ngggggggoo.']]
const torsoTemplates={down:torsoFront,up:torsoBack,right:torsoRight,'down-right':torsoDiag,'up-right':torsoBackDiag}
const mirrorMap=m=>new Map([...m].map(([i,c])=>[Math.floor(i/32)*32+32-i%32,c]))
const shift=(m,dx,dy,outside,role)=>{const n=new Map;for(const [i,c]of m){const x=i%32+dx,y=Math.floor(i/32)+dy;if(x<0||x>=32||y<0||y>=32){outside.push({role,x,y});continue}n.set(y*32+x,c)}return n}
function rowsAt(rows,x,y,outside,role){const m=new Map;for(const [j,row]of rows.entries())for(const [i,k]of [...row].entries()){if(k==='.')continue;const c=palette[k];if(!c)throw new Error('unknown '+k);if(x+i<0||x+i>=32||y+j<0||y+j>=32){outside.push({role,x:x+i,y:y+j});continue}m.set((y+j)*32+x+i,c)}return m}
function template(spec,d,outside,role){let [x,y,rows]=spec;const m=rowsAt(rows,x,y,outside,role);return d.endsWith('left')?mirrorMap(m):m}
const headCache=new Map
function rigidHead(direction){
 if(headCache.has(direction))return headCache.get(direction)
 // Reuse original B hair/face silhouettes and clusters as editable layers,
 // exactly where compatible. Remove previous interior eye marks; one
 // canonical immutable face-marker set is drawn once at native rest.
 const src=oldArt(direction),head=new Map(src.layers.Head),hair=new Map(src.layers.Hair)
 // B's left-side authored mirror was centered at x15; canonical is x16.
 if(direction.endsWith('left')){const fix=m=>new Map([...m].map(([i,c])=>[i+1,c]));const a=fix(head),b=fix(hair);head.clear();hair.clear();for(const [i,c]of a)head.set(i,c);for(const [i,c]of b)hair.set(i,c)}
 const isSide=direction==='right'||direction==='left',diag=direction.includes('-'),forward=direction==='down'||direction.startsWith('down-')||isSide
 if(forward){
  for(const [i,c]of head){
   const x=i%32,y=Math.floor(i/32)
   if(y>=6&&y<=11&&c===palette.o&&[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].every(([a,b])=>head.has(b*32+a)))head.set(i,palette.s)
   if((isSide||diag)&&y===9&&((direction.endsWith('right')&&x>21)||(direction.endsWith('left')&&x<11)))head.delete(i)
  }
 }
 const projection=projectRig(directionYaw[direction]),markers={}
 for(const [name,l]of Object.entries(projection.landmarks)){
  if(!l.visible||l.normalDot===null)continue
  const v=round(l.screen),i=v[1]*32+v[0]
  if(!head.has(i)){if(name==='nose')head.set(i,palette.r);else throw new Error('canonical eye outside B head '+direction+' '+name+' '+v)}
  hair.delete(i);const c=name==='nose'?palette.nose:palette.eye;head.set(i,c);markers[name]={native:v,color:c,physical:name}
 }
 const result={head,hair,markers};headCache.set(direction,result);return result
}
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function nearest(p,a,b){const v=[b[0]-a[0],b[1]-a[1]],n=v[0]**2+v[1]**2,t=n?Math.min(1,Math.max(0,((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])/n)):0,c=[a[0]+v[0]*t,a[1]+v[1]*t];return {distance:length(p,c),t,center:c}}
function limb(a,b,c,{arm,near,role,outside}){
 // Native 2D tapered contour, one continuous knee/elbow silhouette split
 // into two editable roles. Radius is a chosen native art width, not a
 // claim to recover hidden 3D surfaces from a screenshot.
 const radii=arm?[1.95,1.55,1.22]:[2.5,1.92,1.58],cells=new Map,parts=[new Map,new Map]
 for(let y=-2;y<34;y++)for(let x=-2;x<34;x++){
  const f=nearest([x,y],a,b),g=nearest([x,y],b,c),r1=radii[0]+(radii[1]-radii[0])*f.t,r2=radii[1]+(radii[2]-radii[1])*g.t
  const a1=f.distance-r1,a2=g.distance-r2
  if(Math.min(a1,a2)>.05)continue
  const index=a2<a1?1:0,n=index?g:f
  if(x<0||x>=32||y<0||y>=32){outside.push({role,index,x,y});continue}
  cells.set(y*32+x,{index,n})
 }
 for(const [i,q]of cells){
  const x=i%32,y=Math.floor(i/32),outer=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([u,v])=>u<0||v<0||u>31||v>31||!cells.has(v*32+u))
  const side=x-q.n.center[0],rightEdge=!cells.has(y*32+x+1),below=!cells.has((y+1)*32+x)
  let color
  if(arm&&q.index===0){
   color=side<-.15&&q.n.t<.68?palette.G:near?palette.v:palette.m
   if(q.n.t>.78)color=palette.g
   if(outer)color=rightEdge||below?palette.o:palette.m
  }else if(arm){
   color=near?(side<-.25?palette.L:palette.s):(side<-.25?palette.s:palette.r)
   if(outer)color=rightEdge||below?palette.o:palette.r;else if(q.n.t>.82&&side>.05)color=palette.r
  }else{
   color=near?(side<-.25&&q.n.t<.8?palette.P:palette.p):(side<-.4?palette.p:palette.n)
   if(outer)color=rightEdge||below?palette.o:palette.n
  }
  parts[q.index].set(i,color)
 }
 return parts
}
function handAt(v,near,outside,role){
 const [x,y]=round(v),r=near?['.sr.','oLsr','osro','.oo.']:['.rr.','osro','.oo.']
 return rowsAt(r,x-1,y-1,outside,role)
}
function bootAt(ankle,sole,d,near,outside,role){
 const [x,y]=round(sole),a=round(ankle),side=d==='right'||d==='left',diag=d.includes('-')
 const top=Math.min(y-3,a[1]-1),dy=y-top
 let rows
 if(side||diag){
  rows=['.zzzn.','zBbhzz','zBbbbz','.ozzzo']
  // Explicit forward toe extends one pixel in diagonal direction; no
  // cropping or lowering root to conceal frame edge.
  if(diag&&d.startsWith('down-'))rows=['.zzzn.','zBbhzz','zBbbbz','.ozzzo','...oo.']
  if(diag&&d.startsWith('up-'))rows=['.zzzz.','zBbbzo','zbhhzo','.ozz..']
  if(d.endsWith('left'))rows=rows.map(r=>[...r].reverse().join(''))
  return rowsAt(rows,x-(d.endsWith('left')?3:2),y-3,outside,role)
 }
 rows=d==='down'?['.zzzn.','zBbhz.','zBbbz.','.ozzzo']:['.nzzz.','.zbhhz','.zbbhz','oozzzo']
 return rowsAt(rows,x-2,y-3,outside,role)
}
function collectOwners(layers,order){
 const owner=new Map,composite=new Map
 for(const role of order)for(const [i,c]of layers[role]){owner.set(i,role);composite.set(i,{name:role,c})}
 const cells=new Set(owner.keys()),components=[]
 while(cells.size){const first=cells.values().next().value,q=[first];let n=0;cells.delete(first);while(q.length){const i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(const[u,v]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&v>=0&&u<32&&v<32&&cells.delete(v*32+u))q.push(v*32+u)}components.push(n)}
 return {owner,composite,connected:components.sort((a,b)=>b-a)}
}
export function art(direction,physical=canonical){
 const yaw=directionYaw[direction],projection=projectRig(yaw,physical),neutral=projectRig(yaw,canonical),layers={},outside=[]
 const A=neutral.aliases,points=Object.fromEntries(Object.entries(A).map(([alias,id])=>[alias,projection.physicalJoints[id].screen]))
 const nativeJoints={root:round(points.root),hips:round(points.hips),torso:round(points.torso),head:round(points.head)}
 for(const s of ['near','far'])nativeJoints[s]=Object.fromEntries([['hip','thigh'],['knee','shin'],['ankle','foot'],['shoulder','upper-arm'],['elbow','forearm'],['hand','hand']].map(([key,b])=>[key,round(points[s+'-'+b])]))
 const H=rigidHead(direction),dx=nativeJoints.head[0]-16,dy=nativeJoints.head[1]-7
 layers.Head=shift(H.head,dx,dy,outside,'Head');layers.Hair=shift(H.hair,dx,dy,outside,'Hair')
 const headMarkers={}
 for(const [name,m]of Object.entries(H.markers)){
  const actual=[m.native[0]+dx,m.native[1]+dy],expected=projection.landmarks[name].screen
  headMarkers[name]={native:actual,color:m.color,physical:name,landmark:expected,rigidTranslationError:Math.hypot(actual[0]-expected[0],actual[1]-expected[1])}
 }
 const dir=direction.replace('left','right'),torsoSpec=torsoTemplates[dir],torsoRaw=template(torsoSpec,direction,outside,'Torso')
 layers.Torso=shift(torsoRaw,nativeJoints.torso[0]-16,nativeJoints.torso[1]-13,outside,'Torso')
 layers.Neck=shift(rowsAt(['.rr.','rssr','rLsr'],14,10,outside,'Neck'),dx,dy,outside,'Neck')
 for(const s of ['far','near']){
  const name=cap(s),near=s==='near',side=A[s+'-foot'].split('-')[0]
  const [thigh,shin]=limb(points[s+'-thigh'],points[s+'-shin'],points[s+'-foot'],{arm:false,near,role:name+' leg',outside})
  const [upper,forearm]=limb(points[s+'-upper-arm'],points[s+'-forearm'],points[s+'-hand'],{arm:true,near,role:name+' arm',outside})
  layers[name+' thigh']=thigh;layers[name+' shin']=shin
  layers[name+' boot']=bootAt(points[s+'-foot'],projection.landmarks[side+'-sole'].screen,direction,near,outside,name+' boot')
  layers[name+' upper arm']=upper;layers[name+' forearm']=forearm;layers[name+' hand']=handAt(points[s+'-hand'],near,outside,name+' hand')
 }
 // Persistent physical aliases, actual per-frame depth ordering where
 // legs cross. Back/front arms share shoulder depth; axial arm layers are
 // below tunic edge/shoulder only, never artificially placed at other joints.
 const depth=s=>projection.physicalJoints[A[s]].cameraDepth
 const legSides=['far','near'].sort((a,b)=>depth(a+'-foot')-depth(b+'-foot')),axial=direction==='down'||direction==='up'
 const legOrder=legSides.flatMap(s=>[' thigh',' shin',' boot'].map(n=>cap(s)+n))
 const armRoles=s=>[' upper arm',' forearm',' hand'].map(n=>cap(s)+n)
 const rest=depth('far-upper-arm')<=depth('near-upper-arm')?['far','near']:['near','far']
 const order=axial?[...legOrder,'Torso',...armRoles(rest[0]),...armRoles(rest[1]),'Neck','Head','Hair']:[...legOrder,...armRoles(rest[0]),'Torso',...armRoles(rest[1]),'Neck','Head','Hair']
 let {owner,composite,connected}=collectOwners(layers,order)
 // At tiny scale diagonal contour joins may touch only at corners; make no
 // hidden arbitrary repair. Report actual component issue; only connected
 // accepted technical candidate can proceed.
 const visibleCounts=Object.fromEntries(order.map(n=>[n,[...owner.values()].filter(v=>v===n).length]))
 const exactEyes=[...composite].filter(([,v])=>v.c===palette.eye).map(([i])=>[i%32,Math.floor(i/32)]).map(v=>v.join(',')).sort()
 const intended=Object.entries(headMarkers).filter(([name])=>name.endsWith('eye')).map(([,v])=>v.native.join(',')).sort()
 if(exactEyes.join('|')!==intended.join('|'))throw new Error('face landmark visible count mismatch '+direction+' expected '+intended+' actual '+exactEyes)
 return {layers,order,owner,composite,joints:nativeJoints,continuousJoints:points,eyeMarkers:headMarkers,visibleCounts,connected,outside,physicalAliases:A,limbs:projection.limbs}
}
