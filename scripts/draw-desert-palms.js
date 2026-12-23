import {studio} from '../sdk.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const target=resolve(process.argv[2]||'sample/asset-production-pro/pilot7-botany');mkdirSync(target,{recursive:true})
const app=studio({database:':memory:'})
const projectId=(await app.call('project.create',{name:'Silk Road · Palm family'})).result.id
const go=(tool,args={})=>app.call(tool,{projectId,...args}).then(r=>r.result)
const C={ink:'#382A32',umber:'#5C3E3D',bark:'#845748',barkL:'#A87558',honey:'#D09B6B',sand:'#ECD0A0',cream:'#F9E5BD',clayD:'#864940',clay:'#AE6250',clayL:'#D38966',clayH:'#E6AA78',rockD:'#6B5B52',rock:'#9B826A',rockL:'#C3A17B',rockH:'#E0C293',deep:'#28494B',teal:'#3D6664',jade:'#658A79',sage:'#9DB49A',greenD:'#4E6146',green:'#747C49',greenL:'#A3A05E',greenH:'#C4BA7D',iron:'#695B68',ironL:'#9D8A8A',silver:'#CDB99C'}
await go('style.update',{patch:{locked:true,palette:Object.values(C),tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
const assets=[]
const file=(name,buffer)=>writeFileSync(join(target,name),buffer)
const rnd=([x,y])=>[Math.round(x),Math.round(y)]
function pen(offsetX=0){
 const ops=[]
 const p=(ink,points)=>{points=points.map(q=>rnd([q[0]+offsetX,q[1]]));ops.push({kind:'polygon',filled:true,color:C[ink],points})}
 const l=(ink,...points)=>ops.push({kind:'pencil',color:C[ink],points:points.map(q=>rnd([q[0]+offsetX,q[1]]))})
 return {ops,p,l}
}
async function drawAsset(spec,painting){
 const {asset}=await go('asset.create',{name:spec.name,width:spec.width,height:spec.height,category:'Desert nature'})
 const id=asset.id,record={...spec,layers:[],operations:[]}
 const normalized=[spec.foot[0]/spec.width,spec.foot[1]/spec.height]
 await go('asset.update',{assetId:id,patch:{anchor:normalized,pivot:normalized,collision:spec.collision,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','desert','nature','silk-road'],description:'Original native editable crisp pixel art, warm desert palette, upper-left sunlight.'}})
 for(const [i,[name,fn]] of painting.entries()){
  const layerId=i===0?asset.layers[0].id:(await go('layer.create',{assetId:id,name})).layerId
  if(i===0)await go('layer.update',{assetId:id,layerId,patch:{name}})
  const stroke=pen(spec.offsetX??0);fn(stroke)
  record.layers.push({id:layerId,name});record.operations.push({layer:name,strokes:stroke.ops})
  for(let j=0;j<stroke.ops.length;j+=80)await go('workflow.batch',{steps:stroke.ops.slice(j,j+80).map(o=>({tool:'draw.stroke',args:{assetId:id,layerId,...o}}))})
 }
 const {data}=await go('render.preview',{assetId:id}),png=Buffer.from(data,'base64')
 file(spec.slug+'.png',png)
 const archive=await go('editable_asset.export',{assetId:id})
 file(spec.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
 const check=await go('editable_asset.preview',{data:archive.data})
 assert.equal(check.data,data)
 const pid=(await app.call('project.create',{name:spec.slug+' independent archive restore'})).result.id
 const restored=(await app.call('editable_asset.restore',{projectId:pid,data:archive.data,fingerprint:check.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})).result
 assert.equal((await app.call('render.preview',{projectId:pid,assetId:restored.assetId})).result.data,data)
 const raw=Buffer.from((await go('canvas.read_region',{assetId:id,x:0,y:0,width:spec.width,height:spec.height})).rgba,'base64')
 const allowed=new Set(Object.values(C).map(c=>c.toLowerCase()))
 let opaque=0,minX=spec.width,minY=spec.height,maxX=-1,maxY=-1
 for(let i=0;i<spec.width*spec.height;i++){
  const o=i*4;assert.ok(raw[o+3]===0||raw[o+3]===255)
  if(raw[o+3]){assert.ok(allowed.has('#'+raw.subarray(o,o+3).toString('hex')));opaque++;const x=i%spec.width,y=Math.floor(i/spec.width);minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY)}
 }
 assert.ok(opaque>0&&minX>0&&minY>0&&maxX<spec.width-1&&maxY<spec.height-1)
 const metadata=(await go('asset.inspect',{assetId:id})).asset
 assert.deepEqual(metadata.pivot,normalized);assert.deepEqual(metadata.anchor,normalized);assert.deepEqual(metadata.collision,spec.collision)
 record.bounds=[minX,minY,maxX,maxY];record.opaquePixels=opaque;record.pngSha256=createHash('sha256').update(png).digest('hex')
 assets.push({id,data,record});console.log(spec.slug,record.opaquePixels,record.pngSha256)
}
// Sample an authored centerline in length-space, not a generated texture.
function sample(points,t){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1])),total=lengths.reduce((a,b)=>a+b,0)
 let dist=t*total,idx=0;while(idx<lengths.length-1&&dist>lengths[idx])dist-=lengths[idx++]
 const a=points[idx],b=points[idx+1],s=dist/lengths[idx]
 return {x:a[0]+(b[0]-a[0])*s,y:a[1]+(b[1]-a[1])*s,dx:(b[0]-a[0])/lengths[idx],dy:(b[1]-a[1])/lengths[idx]}
}
// A fern-like full fill would feel artificial; each outer leaflet terminates
// separately with asymmetrical silhouette, slimmer toward the frond's end.
function frond({p,l},points,width,n,lit=1,variation=0){
 const base=lit===0?'deep':'greenD',mid=lit===0?'greenD':lit===1?'green':'greenL'
 const stations=[]
 for(let j=0;j<9;j++){
  const a=sample(points,j/8),w=Math.sin(Math.PI*j/8)**.65*width*.65
  stations.push({a,w})
 }
 p(base,[...stations.map(({a,w})=>[a.x-a.dy*w,a.y+a.dx*w]),...stations.slice().reverse().map(({a,w})=>[a.x+a.dy*w,a.y-a.dx*w])])
 n=Math.min(n,6);for(let j=0;j<n;j++){
  const t=.19+j*.70/(n-1),a=sample(points,t),w=Math.sin(Math.PI*t)**.72*width
  for(const side of [-1,1]){
   const wobble=((j*7+variation*3+side*2)%5-2)*.10
   const wing=w*(1+wobble)*(side===1?.9:1)
   const normal=[-a.dy*side,a.dx*side],bend=side===1?1.8:1.5
   const tip=[a.x+normal[0]*wing+a.dx*bend,a.y+normal[1]*wing+a.dy*bend+1.0]
   const root=[a.x-a.dx*2.2,a.y-a.dy*2.2]
   const forward=[a.x+a.dx*2,a.y+a.dy*2]
   const shoulder=[a.x+normal[0]*wing*.6-a.dx*.6,a.y+normal[1]*wing*.6-a.dy*.6]
   p(base,[root,shoulder,tip,forward])
   const q=[a.x+normal[0]*wing*.56+a.dx*.4,a.y+normal[1]*wing*.56+a.dy*.4]
   p(mid,[[a.x-a.dx*.8,a.y-a.dy*.8],q,tip,[a.x+a.dx*.85,a.y+a.dy*.85]])
   
  }
 }
 // Continuous interior surface keeps the frond a single form at native 1x.
 p(mid,[...stations.map(({a,w})=>[a.x-a.dy*w*.63,a.y+a.dx*w*.63]),...stations.slice().reverse().map(({a,w})=>[a.x+a.dy*w*.57,a.y-a.dx*w*.57])])
 // Broad sloping light planes rather than a highlight on each leaflet.
 const midPoint=sample(points,.48),sunSide=(midPoint.dy-midPoint.dx)>=0?1:-1
 if(lit){
   const sections=lit===2?[[.12,.58],[.65,.83]]:[[.18,.51],[.60,.78]]
   for(const [u,v] of sections){
    const line=Array.from({length:5},(_,i)=>{const t=u+(v-u)*i/4,a=sample(points,t),w=Math.sin(Math.PI*t)**.72*width*.48;return {a,w}})
    p(lit===2?'greenH':'greenL',[...line.map(({a,w})=>[a.x-a.dy*sunSide*w,a.y+a.dx*sunSide*w]),...line.slice().reverse().map(({a,w})=>[a.x-a.dy*sunSide*w*.10,a.y+a.dx*sunSide*w*.10])])
   }
 }
 const tip=sample(points,.76);const start=sample(points,.04),middle=sample(points,.42);
 l(lit===0?'greenD':lit===1?'greenL':'greenH',[start.x,start.y],[middle.x,middle.y],[tip.x,tip.y])
}
function crown(brush,x,y,fronds){for(const [dxdy,w,n,lit,v] of fronds)frond(brush,dxdy.map(([dx,dy])=>[x+dx,y+dy]),w,n,lit,v)}
const tall={slug:'date-palm-windward',name:'Windward date palm',width:56,height:88,foot:[30,79],collision:{x:25,y:73,width:11,height:8}}
await drawAsset(tall,[
 ['Ground contact',(b)=>{b.p('rockL',[[24,77],[35,75],[46,77],[49,80],[43,83],[31,84],[22,82],[20,80]]);b.p('rock',[[25,78],[34,77],[42,79],[40,81],[29,82],[23,80]])}],
 ['Bent trunk',(b)=>{
  b.p('umber',[[21,25],[27,25],[29,36],[29,47],[30,57],[34,68],[36,75],[38,78],[35,80],[31,79],[29,81],[25,81],[23,79],[26,76],[27,70],[25,63],[23,57],[22,47],[21,38],[20,32]])
  b.p('bark',[[22,26],[26,27],[28,37],[27,47],[29,58],[33,68],[34,75],[36,78],[32,79],[29,78],[27,80],[25,79],[28,74],[28,69],[26,62],[24,56],[23,46],[22,37]])
  b.p('barkL',[[22,27],[24,27],[25,35],[25,44],[26,54],[28,62],[31,70],[32,75],[29,78],[28,74],[28,68],[26,62],[24,55],[23,46],[22,37]])
  b.l('honey',[23,32],[24,39],[24,45],[25,53],[26,57]);b.l('honey',[27,62],[29,67]);b.l('honey',[30,71],[30,74]);b.l('sand',[27,76],[26,78])
  for(const [x,y] of [[23,34],[23,39],[24,44],[24,49],[25,54],[26,59],[28,64],[29,69],[31,74]]){b.l('umber',[x-1,y],[x+1,y+1],[x+4,y]);b.l('honey',[x,y-1],[x+1,y-1])}
 }],
 ['Back fronds',(b)=>crown(b,24,25,[
  [[[0,0],[3,-12],[9,-18],[16,-17]],3.3,6,0,1],
  [[[0,0],[-1,-11],[-6,-20],[-12,-21]],3.3,7,1,4],
  [[[0,0],[13,-9],[21,-6],[26,1]],3.8,7,0,2],
  [[[0,0],[-11,-6],[-18,-4],[-21,6]],3.5,7,0,3]
 ])],
 ['Sunlit fan',(b)=>crown(b,24,25,[
  [[[0,0],[-7,-12],[-12,-14],[-18,-11],[-20,-4]],4.3,7,2,3],
  [[[0,0],[5,-10],[12,-14],[20,-9],[23,-1]],4.1,8,2,1],
  [[[0,0],[-9,-2],[-17,2],[-20,12],[-18,18]],4.0,8,1,3],
  [[[0,0],[12,1],[22,7],[27,18]],4.0,8,1,2]
 ])],
 ['Crown and dates',(b)=>{
  b.p('greenD',[[20,22],[25,19],[30,23],[30,27],[26,32],[22,31],[19,29]])
  b.p('greenL',[[20,22],[24,21],[27,23],[26,26],[22,27],[19,25]])
  b.l('greenH',[21,22],[24,21],[26,23]);b.p('bark',[[24,28],[28,29],[29,35],[27,38],[24,36],[22,32]])
  b.l('honey',[24,30],[25,32],[24,34]);b.l('clay',[27,31],[26,34],[27,36])
 }],
 ['Front drooping blades',(b)=>crown(b,24,25,[
  [[[0,0],[-4,8],[-6,18],[-11,27]],4.0,8,1,2],
  [[[0,0],[7,7],[10,16],[11,24]],4.5,8,1,4],
  [[[0,0],[-1,-5],[3,-15],[7,-21]],2.4,6,2,1]
 ])]
])
const twins={slug:'date-palm-twin',name:'Twin oasis date palms',width:68,height:72,offsetX:2,foot:[35,64],collision:{x:22,y:58,width:25,height:8}}
await drawAsset(twins,[
 ['Ground contact',(b)=>{b.p('rockL',[[17,61],[28,58],[42,59],[55,63],[57,65],[49,68],[34,69],[19,66],[14,64]]);b.p('rock',[[22,61],[35,61],[46,63],[44,65],[31,67],[21,65]])}],
 ['Far bent trunk',(b)=>{
  b.p('umber',[[43,24],[48,23],[47,36],[43,47],[40,54],[40,60],[44,63],[39,65],[35,64],[32,61],[34,56],[37,47],[39,38],[41,30]])
  b.p('bark',[[44,24],[47,24],[46,35],[42,47],[38,56],[38,60],[42,62],[39,64],[35,63],[34,60],[36,55],[38,47],[40,36]])
  b.p('barkL',[[44,25],[45,26],[44,34],[40,45],[37,54],[36,59],[38,61],[36,62],[35,60],[37,53],[39,43],[41,35],[42,28]])
  b.l('honey',[42,33],[40,42],[38,48]);b.l('honey',[36,56],[35,59])
  for(const [x,y] of [[43,32],[42,37],[40,43],[37,49],[36,55]])b.l('umber',[x-1,y],[x+1,y+1],[x+3,y])
 }],
 ['Far crown',(b)=>{
  crown(b,44,24,[
   [[[0,0],[3,-10],[0,-17],[-5,-20]],3.0,6,0,1],
   [[[0,0],[10,-9],[15,-9],[17,-4]],3.4,6,1,2],
   [[[0,0],[-9,-8],[-14,-6],[-17,0]],3.3,6,0,3],
   [[[0,0],[8,-2],[16,5],[16,13]],3.5,6,1,1],
   [[[0,0],[-8,4],[-12,12],[-14,17]],3.4,6,1,4],
   [[[0,0],[3,6],[4,16],[8,23]],3.5,6,1,3]
  ]);b.p('greenD',[[41,22],[45,21],[48,24],[46,28],[42,27]]);b.l('greenH',[42,23],[45,22])
 }],
 ['Near crooked trunk',(b)=>{
  b.p('umber',[[18,31],[25,29],[25,38],[26,45],[29,52],[30,59],[33,63],[30,66],[26,64],[23,66],[18,65],[21,62],[23,56],[22,50],[19,45],[17,38]])
  b.p('bark',[[19,31],[24,30],[24,38],[25,45],[28,52],[29,59],[31,63],[29,64],[26,63],[23,65],[21,64],[24,60],[24,54],[22,48],[20,44],[18,37]])
  b.p('barkL',[[19,32],[21,31],[22,38],[23,44],[25,49],[26,55],[27,59],[25,62],[23,63],[25,58],[24,52],[22,47],[20,42]])
  b.l('honey',[20,35],[22,42],[24,47]);b.l('honey',[25,53],[25,56]);b.l('sand',[24,61],[22,63])
  for(const [x,y] of [[20,38],[21,43],[23,48],[25,53],[26,58]]){b.l('umber',[x-1,y],[x+1,y+1],[x+4,y]);b.l('honey',[x,y-1],[x+1,y-1])}
 }],
 ['Near broad crown',(b)=>{
  crown(b,21,30,[
   [[[0,0],[-4,-10],[-11,-14],[-16,-9]],3.6,7,0,2],
   [[[0,0],[3,-9],[9,-14],[15,-11]],3.7,7,1,1],
   [[[0,0],[-2,-10],[0,-17],[5,-22]],2.5,6,2,1],
   [[[0,0],[-8,-4],[-16,0],[-18,8],[-16,15]],3.6,7,2,3],
   [[[0,0],[8,-3],[17,0],[21,7],[19,15]],4.1,7,2,3],
   [[[0,0],[-5,6],[-8,14],[-11,22]],3.6,7,1,1],
   [[[0,0],[4,7],[7,16],[6,24]],3.9,7,1,4]
  ])
  b.p('greenD',[[17,28],[21,25],[26,29],[24,34],[20,35],[17,32]])
  b.p('greenL',[[18,28],[21,26],[24,28],[22,30],[19,31]])
  b.l('greenH',[19,29],[21,27],[23,28]);b.p('clayD',[[23,32],[26,33],[27,37],[25,39],[23,36]]);b.l('clayL',[24,34],[25,36])
 }]
])
const agave={slug:'agave-scrub',name:'Desert agave',width:32,height:32,foot:[16,25],collision:{x:10,y:21,width:12,height:5}}
await drawAsset(agave,[
 ['Contact shadow',b=>{b.p('rockL',[[7,24],[12,22],[21,22],[27,26],[21,29],[10,28],[5,26]]);b.p('rock',[[11,24],[20,23],[23,26],[16,27],[9,26]])}],
 ['Succulent leaves',b=>{
  const leaf=(points,hi)=>{b.p('deep',points);const [a,tip,c,d]=points;b.p('teal',[a,tip,c,[d[0]+1,d[1]-1]]);b.l(hi,[16,24],...points.slice(1,2));}
  leaf([[12,23],[9,4],[15,13],[17,25]],'sage')
  leaf([[15,23],[20,2],[20,14],[19,25]],'jade')
  leaf([[12,24],[3,10],[11,16],[17,25]],'jade')
  leaf([[15,23],[28,8],[25,18],[20,26]],'jade')
  b.p('deep',[[15,25],[2,20],[8,20],[12,22],[17,25]])
  b.p('teal',[[5,21],[10,21],[16,24],[12,24]]);b.l('sage',[5,21],[10,22],[15,24])
  b.p('greenD',[[16,25],[29,19],[24,25],[18,27]]);b.p('greenL',[[18,24],[27,20],[23,24],[19,25]])
  b.p('deep',[[14,25],[13,9],[17,16],[19,25],[17,27]])
  b.p('jade',[[14,11],[17,18],[17,25],[15,24]]);b.l('sage',[14,12],[15,18],[16,23])
  b.p('greenD',[[13,23],[16,27],[10,28],[6,27]]);b.p('greenL',[[8,26],[12,24],[14,26],[11,27]])
 }]
])
const exportFile=await go('project.export_file')
file('desert-botany.spriteforge',Buffer.from(exportFile.data,'base64'))
const imported=(await app.call('project.import_file',{data:exportFile.data})).result.id
for(const a of assets)assert.equal((await app.call('render.preview',{projectId:imported,assetId:a.id})).result.data,a.data)
const kit=await go('quality.review_prop_kit',{items:assets.map((a,i)=>({assetId:a.id,...(i===1?{shapeReference:assets[0].id}:{})}))})
file('botany-kit-review.json',JSON.stringify(kit,null,2))
file('desert-botany-recipe.json',JSON.stringify({format:1,palette:Object.values(C),tileSize:32,lighting:'upper-left',assets:assets.map(a=>a.record)},null,2))
console.log(JSON.stringify({nativeOnly:true,roundTrip:true,assets:assets.map(a=>({name:a.record.name,strokes:a.record.operations.reduce((s,x)=>s+x.strokes.length,0),size:[a.record.width,a.record.height],foot:a.record.foot,collision:a.record.collision}))}))
app.close()
