import {studio} from '../../sdk.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {decode} from '../../core/raster.js'

const out=resolve(process.argv[2]??'output/cart-fence');mkdirSync(out,{recursive:true})
const sdk=studio({database:':memory:'})
const P={ink:'#342A32',shadow:'#503C42',dark:'#694936',mid:'#896047',wood:'#B47B52',light:'#D9A36A',shine:'#EAC58A',iron:'#51505B',iron2:'#6B6870',iron3:'#8A8580',metal:'#ADA49A',metalLight:'#D1C5B0',
 green1:'#28483D',green2:'#3E6548',green3:'#58804D',green4:'#79A15A',green5:'#A9BC72',roof1:'#633E49',roof2:'#94534D',roof3:'#BD7459',roof4:'#DE9B70',teal1:'#31535A',teal2:'#47777C',teal3:'#70A2A0',teal4:'#A4C7B8',gold1:'#B18B52',gold2:'#E0B969',gold3:'#F1D79A'}
const commands=[];let projectId
const compact=process.argv.includes('--runs'),pending=[],used=new Set()
let submittedOps=0,compactedGroups=0,submittedBytes=0
async function submit(tool,args={}){
 submittedOps++;submittedBytes+=Buffer.byteLength(JSON.stringify({tool,args}))
 return (await sdk.call(tool,{...(projectId?{projectId}:{}),...args})).result
}
async function flush(){
 if(!pending.length)return
 const batch=pending.splice(0);used.clear()
 if(batch.length===1)await submit('draw.stroke',batch[0].original)
 else{const {assetId,layerId}=batch[0].original
  await submit('draw.pixel_runs',{assetId,layerId,runs:batch.map(b=>b.run)});compactedGroups++
 }
}
function sparse(tool,args){
 if(tool!=='draw.stroke'||args.size!==1||args.opacity!==1||args.pattern!=='solid'||args.filled||typeof args.color!=='string')return null
 const p=args.points
 if(args.kind==='pencil'&&p?.length===1)return {x:p[0][0],y:p[0][1],length:1,color:args.color}
 if(args.kind==='line'&&p?.length===2&&p[0][1]===p[1][1])return {x:Math.min(p[0][0],p[1][0]),y:p[0][1],length:Math.abs(p[0][0]-p[1][0])+1,color:args.color}
 return null
}
async function call(tool,args={},record=true){
 if(record)commands.push({tool,args:structuredClone(args)})
 if(compact&&record){
  const run=sparse(tool,args)
  if(run){
   const ids=Array.from({length:run.length},(_,i)=>run.y+':'+(run.x+i))
   const first=pending[0]?.original
   if((first&&(first.assetId!==args.assetId||first.layerId!==args.layerId))||ids.some(i=>used.has(i)))await flush()
   pending.push({run,original:args});ids.forEach(i=>used.add(i))
   return null // Native draw callers only sequence operations; no result is used.
  }
 }
 await flush()
 return submit(tool,args)
}
async function asset(name,id,width,height,pivot,collision){
 const a=(await call('asset.create',{name,id,width,height,category:'Environment/Props'})).asset
 await call('asset.update',{assetId:id,patch:{pivot,anchor:pivot,collision,tileSize:32,pixelScale:1,worldScale:1,perspective:'2D top-down 3/4',tags:['authored','cozy','wood']}})
 await call('layer.update',{assetId:id,layerId:a.layers[0].id,patch:{name:'Ground shadow',opacity:.35}})
 return {id,shadow:a.layers[0].id}
}
async function layer(a,name){return (await call('layer.create',{assetId:a.id,name})).layerId}
function pen(a,l){
 const draw=(kind,color,points,filled=false,size=1)=>call('draw.stroke',{assetId:a.id,layerId:l,kind,color:P[color]??color,points,filled,size,opacity:1,pattern:'solid'})
 return {rect:(c,x1,y1,x2,y2)=>draw('rectangle',c,[[x1,y1],[x2,y2]],true),
  ell:(c,x1,y1,x2,y2)=>draw('ellipse',c,[[x1,y1],[x2,y2]],true),
  line:(c,...p)=>draw('line',c,p),poly:(c,...p)=>draw('polygon',c,p,true),
  point:(c,x,y)=>draw('pencil',c,[[x,y]])}
}
async function cart(){
 const a=await asset('Oak handcart','native-oak-cart',72,48,[35/72,43/48],{x:15,y:30,width:39,height:13})
 let d=pen(a,a.shadow)
 await d.ell('shadow',12,35,57,43);await d.ell('shadow',22,40,42,46);await d.ell('shadow',39,36,57,43)
 let l=await layer(a,'Far wheel and axle');d=pen(a,l)
 // Far wheel behind the load bed: same physical axle, offset in depth.
 await d.ell('ink',40,23,55,41);await d.ell('dark',41,24,54,40);await d.ell('mid',42,25,53,39)
 await d.ell('ink',44,27,51,37);await d.line('wood',[47,25],[48,39]);await d.line('dark',[42,31],[53,34]);await d.ell('iron',45,30,50,35)
 await d.poly('ink',[23,28],[47,28],[49,30],[48,32],[26,35],[22,33])
 await d.poly('dark',[24,29],[47,29],[48,31],[26,33])
 // Handcart frame and parallel tapered shafts (right/front).
 l=await layer(a,'Axle frame and hand shafts');d=pen(a,l)
 await d.poly('ink',[13,26],[47,30],[56,33],[53,37],[19,33],[12,30])
 await d.poly('dark',[14,27],[47,31],[53,33],[52,35],[19,32],[14,29])
 await d.line('shadow',[21,33],[52,36])
 await d.poly('ink',[42,18],[64,19],[68,20],[68,23],[63,24],[43,22])
 await d.poly('mid',[44,19],[64,20],[67,21],[66,22],[63,23],[44,21])
 await d.line('light',[48,19],[64,20]);await d.rect('dark',65,21,67,22)
 await d.poly('ink',[47,28],[66,30],[70,32],[70,34],[67,36],[47,32])
 await d.poly('mid',[49,29],[66,31],[69,32],[69,33],[67,34],[49,31])
 await d.line('light',[53,30],[66,31]);await d.line('dark',[65,34],[68,34])
 // Open load bed: continuous near side, angled short rear and inner floor.
 l=await layer(a,'Open planked load bed');d=pen(a,l)
 await d.poly('ink',[8,11],[44,13],[54,23],[52,33],[19,31],[8,21])
 await d.poly('dark',[9,12],[44,14],[53,23],[51,32],[19,30],[9,21])
 // Open interior, upper-left far board and visible planked floor.
 await d.poly('mid',[11,13],[43,15],[49,21],[18,20],[11,15])
 await d.poly('dark',[12,15],[43,17],[48,21],[19,20])
 await d.poly('wood',[13,16],[43,18],[48,21],[20,21])
 await d.line('dark',[17,17],[23,20]);await d.line('mid',[26,17],[32,21]);await d.line('dark',[34,18],[40,21])
 await d.poly('mid',[9,12],[17,20],[18,29],[10,21]);await d.poly('wood',[10,13],[17,20],[17,23],[10,17])
 await d.line('dark',[10,18],[17,25]);await d.line('light',[10,13],[16,19])
 // Side boards run longitudinally: 2 planks, lipped upper rim, grain clusters.
 await d.poly('wood',[19,22],[53,24],[51,32],[19,30])
 await d.poly('mid',[19,26],[52,28],[51,32],[19,30])
 await d.line('dark',[19,26],[51,28]);await d.line('light',[23,23],[31,24]);await d.line('light',[43,25],[48,25])
 await d.line('ink',[19,31],[52,33])
 // Broad timber plane with deliberate sparse grain and one shorter board end.
 await d.line('mid',[24,24],[29,24]);await d.line('mid',[39,26],[43,26]);await d.line('dark',[40,30],[45,30]);await d.point('light',33,25)
 // Top rim/back rail and front return: segmented highlights, not yellow edging.
 await d.poly('ink',[8,11],[44,13],[54,23],[52,25],[19,23],[8,14])
 await d.poly('wood',[9,12],[44,14],[52,22],[50,23],[19,22],[9,13])
 // Reopen visible load cavity, keeping rails framing the recessed floor.
 await d.poly('shadow',[12,14],[43,16],[49,21],[19,21])
 // A continuous recessed far wall casts a shadow onto the lower bed; the
 // floor is a distinct lighter plane, with uneven short board joints.
 await d.poly('dark',[13,15],[43,17],[48,21],[20,20])
 await d.poly('mid',[18,17],[42,18],[46,20],[21,20])
 await d.line('wood',[21,18],[27,18]);await d.line('wood',[34,19],[41,19])
 await d.line('dark',[25,17],[28,20]);await d.line('dark',[37,18],[39,20])
 await d.point('shadow',15,16);await d.point('mid',44,19)
 await d.line('light',[10,12],[42,14]);await d.line('light',[20,22],[49,24])
 await d.line('mid',[44,14],[51,21]);await d.point('shine',10,12)
 // End stake and dark iron peg heads reinforce actual construction.
 l=await layer(a,'Brackets and fasteners');d=pen(a,l)
 for(const [x,y,down] of [[20,22,8],[45,24,8]]){
  await d.poly('ink',[x,y],[x+3,y],[x+3,y+down],[x,y+down-1])
  await d.poly('mid',[x+1,y+1],[x+2,y+1],[x+2,y+down-1],[x+1,y+down-1])
  await d.point('iron3',x+1,y+2);await d.point('dark',x+1,y+down-2)
 }
 // Near wheel visibly bears the load. Rim and hard shadow wrap the round form.
 l=await layer(a,'Near wheel and hub');d=pen(a,l)
 await d.ell('ink',21,26,39,45)
 await d.ell('dark',22,27,38,44)
 await d.ell('wood',23,28,37,43)
 // Cut the spoke aperture through this layer only, then place six clean
 // radial spokes. This uses native selection + eraser, not raster injection.
 await call('selection.create_mask',{assetId:a.id,mode:'ellipse',x:25,y:30,width:11,height:12})
 await call('draw.stroke',{assetId:a.id,layerId:l,kind:'eraser',points:[[30,35]],size:16})
 await call('selection.create_mask',{assetId:a.id,mode:'clear'})
 await d.line('mid',[30,29],[30,42]);await d.line('wood',[25,32],[35,39]);await d.line('wood',[25,39],[35,32])
 await d.line('light',[30,29],[30,32]);await d.line('light',[25,32],[28,34]);await d.line('dark',[32,38],[35,39])
 await d.line('light',[27,29],[32,29]);await d.line('light',[23,32],[23,36])
 await d.point('shine',25,30);await d.line('dark',[36,40],[34,42]);await d.point('mid',30,43)
 await d.ell('ink',27,33,33,39);await d.ell('iron2',28,34,32,38);await d.point('metalLight',29,34);await d.point('ink',30,36)
 return a
}
async function fence(){
 const a=await asset('Oak fence straight module','native-oak-fence',32,32,[.5,28/32],{x:0,y:23,width:32,height:5})
 let d=pen(a,a.shadow)
 // Deliberately identical edge columns: a repeated module carries the
 // continuous contact strip and the two half-posts meet into one.
 await d.rect('shadow',0,25,31,27);await d.rect('shadow',13,27,20,29)
 await d.rect('shadow',0,28,3,28);await d.rect('shadow',28,28,31,28)
 let l=await layer(a,'Two continuous rails');d=pen(a,l)
 for(const y of [11,20]){
  await d.rect('ink',0,y,31,y+5);await d.rect('wood',0,y+1,31,y+3)
  await d.rect('mid',0,y+4,31,y+4);await d.line('light',[2,y+1],[12,y+1]);await d.line('light',[20,y+1],[28,y+1])
  await d.line('mid',[6,y+3],[10,y+3]);await d.line('mid',[22,y+3],[25,y+3])
 }
 // Full centre post and the edge half-posts. Edge columns are exactly
 // identical so horizontal tile repetition never produces a seam.
 l=await layer(a,'Centre post and matched edge half-posts');d=pen(a,l)
 await d.poly('ink',[12,7],[15,5],[19,6],[20,8],[20,27],[17,28],[12,27])
 await d.rect('wood',13,9,17,26);await d.rect('mid',18,9,19,26)
 await d.poly('light',[13,7],[15,6],[18,7],[17,8],[13,8]);await d.line('shine',[14,7],[16,7]);await d.point('wood',17,8)
 await d.line('light',[13,10],[13,17]);await d.line('mid',[15,11],[15,15]);await d.line('dark',[16,23],[16,26])
 // Left half is the right face of a post; right half is the left face.
 await d.poly('ink',[0,5],[3,6],[4,8],[4,27],[0,28])
 await d.poly('ink',[31,5],[28,6],[27,8],[27,27],[31,28])
 await d.rect('wood',0,9,1,27);await d.rect('mid',2,9,3,26)
 await d.rect('wood',28,9,31,26);await d.rect('wood',31,9,31,27)
 await d.line('light',[0,6],[2,7]);await d.line('light',[29,7],[31,6]);await d.point('shine',0,6);await d.point('shine',31,6);await d.point('light',30,7)
 await d.line('light',[28,10],[28,16]);await d.line('dark',[2,22],[2,26]);await d.line('mid',[30,18],[30,22])
 // One restrained nail per rail/post, seam columns remain identical.
 l=await layer(a,'Joinery and nail heads');d=pen(a,l)
 for(const y of [13,22]){
   await d.point('dark',16,y);await d.point('iron2',16,y-1)
   await d.point('dark',1,y);await d.point('dark',30,y)
 }
 return a
}
try{
 projectId=(await call('project.create',{name:'Native handcart and fence'})).id
 await call('style.update',{patch:{name:'Cozy village native pixel',primary:'Detailed pixel art',perspective:'2D top-down 3/4',tileSize:32,pixelScale:1,worldScale:1,lighting:'Upper-left',shadow:'Down-right',outline:1,outlineColor:P.ink,palette:Object.values(P),locked:true}})
 const created=[await cart(),await fence()]
 const manifest=[]
 for(const a of created){
  const p=await call('render.preview',{assetId:a.id},false),large=await call('render.preview',{assetId:a.id,scale:3},false)
  const zip=await call('editable_asset.export',{assetId:a.id},false),restored=await call('editable_asset.preview',{data:zip.data},false)
  assert.equal(restored.data,p.data)
  if(a.id==='native-oak-fence'){const image=decode(Buffer.from(p.data,'base64'));for(let y=0;y<image.h;y++)assert.equal(image.data.readUInt32LE(y*image.w*4),image.data.readUInt32LE((y*image.w+image.w-1)*4),'Fence seam row '+y)}
  writeFileSync(out+'/'+a.id+'.png',Buffer.from(p.data,'base64'))
  writeFileSync(out+'/'+a.id+'-3x.png',Buffer.from(large.data,'base64'))
  writeFileSync(out+'/'+a.id+'.sfasset.zip',Buffer.from(zip.data,'base64'))
  const metadata=(await call('asset.inspect',{assetId:a.id},false)).asset
  let artPixels=0,shadowPixels=0
  for(const l of metadata.layers){
   const image=decode(Buffer.from((await call('render.preview',{assetId:a.id,layerId:l.id},false)).data,'base64'))
   for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]){
    const rgb='#'+image.data.subarray(i,i+3).toString('hex').toUpperCase()
    assert.ok(Object.values(P).includes(rgb),rgb)
    if(l.id===a.shadow)shadowPixels++;else{assert.equal(image.data[i+3],255);artPixels++}
   }
  }
  manifest.push({id:a.id,name:metadata.name,layers:metadata.layers.map(l=>({name:l.name,opacity:l.opacity})),pivot:metadata.pivot,collision:metadata.collision,artPixels,shadowPixels,nativePngSha256:createHash('sha256').update(Buffer.from(p.data,'base64')).digest('hex')})
 }
 const project=await call('project.export_file',{},false)
 writeFileSync(out+'/cart-fence.spriteforge',Buffer.from(project.data,'base64'))
 writeFileSync(out+'/commands.json',JSON.stringify(commands,null,2))
 writeFileSync(out+'/manifest.json',JSON.stringify({count:commands.length,submittedOps,submittedBytes,compactedGroups,compact,assets:manifest},null,2))
 console.log(JSON.stringify({commands:commands.length,submittedOps,submittedBytes,compactedGroups,compact,manifest},null,2))
}finally{sdk.close()}
