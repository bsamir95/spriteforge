import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
import {unzipSync} from 'fflate'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=resolve('sample/blank-asset-benchmark/gazelle'),out=resolve(process.argv[2]??root)
mkdirSync(out,{recursive:true})
const profile=JSON.parse(readFileSync('scripts/blank-asset-benchmark/profile.json','utf8'))
const app=studio({database:':memory:'})
const W=48,H=48,dirs=['down','left','right','up']
const P={ink:'#342a32',shade:'#503c42',dark:'#694936',brown:'#896047',tan:'#b47b52',gold:'#d9a36a',cream:'#eac58a',nose:'#51505b',horn:'#6b6870',tip:'#8a8580',pale:'#f1d79a',grass:'#28483d',earth:'#3e6548'}
const hashes=b=>createHash('sha256').update(b).digest('hex')
const start=performance.now(),counts={},strokeCounts={},refs={}
let projectId
async function call(tool,args={},pid=projectId){
 counts[tool]=(counts[tool]??0)+1
 const r=await app.call(tool,{...(pid?{projectId:pid}:{}),...args})
 return r.result
}
const poly=(c,points)=>({kind:'polygon',filled:true,color:P[c],points})
const line=(c,points,size=1)=>({kind:'pencil',color:P[c],points,size})
const dot=(c,x,y)=>line(c,[[x,y]])
const mirror=(o)=>({...o,points:o.points.map(([x,y])=>[W-1-x,y])})
const transform=(ops,fn)=>ops.map(o=>({...o,points:o.points.map(fn)}))
const sideBody=left=>{
 const v=[
  // Lean ungulate: raised withers, shallow descending loin, tucked abdomen, rounded haunch.
  poly('ink',[[8,21],[10,18],[14,18],[18,19],[25,18],[28,16],[31,17],[33,20],[33,24],[30,28],[27,30],[24,28],[18,28],[15,27],[12,29],[8,27],[6,24]]),
  poly('brown',[[9,21],[11,19],[14,19],[18,20],[25,19],[28,17],[31,18],[32,21],[32,24],[30,27],[27,29],[25,27],[18,27],[15,26],[12,28],[9,26],[7,24]]),
  poly('tan',[[9,21],[12,19],[15,19],[19,20],[25,19],[28,18],[30,18],[31,20],[30,24],[27,26],[23,25],[18,24],[14,24],[11,25],[9,24]]),
  poly('gold',[[10,20],[13,19],[17,20],[21,20],[26,19],[28,18],[29,20],[27,22],[23,23],[18,22],[14,22],[11,23]]),
  // Flank stripe follows the tuck rather than a long perfectly flat bar.
  poly('dark',[[10,24],[13,23],[17,24],[21,25],[25,24],[30,22],[30,24],[27,26],[23,27],[18,26],[14,25],[11,26]]),
  poly('cream',[[13,25],[18,26],[22,27],[25,26],[28,26],[26,28],[22,28],[18,27],[14,26]]),
  line('tan',[[10,21],[9,23],[10,25]]),line('brown',[[30,21],[30,24],[29,25]]),
  line('gold',[[12,20],[15,20]]),dot('gold',24,20)
 ]
 if(!left)return [...v, line('gold',[[10,20],[9,21]])]
 return [...v.map(mirror),line('cream',[[17,19],[19,19]]),line('brown',[[34,21],[36,23]])]
}
const sideHead=(left,bob=0,blink=false)=>{
 const v=[
  // Ear tips and two slim swept horns, followed by tapered neck/head.
  poly('ink',[[34,12],[32,10],[31,7],[30,5],[31,2],[32,3],[32,6],[34,9],[36,10],[36,12]]),
  line('horn',[[32,8],[31,6],[31,4]]),
  poly('ink',[[37,12],[35,9],[35,6],[34,4],[35,2],[36,3],[36,6],[37,8],[39,10],[39,12]]),
  line('tip',[[36,8],[35,5],[35,3]]),
  poly('ink',[[32,11],[29,9],[29,7],[33,8],[36,11]]),
  poly('tan',[[30,8],[33,9],[34,11],[32,10]]),
  poly('ink',[[33,9],[37,9],[40,11],[42,14],[42,17],[39,18],[36,17],[34,19],[33,23],[31,26],[28,25],[27,22],[29,18],[30,14]]),
  poly('brown',[[33,10],[37,10],[39,12],[41,14],[41,16],[38,17],[35,16],[33,19],[32,22],[30,25],[28,24],[29,20],[31,15]]),
  poly('tan',[[33,11],[37,11],[39,12],[40,14],[38,16],[35,15],[33,18],[32,21],[30,23],[29,22],[30,18],[31,15]]),
  poly('gold',[[33,11],[35,10],[37,11],[38,12],[37,14],[35,14],[33,16],[31,20],[31,18],[32,14]]),
  line('cream',[[38,12],[39,13],[39,14]]),
  line('cream',[[35,17],[34,18],[33,20],[32,23]]),
  line('dark',[[38,13],[39,14]]),
  line('ink',[[40,15],[41,15],[41,16]]),dot('brown',39,16),
  ...(blink?[line('ink',[[36,13],[37,13]])]:[dot('ink',36,12),dot('pale',35,12)]),
  poly('ink',[[33,10],[30,10],[28,9],[29,12],[31,13],[34,12]]),
  line('gold',[[29,10],[31,11]]),
 ]
 const moved=transform(v,([x,y])=>[x,y+(y<=17?bob:0)])
 if(!left)return moved
 return [...moved.map(mirror),line('cream',[[9,12+bob],[11,11+bob]]),line('dark',[[16,15+bob],[16,17+bob]])]
}
const axleBody=(back)=>{
 // Foreshortened trunk with narrow fore-chest and broad rear hip. A long
 // neck is visible between head and shoulder; the silhouette is not a person.
 const center=back?[
  poly('ink',[[20,17],[27,17],[29,20],[32,22],[33,25],[31,30],[27,32],[21,32],[17,30],[15,25],[16,22],[19,20]]),
  poly('brown',[[20,18],[27,18],[29,21],[32,23],[32,25],[30,29],[27,31],[21,31],[18,29],[16,25],[17,23],[19,21]]),
  poly('tan',[[20,19],[25,19],[28,21],[30,23],[31,25],[29,28],[27,29],[21,29],[18,27],[17,25],[19,22]]),
  poly('gold',[[19,23],[21,21],[24,21],[28,22],[28,24],[25,25],[21,25],[19,26],[18,25]]),
  poly('cream',[[19,25],[21,24],[23,25],[25,25],[27,24],[30,25],[29,28],[27,29],[21,29],[19,28]]),
  poly('dark',[[23,25],[25,24],[26,26],[25,29],[24,30],[23,28]]),dot('ink',24,29),line('brown',[[29,22],[30,24],[29,25]])
 ]:[
  poly('ink',[[21,15],[26,15],[28,19],[28,22],[31,24],[32,27],[30,30],[26,31],[22,31],[18,30],[16,27],[17,24],[20,22],[20,19]]),
  poly('brown',[[21,16],[26,16],[27,20],[27,23],[30,25],[30,27],[29,29],[26,30],[22,30],[19,29],[17,27],[18,25],[21,22],[21,19]]),
  poly('tan',[[22,16],[25,16],[26,19],[26,23],[28,25],[28,28],[25,29],[22,29],[20,28],[19,25],[22,22]]),
  poly('gold',[[22,17],[24,16],[25,19],[24,22],[22,24],[21,23],[22,20]]),
  poly('cream',[[22,20],[24,20],[25,23],[26,26],[25,28],[22,28],[21,25],[22,23]]),
  line('gold',[[19,25],[19,27]]),line('dark',[[29,25],[30,27],[28,29]])
 ]
 return center
}
const axleHead=(back,bob=0,blink=false)=>{
 const base=[
   poly('ink',[[20,12],[18,9],[17,6],[17,4],[19,2],[20,3],[19,5],[19,7],[21,10],[22,11]]),
   line('horn',[[18,5],[18,7],[20,10]]),
   poly('ink',[[26,12],[28,9],[29,6],[29,4],[27,2],[26,3],[27,5],[27,7],[25,10],[24,11]]),
   line('horn',[[28,5],[28,7],[26,10]]),
   poly('ink',[[20,11],[17,8],[14,8],[15,11],[17,13],[20,13]]),
   poly('tan',[[16,9],[18,11],[19,12],[17,11]]),
   poly('ink',[[27,11],[30,8],[33,8],[32,11],[30,13],[27,13]]),
   poly('brown',[[31,9],[30,10],[28,12],[30,11]]),
   poly('ink',[[21,9],[26,9],[28,12],[28,15],[26,18],[24,20],[22,20],[20,18],[19,15],[19,12]]),
   poly('brown',[[21,10],[26,10],[27,13],[27,15],[25,18],[23,19],[21,18],[20,15],[20,12]]),
   poly('tan',[[21,10],[25,10],[26,12],[26,15],[24,18],[22,18],[21,15],[21,12]]),
   poly('gold',[[21,11],[24,10],[25,12],[24,14],[22,14],[21,13]])
 ]
 if(back){
   base.push(line('brown',[[22,13],[22,16],[23,18]]),line('gold',[[21,14],[21,16]]),line('dark',[[26,13],[25,17]]))
 }else{
   base.push(poly('cream',[[21,14],[23,14],[25,13],[25,15],[24,18],[23,19],[22,18],[21,16]]),
   line('dark',[[20,13],[21,15]]),line('dark',[[27,13],[26,15]]),
   ...(blink?[line('ink',[[20,13],[21,13]]),line('ink',[[26,13],[27,13]])]:[dot('ink',20,12),dot('ink',27,12),dot('pale',21,12),dot('pale',26,12)]),
   line('ink',[[22,18],[24,18]]),dot('pale',22,15),dot('brown',24,17))
 }
 return transform(base,([x,y])=>[x,y+(y<=17?bob:0)])
}
// Auditable, authored cyclic foot trajectories. Hind->same-side fore->opposite hind->fore.
// Offset 0, 6, 4, 2 on 8 samples gives contact at ticks 0,2,4,6 respectively.
// 6 stance samples and 2 swing samples, fixed near/far ground baseline.
const stepX=[4,3,1,0,-2,-4,-2,2],lift=[0,0,0,0,0,0,3,2]
const gaitOffsets={nearHind:0,nearFore:6,farHind:4,farFore:2}
const gt=(phase,offset,idle)=>idle?{x:0,lift:0,contact:true,phase:null}:{x:stepX[(phase+offset)%8],lift:lift[(phase+offset)%8],contact:lift[(phase+offset)%8]===0,phase:(phase+offset)%8}
const sideLimb=(kind,near,phase,idle,left)=>{
 const hind=kind==='hind', t=gt(phase,gaitOffsets[(near?'near':'far')+(hind?'Hind':'Fore')],idle),
  hx=hind?(near?12:15):(near?29:31),hy=near?25:24,base=near?40:36,
  fx=hx+t.x,fy=base-t.lift
 let ops=[]
 if(hind){
   const knee=[hx+2,hy+4],hock=[hx-1+Math.trunc(t.x/2),fy-5]
   ops.push(poly('ink',[[hx-2,hy-1],[hx+2,hy-2],[hx+4,hy+2],[knee[0]+1,knee[1]+2],[hock[0]+1,hock[1]],[fx+1,fy-1],[fx+1,fy],[fx-1,fy],[fx-2,fy-2],[hock[0]-1,hock[1]],[knee[0]-1,knee[1]+1],[hx-2,hy+3]]),
    line(near?'tan':'brown',[[hx,hy],[hx+2,hy+3],[knee[0],knee[1]],[hock[0],hock[1]],[fx,fy-2]]),
    line(near?'gold':'brown',[[hx-1,hy],[hx+1,hy+2]]))
 }else{
   const knee=[hx+Math.trunc(t.x/2)-1,hy+6]
   ops.push(poly('ink',[[hx-2,hy-2],[hx+1,hy-2],[hx+2,hy+2],[knee[0]+1,knee[1]],[fx+1,fy-1],[fx+1,fy],[fx-1,fy],[fx-2,fy-2],[knee[0]-1,knee[1]],[hx-2,hy+3]]),
    line(near?'tan':'brown',[[hx,hy],[knee[0],knee[1]],[fx,fy-2]]),
    line(near?'gold':'brown',[[hx-1,hy],[hx-1,hy+3]]))
 }
 ops.push(line('ink',[[fx-1,fy],[fx+1,fy]]),dot('shade',fx-1,fy-1))
 const feet=[left?W-1-fx:fx,fy]
 return {ops:left?ops.map(mirror):ops,foot:feet,...t}
}
const axleLimb=(limb,leftLeg,near,phase,idle,back)=>{
 const anatomical=(leftLeg?'near':'far')+(limb==='hind'?'Hind':'Fore')
 const t=gt(phase,gaitOffsets[anatomical],idle),side=leftLeg?-1:1
 // Far pair is visibly wider, shorter projected y and lower contrast.
 const hx=24+side*(near?4:9),hy=near?29:25,base=near?40:36
 const fx=hx+side*(near?1:0)+Math.trunc(t.x/2),fy=base-t.lift
 const kneeX=hx+(limb==='hind'?side:0),kneeY=hy+4
 const ops=[poly('ink',[[hx-1,hy-1],[hx+1,hy-1],[hx+2,hy+2],[kneeX+1,kneeY],[fx+1,fy-1],[fx+1,fy],[fx-1,fy],[fx-2,fy-2],[kneeX-1,kneeY],[hx-1,hy+2]]),
   line(near?'tan':'brown',[[hx,hy],[kneeX,kneeY],[fx,fy-2]]),
   line(near?'gold':'brown',[[hx-1,hy],[hx-1,hy+2]]),
   line('ink',[[fx-1,fy],[fx+1,fy]])]
 return {ops,foot:[fx,fy],...t}
}
function shadow(side){
 return side?[poly('grass',[[9,38],[13,37],[32,37],[35,39],[31,41],[13,41],[9,40]])]:[poly('grass',[[16,38],[20,36],[29,36],[33,38],[30,41],[20,41],[16,40]])]
}
function tail(side,left,back,phase,idle){
 if(!side)return back?[line('ink',[[24,25],[25,27],[24,29]]),line('brown',[[24,25],[25,26]]),dot('ink',24+(phase===4?1:0),29)]:[]
 const liftY=idle?0:phase===3||phase===4?-1:0
 const ops=[poly('ink',[[8,20],[7,19],[5,18+liftY],[4,20+liftY],[6,22],[8,22]]),line('brown',[[7,20],[5,19+liftY]]),dot('ink',4,20+liftY)]
 return left?ops.map(mirror):ops
}
async function drawOps(assetId,layerId,ops,frame){
 if(!ops.length)return
 const steps=ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o,...(frame===undefined?{}:{frame})}}))
 strokeCounts[assetId]=(strokeCounts[assetId]??0)+ops.length
 for(let i=0;i<steps.length;i+=100)await call('workflow.batch',{steps:steps.slice(i,i+100)})
}
function pngWrite(name,data){writeFileSync(join(out,name),Buffer.from(data,'base64'))}
function decode(data){return PNG.sync.read(Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))}
function shaRGBA(b){return hashes(b.data)}
const paletteSet=new Set(profile.palette.map(x=>x.slice(1).toLowerCase()))
function stats(b){let opaque=0,partial=0,minx=W,miny=H,maxx=-1,maxy=-1,colors=new Set;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(y*W+x)*4,a=b.data[i+3];if(a===0)continue;if(a!==255)partial++;opaque++;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);colors.add(b.data.subarray(i,i+3).toString('hex'))}assert.equal(partial,0);assert.ok([...colors].every(c=>paletteSet.has(c)));return{opaque,bounds:[minx,miny,maxx,maxy],colors:[...colors].sort(),rgba:shaRGBA(b)}}
function board(views,frames,scale=1){
 const width=W*frames.length,height=H*views.length,b=new PNG({width:width*scale,height:height*scale})
 // Muted background for readable native scale, nearest-neighbor display only.
 for(let k=0;k<b.data.length;k+=4){b.data[k]=64;b.data[k+1]=90;b.data[k+2]=70;b.data[k+3]=255}
 for(let row=0;row<views.length;row++)for(let col=0;col<frames.length;col++){
  const img=refs[views[row]][frames[col]].image
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(img.data[(y*W+x)*4+3])for(let yy=0;yy<scale;yy++)for(let xx=0;xx<scale;xx++){
   const si=(y*W+x)*4,di=((row*H*scale+y*scale+yy)*b.width+col*W*scale+x*scale+xx)*4
   img.data.copy(b.data,di,si,si+4)
  }
 }
 return PNG.sync.write(b)
}
try{
 projectId=(await call('project.create',{name:'Rustwater · original gazelle walk'},null)).id
 await call('style.update',{patch:profile})
 const members={},views={},gait={},layerNames=['Ground contact shadow','Far pair · hand-authored cels','Torso & coat · native pixels','Near pair · hand-authored cels','Neck, head, horns & tail · native cels']
 for(const direction of dirs){
  const side=direction==='left'||direction==='right',left=direction==='left',back=direction==='up'
  const r=await call('asset.create',{name:'Ceyran · '+direction,width:W,height:H,category:'Animals'}),assetId=r.assetId
  views[direction]={kind:'asset',assetId};members[direction]=assetId
  const layers=[r.asset.layers[0].id]
  await call('layer.update',{assetId,layerId:layers[0],patch:{name:layerNames[0]}})
  for(const n of layerNames.slice(1))layers.push((await call('layer.create',{assetId,name:n})).layerId)
  await call('asset.update',{assetId,patch:{pivot:[.5,40/H],anchor:[.5,40/H],tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter'}})
  await drawOps(assetId,layers[0],shadow(side))
  await drawOps(assetId,layers[2],side?sideBody(left):axleBody(back))
  // Create all timeline cells before drawing so none contains a copied leg/head.
  await call('timeline.frame',{assetId,index:0,action:'update',tag:'Idle',duration:550})
  for(let i=1;i<10;i++){
   await call('timeline.frame',{assetId,index:i-1,action:'insert'})
   await call('timeline.frame',{assetId,index:i,action:'update',tag:i<2?'Idle':'Walk',duration:i<2?190:110})
  }
  gait[direction]=[]
  for(let frame=0;frame<10;frame++){
   const idle=frame<2,phase=idle?0:frame-2,blink=frame===1,bob=idle?0:[0,0,1,1,0,0,-1,-1][phase]
   const legs={},far=[],near=[]
   if(side){
    for(const [key,kind,n] of [['farHind','hind',false],['farFore','fore',false],['nearHind','hind',true],['nearFore','fore',true]]){
     const k=sideLimb(kind,n,phase,idle,left);legs[key]={foot:k.foot,phase:k.phase,contact:k.contact};(n?near:far).push(...k.ops)
    }
   }else{
    for(const [key,kind,l,n] of [['farLeft',back?'fore':'hind',true,false],['farRight',back?'fore':'hind',false,false],['nearLeft',back?'hind':'fore',true,true],['nearRight',back?'hind':'fore',false,true]]){
     const k=axleLimb(kind,l,n,phase,idle,back);legs[key]={foot:k.foot,phase:k.phase,contact:k.contact};(n?near:far).push(...k.ops)
    }
   }
   await drawOps(assetId,layers[1],far,frame)
   await drawOps(assetId,layers[3],near,frame)
   await drawOps(assetId,layers[4],side?[...tail(side,left,back,phase,idle),...sideHead(left,bob,blink)]:[...axleHead(back,bob,blink),...tail(side,left,back,phase,idle)],frame)
   gait[direction].push({frame,phase:idle?null:phase,legs,contactCount:Object.values(legs).filter(v=>v.contact).length})
  }
  await call('timeline.clip',{assetId,tag:'Idle',direction,loop:true,order:[0,1]})
  await call('timeline.clip',{assetId,tag:'Walk',direction,loop:true,order:[2,3,4,5,6,7,8,9]})
  refs[direction]=[]
  for(let i=0;i<10;i++){
   const img=(await call('render.preview',{assetId,frame:i})).data,b=decode(img)
   pngWrite(direction+'-'+i+'.png',img)
   refs[direction].push({image:b,meta:stats(b)})
  }
  assert.equal(new Set(refs[direction].slice(2).map(x=>x.meta.rgba)).size,8,direction+' unique walk')
  const aidle=(await call('export.asset',{assetId,format:'gif',tag:'Idle',scale:4})).data,walk=(await call('export.asset',{assetId,format:'gif',tag:'Walk',scale:4})).data
  pngWrite(direction+'-idle.gif',aidle)
  pngWrite(direction+'-walk.gif',walk)
  console.log(direction,'drawing completed')
 }
 // Distinct direct native views, no raster reflection post-process.
 const reflected=(p,q)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=(y*W+(W-1-x))*4;if(!p.data.subarray(i,i+4).equals(q.data.subarray(j,j+4)))return false}return true}
 const facingHashes=dirs.map(d=>refs[d][0].meta.rgba);assert.equal(new Set(facingHashes).size,4)
 const leftRightExactMirror=reflected(refs.left[0].image,refs.right[0].image);assert.equal(leftRightExactMirror,false)
 const set=await call('character.create_direction_set',{name:'Original gazelle · four views',views})
 const linked=set.directionSet.members
 const bundle=await call('character.export_direction_set',{assetId:set.assetId,tags:['Idle','Walk'],columns:10})
 pngWrite('gazelle-directional.zip',bundle.data)
 const zip=unzipSync(Buffer.from(bundle.data,'base64'));writeFileSync(join(out,'export-files.json'),JSON.stringify(Object.keys(zip),null,2))
 // Verify the linked copy and every editable source frame retained exact pixels.
 for(const d of dirs){
  const inspect=(await call('asset.inspect',{assetId:linked[d]})).asset
  assert.equal(inspect.frames.length,10);assert.equal(inspect.layers.length,5)
  for(let i=0;i<10;i++)assert.equal(shaRGBA(decode((await call('render.preview',{assetId:linked[d],frame:i})).data)),refs[d][i].meta.rgba)
 }
 // All assets kept layered. Portable round-trip; no generator or import of artwork.
 const portable=await call('project.export_file',{assetIds:Object.values(linked)})
 pngWrite('gazelle.spriteforge',portable.data)
 const reopened=(await call('project.import_file',{data:portable.data,name:'Gazelle roundtrip'})).id
 for(const d of dirs){
  const a=(await call('asset.inspect',{assetId:linked[d]},reopened)).asset
  assert.equal(a.frames.length,10);assert.equal(a.layers.length,5)
  for(let i=0;i<10;i++)assert.equal(shaRGBA(decode((await call('render.preview',{assetId:linked[d],frame:i},reopened)).data)),refs[d][i].meta.rgba)
 }
 writeFileSync(join(out,'idle-board-1x.png'),board(dirs,[0,1],1));writeFileSync(join(out,'idle-board-4x.png'),board(dirs,[0,1],4))
 writeFileSync(join(out,'walk-board-1x.png'),board(dirs,[2,3,4,5,6,7,8,9],1));writeFileSync(join(out,'walk-board-4x.png'),board(dirs,[2,3,4,5,6,7,8,9],4))
 // Actual playable package export, on a *new* same-profile native terrain.
 const grid=['00000000','00000000','11111111','11111111','00000000','00000000']
 const map=(await call('tileset.save',{name:'Gazelle QA meadow',materialPair:'grass-soil',seed:571,grid})).assetId
 const scene={mapId:map,spawn:[3,2],player:{assetId:set.assetId,anchorMode:'authored',walkSpeed:18},blocked:[],props:[]}
 const preview=await call('scene.stage.preview',{scene})
 pngWrite('gazelle-scene-native.png',preview.data)
 const scenePackages={}
 for(const target of ['godot','phaser']){
  const p=await call('scene.stage.export',{scene,target})
  const bytes=Buffer.from(p.data,'base64')
  const z=unzipSync(bytes),jsonKey=target==='godot'?'scene.json':'assets/scene.json'
  const manifest=JSON.parse(Buffer.from(z[jsonKey]))
  assert.deepEqual(manifest.player.anchor,[24,40]);assert.deepEqual(Object.keys(manifest.player.views).sort(),[...dirs].sort())
  for(const d of dirs){
   const seq=manifest.player.views[d],all=[...seq.idle,...seq.walk]
   assert.equal(all.length,10)
   for(let i=0;i<10;i++){
    const path=target==='godot'?all[i].image:'assets/'+all[i].image
    assert.equal(shaRGBA(decode(Buffer.from(z[path]))),refs[d][i].meta.rgba)
    assert.equal(all[i].duration,i===0?550:i===1?190:110)
   }
  }
  pngWrite('gazelle-'+target+'.zip',p.data)
  scenePackages[target]={sha256:hashes(bytes),bytes:bytes.length,frameEntries:40,verifiedAnchor:[24,40],allFramesExact:true,runtimeExecuted:false}
 }
 // Verify no hidden automatic rig pretence: generic skeleton primitives exist,
 // but this art uses manual frame cels/feet. Small separate technical rig only.
 const rid=(await call('asset.create',{name:'Quadruped IK topology probe only',width:48,height:48,category:'Internal QA'})).assetId
 await call('skeleton.add_bone',{assetId:rid,boneId:'trunk',offset:[24,23]})
 for(const [name,x] of [['frontLeft',-3],['frontRight',3],['hindLeft',-10],['hindRight',10]]){
  await call('skeleton.add_bone',{assetId:rid,boneId:name+'Upper',parentId:'trunk',offset:[x,1]})
  await call('skeleton.add_bone',{assetId:rid,boneId:name+'Lower',parentId:name+'Upper',offset:[0,7]})
  await call('skeleton.add_bone',{assetId:rid,boneId:name+'Hoof',parentId:name+'Lower',offset:[0,7]})
  await call('skeleton.add_chain',{assetId:rid,chainId:name,upperId:name+'Upper',lowerId:name+'Lower',endId:name+'Hoof',bend:name.includes('hind')?-1:1})
  await call('skeleton.target',{assetId:rid,index:0,chainId:name,target:[24+x,37]})
 }
 const topology=(await call('asset.inspect',{assetId:rid})).asset.skeleton
 assert.equal(topology.chains.length,4)
 // No claimed quadruped rendering or automatic gait from this separate topology probe.
 const walkSummary=Object.fromEntries(dirs.map(d=>[d,refs[d].map(x=>x.meta)]))
 const report={
  target:'gazelle',originalBlankNative:true,canvas:[W,H],directionOrder:dirs,framesPerDirection:10,idleFrames:2,walkFrames:8,uniqueWalkFrames:8,durationMs:{idle:[550,190],walk:110},layers:layerNames.length,layerNames,
  facingHashes,leftRightExactMirror,strokeOperations:Object.values(strokeCounts).reduce((a,b)=>a+b,0),tools:counts,callCount:Object.values(counts).reduce((a,b)=>a+b,0),elapsedMs:Math.round(performance.now()-start),
  sharedStyleLocked:true,palette:profile.palette,linkedExport:true,portableExactAllFrames:true,renderedPngFiles:40,actualRuntimeExecuted:false,scenePackages,sceneNativeSha256:hashes(Buffer.from(preview.data,'base64')),
  artScope:'Manual layered 4-direction sprite cels. Side views redraw through symmetric authored geometry with world-left highlights, not raster flips. Forward/back views independently drawn. Contact-only shadow fixed, visible hooves share a baseline for grounded phases per projected pair. Contact plan is authored in-place; ground-lock at engine speed was not calibrated.',
  rigProbe:{customBones:topology.bones.length,customChains:topology.chains.length,allFourTargetsAccepted:true,artBoundToRig:false,gap:'Generic static skeleton and chain authoring accepts four leg chains. No automatic quadruped gait preset/retarget path; existing character templates are humanoid. Scene-stage animated assets cannot be added as NPC props (actual attempt rejected with Choose a static prop sprite up to 256×256); linked creature accepted as player instead. Actual art deliberately uses manually authored frame cels, not fake FK/IK animation.'},
  referencePrinciples:['https://nationalzoo.si.edu/animals/news/how-do-you-weigh-gazelle','https://www.slynyrd.com/blog/2020/1/23/pixelblog-25-motion-cycles','https://pmc.ncbi.nlm.nih.gov/articles/PMC7805771/'],gait,frameStats:walkSummary,artScore:null,reward:null
 }
 writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify({target:report.target,frames:40,callCount:report.callCount,strokeOperations:report.strokeOperations,elapsedMs:report.elapsedMs,linked:report.linkedExport,rig:report.rigProbe}))
}finally{await app.close()}
