const short=n=>n[0].toUpperCase()+n.slice(1)
function snap(n){return Math.round(n+1e-8)}
function nearestPoint(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy
 const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0
 const center=[a[0]+dx*t,a[1]+dy*t]
 return {distance:Math.hypot(p[0]-center[0],p[1]-center[1]),t,center}
}
// Continuous, crisp 1px outer silhouette; split at projected native joint into
// separately editable thigh/shin or upper sleeve/forearm. No antialiasing.
// Exact per-pose FK drawing intentionally avoids donor rotation aliasing and
// permits top-down projection shortening. Bone joints remain inspectable.
function strip(a,b,c,near,kind,dir){
 const cells=new Map,parts=[new Map,new Map],isArm=kind==='arm'
 const P=[a,b,c].map(v=>v.map(snap))
 const radius=isArm?[1.6,1.45,1.2]:[2.0,1.7,1.5]
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const f=nearestPoint([x,y],P[0],P[1]),g=nearestPoint([x,y],P[1],P[2])
  const r1=radius[0]+(radius[1]-radius[0])*f.t,r2=radius[1]+(radius[2]-radius[1])*g.t
  const a1=f.distance-r1,a2=g.distance-r2
  if(Math.min(a1,a2)>.15)continue
  // Explicit seam priority keeps knee pixel pair continuous.
  const i=a2<a1?1:0,F=i?g:f
  cells.set(y*32+x,{i,F})
 }
 const color=(x,y,data)=>{
  // Do not outline the internal joint; only the continuous segment silhouette.
  const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx<0||x+dx>31||y+dy<0||y+dy>31||!cells.has((y+dy)*32+x+dx))
  if(edge)return 'd'
  const dx=x-data.F.center[0]
  if(isArm){if(data.i&&data.F.t>.56)return near?'p':'k';return near?(dx<-.15?'l':'m'):(dx<0?'m':'g')}
  return near?(dx<-.15?'f':'e'):(dx<-.15?'e':'s')
 }
 for(const [i,v]of cells){parts[v.i].set(i,color(i%32,Math.floor(i/32),v))}
 return parts
}
function rowsAt(rows,x,y){const result=new Map;for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const k=rows[j][i];if(k!=='.'&&x+i>=0&&x+i<32&&y+j>=0&&y+j<32)result.set((y+j)*32+x+i,k)}return result}
function bootAt(ankle,near,d,phase){
 const [x,y]=ankle.map(snap),side=d==='right'||d==='left'
 const h=near?'b':'h',k=near?'k':'b'
 if(side){
  const rows=phase===4?['.dd...', 'd'+k+h+'d..','.'+h+'hhdd','.ddddd']:phase===5||phase===6?['.dd...', 'd'+k+h+'dd.','d'+h+'hhbd','.ddddd']:['.ddd..','d'+k+h+'hd.','d'+h+'hhbd','.ddddd']
  if(d==='left')return rowsAt(rows.map(r=>r.split('').reverse().join('')),x-3,y-1)
  return rowsAt(rows,x-2,y-1)
 }
 return rowsAt(['.ddd.','d'+k+h+'hd','d'+h+'hbd','.dddd'],x-2,y-1)
}
function handAt(hand,near){
 const [x,y]=hand.map(snap);return rowsAt(['.d.','d'+(near?'p':'k')+'d','d'+(near?'k':'b')+'d','.d.'],x-1,y-1)
}
export function drawMaps(d,pose){
 const maps={}
 for(const s of ['far','near']){
  const near=s==='near',p=pose[s],pre=short(s)+' '
  const [thigh,shin]=strip(p.hip,p.knee,p.ankle,near,'leg',d)
  const [upper,fore]=strip(p.shoulder,p.elbow,p.hand,near,'arm',d)
  Object.assign(maps,{[pre+'thigh']:thigh,[pre+'shin']:shin,[pre+'boot']:bootAt(p.ankle,near,d,p.phase),[pre+'upper sleeve']:upper,[pre+'forearm']:fore,[pre+'glove']:handAt(p.hand,near)})
 }
 return maps
}
export function stepsForMaps(assetId,frame,layers,maps,palette){
 const steps=[]
 for(const [name,points]of Object.entries(maps)){
  const layerId=layers[name]
  steps.push({tool:'timeline.cel',args:{assetId,index:frame,layerId,op:'clear'}})
  for(let y=0;y<32;y++)for(let x=0;x<32;){
   const col=points.get(y*32+x);if(!col){x++;continue}
   let end=x+1;while(end<32&&points.get(y*32+end)===col)end++
   steps.push({tool:'draw.stroke',args:{assetId,layerId,frame,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[col]}})
   x=end
  }
 }
 return steps
}
