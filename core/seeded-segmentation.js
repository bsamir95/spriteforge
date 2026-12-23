// Deterministic, local seeded partition. No semantic classifier or model.
// Four-neighbor integer geodesic distance; exact-color connected ambiguity
// deliberately overrides mere spatial closeness.
const INF=0x7fffffff
class Heap {
 constructor(){this.i=[];this.d=[]}
 push(i,d){let k=this.i.length;this.i.push(i);this.d.push(d)
  while(k){const p=(k-1)>>1;if(this.d[p]<=d)break;this.i[k]=this.i[p];this.d[k]=this.d[p];k=p}
  this.i[k]=i;this.d[k]=d}
 pop(){const i=this.i[0],d=this.d[0],lastI=this.i.pop(),lastD=this.d.pop()
  if(this.i.length){let k=0
   while(k*2+1<this.i.length){let j=k*2+1;if(j+1<this.i.length&&this.d[j+1]<this.d[j])j++
    if(this.d[j]>=lastD)break;this.i[k]=this.i[j];this.d[k]=this.d[j];k=j}
   this.i[k]=lastI;this.d[k]=lastD
  }return [i,d]}
 get length(){return this.i.length}
}
function adjacent(i,w,h,fn){const x=i%w;if(x)fn(i-1);if(x<w-1)fn(i+1);if(i>=w)fn(i-w);if(i<(h-1)*w)fn(i+w)}
function edgeCost(data,i,j){
 const a=i*4,b=j*4
 // Manhattan RGB change is bounded and integer; high contrast costs more than
 // movement through flat material, but an edge is not a semantic boundary.
 return 10+Math.abs(data[a]-data[b])+Math.abs(data[a+1]-data[b+1])+Math.abs(data[a+2]-data[b+2])
}
export function seededSegmentation({w,h,data,eligible,seeds,allowedColors}){
 const n=w*h
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>256||h>256||
   data.length!==n*4||eligible.length!==n||seeds.length<2||seeds.length>6)throw new Error('Invalid native seeded segmentation geometry')
 const seedOwner=new Int8Array(n).fill(-1)
 // Each label may explicitly restrict its traversable native RGB swatches.
 // No class can borrow pixels via a path through a disallowed material.
 const permit=new Uint8Array(n)
 if(allowedColors&&allowedColors.length!==seeds.length)throw new Error('Color restrictions must match seed parts')
 for(let i=0;i<n;i++)if(eligible[i]){
  const color=data.readUInt32BE(i*4)>>>8
  for(let k=0;k<seeds.length;k++)if(!allowedColors?.[k]||allowedColors[k].has(color))permit[i]|=1<<k
 }
 for(const [k,points] of seeds.entries()){
  if(points.length<1||points.length>6)throw new Error('Each part needs 1–6 seeds')
  for(const i of points){if(!Number.isInteger(i)||i<0||i>=n||!eligible[i]||seedOwner[i]>=0)throw new Error('Seeds must be unique eligible pixels')
   if(!(permit[i]&(1<<k)))throw new Error('Seed RGB is outside its part color restriction');seedOwner[i]=k}
 }
 const distances=seeds.map((points,k)=>{
  const dist=new Int32Array(n).fill(INF),heap=new Heap()
  for(const i of points){dist[i]=0;heap.push(i,0)}
  while(heap.length){
   const [i,d]=heap.pop();if(d!==dist[i])continue
   adjacent(i,w,h,j=>{
    if(!(permit[j]&(1<<k))||(seedOwner[j]>=0&&seedOwner[j]!==k))return
    const v=d+edgeCost(data,i,j);if(v>=dist[j])return
    dist[j]=v;heap.push(j,v)
   })
  }return dist
 })
 // -1 = unseeded, -2 = uncertain, -3 = excluded/ineligible, -4 = restricted RGB.
 const owners=new Int8Array(n).fill(-3)
 for(let i=0;i<n;i++)if(eligible[i]){
  if(!permit[i]){owners[i]=-4;continue}
  if(seedOwner[i]>=0){owners[i]=seedOwner[i];continue}
  let best=INF,second=INF,owner=-1
  for(let k=0;k<distances.length;k++){const d=distances[k][i]
   if(d<best){second=best;best=d;owner=k}else if(d<second)second=d}
  owners[i]=best===INF?-1:second!==INF&&second-best<=10+Math.floor(best/20)?-2:owner
 }
 // Entire shared flat color islands (particularly outline ink) stay residual.
 // Keep explicit positive seed ownership; no arbitrary Voronoi cuts.
 const seen=new Uint8Array(n)
 for(let i=0;i<n;i++)if(permit[i]&&!seen[i]){
  const q=[i],color=data.readUInt32BE(i*4);seen[i]=1
  let classes=0
  for(let head=0;head<q.length;head++){
   const p=q[head],owner=owners[p]
   if(owner>=0)classes|=1<<owner
   adjacent(p,w,h,j=>{if(permit[j]&&!seen[j]&&data.readUInt32BE(j*4)===color){seen[j]=1;q.push(j)}})
  }
  if(classes&(classes-1))for(const p of q)if(seedOwner[p]<0)owners[p]=-2
 }
 // Abstention can cut the originally reachable geodesic route. Each
 // surviving assigned island must still connect to an explicit seed of its
 // own part through pixels assigned to that part (not through residual ink).
 const connected=new Uint8Array(n),queue=[]
 for(const points of seeds)for(const i of points){connected[i]=1;queue.push(i)}
 for(let head=0;head<queue.length;head++){
  const i=queue[head],owner=owners[i]
  adjacent(i,w,h,j=>{if(owners[j]===owner&&!connected[j]){connected[j]=1;queue.push(j)}})
 }
 for(let i=0;i<n;i++)if(owners[i]>=0&&!connected[i])owners[i]=-2
 return owners
}
