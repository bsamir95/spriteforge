// Native projected cel authoring. No resize/resampling or external image provider.
// Feet are translated on their authored pixel grid; thighs/shins and arms are
// NEW native row clusters from the per-profile widths, joints and walk phase.
import assert from 'node:assert/strict'
import { palettes } from '../../character-balanced-body-pro/native-design.mjs'
export const directions=['down','up','right','left']
const axes={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}
const sides=['far','near'],prefix=s=>s==='far'?'Far ':'Near '
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),y=(p,n)=>add(p,[0,n]),snap=p=>p.map(Math.round)
const dist=(a,b)=>Math.hypot(...sub(a,b))
const lerp=(a,b,t)=>a+(b-a)*t
function mid(a,b,t){return a.map((x,i)=>lerp(x,b[i],t))}
export function createRecipe(profile) {
 const [w,h]=profile.canvas,compact=h===16,frameCount=compact?4:8,half=frameCount/2,frameMs=compact?140:100,stepDistance=half
 const views={}
 for(const d of directions){
  const rest=profile.views[d].joints,axis=axes[d],side=axis[0]!==0,centerX=(d==='left'?Math.floor:Math.ceil)((rest.far.ankle[0]+rest.near.ankle[0])/2)
  const hipOf=s=>side?[rest[s].hip[0]+Math.sign(centerX-rest[s].hip[0])*Math.min(Math.abs(centerX-rest[s].hip[0]),compact?1:2),rest[s].hip[1]]:rest[s].hip
  const frames=[]
  const jobs=[...Array(frameCount)].map((_,i)=>{
   const phases={},endpoints={}
   for(const s of sides){
    const q=rest[s],phase=(i+(s==='far'?half:0))%frameCount,t=(phase%half)/half,support=phase<half
    const offset=(support?half/2-phase:-half/2+(phase-half))
    // The lateral passing position is the common pelvis center. Near and
    // far ankle baselines retain the native depth offset; no leg extensions.
    const base=side?[centerX,q.ankle[1]]:[q.ankle[0],q.ankle[1]-(compact?1:1)]
    const lift=support?0:Math.round(Math.sin(Math.PI*t)*(compact?1:2))
    endpoints[s]=add(base,[axis[0]*offset,axis[1]*offset-lift])
    phases[s]={support,phase,t,offset,lift}
   }
   return {i,phases,endpoints}
  })
  for(const {i,phases,endpoints} of jobs){
   // Explicit integer, native projection. Move the torso in down phases;
   // prevent length gains using projected reach, then interpolate knee/elbow
   // to match the native rest proportions. Passing can be foreshortened.
   let bob=compact?0:(i%half===1?1:0)
   for(const s of sides){
    const q=rest[s],L=dist(q.hip,q.knee)+dist(q.knee,q.ankle)
    while(dist(y(hipOf(s),bob),endpoints[s])>L+.001){bob++;assert.ok(bob<=2,profile.id+' excessive leg length')}
   }
   const joints={root:rest.root,head:y(rest.head,bob),hips:y(rest.hips,bob),torso:y(rest.torso,bob)}
   for(const s of sides){
    const q=rest[s],phase=phases[s],hip=y(hipOf(s),bob),ankle=endpoints[s]
    const kneeT=dist(q.hip,q.knee)/(dist(q.hip,q.knee)+dist(q.knee,q.ankle))
    let knee=snap(mid(hip,ankle,kneeT))
    // Swing-side knee ahead of foot only while clearly raised, never clipped.
    if(side&&phase.lift>=2)knee[0]+=axis[0]
    const shoulder=y(q.shoulder,bob),armOffset=Math.round(-phase.offset*(compact?1:.75))
    let hand=add(y(q.hand,bob),[axis[0]*armOffset,axis[1]*armOffset])
    // Torso body/upper arm authored lengths are not stretched.
    const reach=dist(q.shoulder,q.elbow)+dist(q.elbow,q.hand)
    while(dist(shoulder,hand)>reach+.001)hand[1]--
    let elbow=snap(mid(shoulder,hand,dist(q.shoulder,q.elbow)/reach))
    if(!side)elbow[0]=q.elbow[0]
    joints[s]={hip,knee,ankle,shoulder,elbow,hand}
   }
   const phase=(compact?['contact','passing']:['contact','down','passing','swing'])[i%half]
   frames.push({index:i,timeMs:i*frameMs,phase,projectedWorld:axis.map(k=>k*i),contacts:phases,joints,bob})
  }
  views[d]={axis,projection:1,frames}
 }
 return {profileId:profile.id,nativeCanvas:profile.canvas,anchor:profile.anchor,frameCount,frameMs,stepDistance,cycleDistance:2*stepDistance,speedPixelsPerSecond:1000/frameMs,views,projection:'explicit native 3/4 view; segment foreshortening allowed, no raster rotation',idle:{frameCount:2,frameMs:350}}
}
const roles={'upper arm':'upperArm',forearm:'forearm',thigh:'thigh',shin:'shin',hand:'hand',boot:'boot'}
function takeRows(source,w){const rows=new Map;for(const [i,c]of source){const yy=Math.floor(i/w);const list=rows.get(yy)??[];list.push([i%w,c]);rows.set(yy,list)}return [...rows].sort((a,b)=>a[0]-b[0]).map(([yy,pts])=>({yy,pts:pts.sort((a,b)=>a[0]-b[0])}))}
function translated(map,w,h,offset){const out=new Map;for(const [i,c]of map){const [px,py]=add([i%w,Math.floor(i/w)],offset);assert.ok(px>=0&&py>=0&&px<w&&py<h&&Number.isInteger(px)&&Number.isInteger(py),'Translated cel out of canvas');out.set(py*w+px,c)}return out}
function actualPalette(source,fallback){const colors=[...source.values()],counts={};for(const c of colors)counts[c]=(counts[c]??0)+1;return counts[fallback]||!colors.length?fallback:Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0]}
function nativeStrip(a,b,width,w,h,{light,base,dark,far,mode,trimEnds=false}){
 const result=new Map,dy=b[1]-a[1];assert.ok(dy>=0,'Inverted native strip')
 // Width is measured from each approved source cel, not scaled from another
 // profile. Continuous rows with controlled center motion and taper.
 for(let yy=a[1];yy<=b[1];yy++){
  const t=dy?(yy-a[1])/dy:0,xc=lerp(a[0],b[0],t),ww=Math.max(1,width-(trimEnds&&width>=4&&(yy===a[1]||yy===b[1])?1:0))
  const start=Math.round(xc-(ww-1)/2)
  for(let xx=start;xx<start+ww;xx++){
   assert.ok(xx>=0&&xx<w&&yy>=0&&yy<h,'Native strip out of canvas')
   let col=far?dark:base
   if(!far&&mode==='dressed'&&ww>=3){if(xx===start)col=light;else if(xx===start+ww-1&&ww>=4)col=dark}
   result.set(yy*w+xx,col)
  }
 }
 return result
}
export function posedMaps(profile,d,mode,source,order,frame,tag='Walk'){
 const [w,h]=profile.canvas,rest=profile.views[d].joints,side=d==='left'||d==='right',p=palettes[mode],compact=h===16
 // For two-frame idle preserve neutral at frame zero. The next pose is a
 // small, one-pixel upper-body breathing movement without foot displacement.
 if(tag==='Idle'){
  if(frame.index===0)return Object.fromEntries(order.map(n=>[n,new Map(source[n])]))
  return Object.fromEntries(order.map(n=>[n,/^(Torso|Head|Neck|Hair)$| arm$|forearm$|hand$/.test(n)?translated(source[n],w,h,[0,1]):new Map(source[n])]))
 }
 const j=frame.joints,bob=frame.bob,maps={}
 // Upper body and actual source boot/hand detail remain authored, never
 // hand-redesigned into a different silhouette.
 for(const n of ['Torso','Head','Neck','Hair'])maps[n]=translated(source[n],w,h,[0,bob])
 for(const s of sides){
  const pre=prefix(s),q=j[s],r=rest[s],far=side&&s==='far'
  for(const [part,a,b]of [['thigh','hip','knee'],['shin','knee','ankle'],['upper arm','shoulder','elbow'],['forearm','elbow','hand']]){
   const name=pre+part,rows=takeRows(source[name],w),width=Math.max(...rows.map(r=>r.pts.length))
   const color=roles[part],base=actualPalette(source[name],p[color]),dark=actualPalette(source[name],p[color+'Dark']),light=actualPalette(source[name],p[color+'Light'])
   // The source arm row ends just before the hand, so don't stretch it
   // through the palm; native boot rows overlap the last shin row.
   const rowCenter=o=>(o.pts[0][0]+o.pts.at(-1)[0])/2
   // Art is anchored by actual native row centers, not an integer joint
   // roundoff that pulls one forearm behind the torso.
   const start=[q[a][0]+rowCenter(rows[0])-r[a][0],q[a][1]]
   let end=[q[b][0]+rowCenter(rows.at(-1))-r[b][0],q[b][1]];if(part==='forearm'&&end[1]>q[a][1])end=y(end,-1)
   maps[name]=nativeStrip(start,end,width,w,h,{base,dark,light,far,mode,trimEnds:part==='upper arm'})
  }
  for(const [part,joint]of [['boot','ankle'],['hand','hand']])maps[pre+part]=translated(source[pre+part],w,h,sub(q[joint],r[joint]))
 }
 // Recompute visible silhouette edges for only freshly exposed limb cells.
 // Preserve the original neutral head/torso/boot/hand detail and palette.
 const owner=new Map;for(const n of order)for(const i of maps[n].keys())owner.set(i,n)
 if(mode==='dressed')for(const [i,n]of owner){const xx=i%w,yy=Math.floor(i/w),limb=/thigh$|shin$|arm$/.test(n);if(!limb)continue
  const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>xx+dx<0||xx+dx>=w||yy+dy<0||yy+dy>=h||!owner.has((yy+dy)*w+xx+dx))
  if(edge&&!compact)maps[n].set(i,p.outline)
 }
 return maps
}
export function idleJoints(rest,index,compact){if(index===0)return rest;const result={root:rest.root,head:y(rest.head,1),hips:rest.hips,torso:y(rest.torso,1)};for(const s of sides)result[s]={...rest[s],shoulder:y(rest[s].shoulder,1),elbow:y(rest[s].elbow,1),hand:y(rest[s].hand,1)};return result}
