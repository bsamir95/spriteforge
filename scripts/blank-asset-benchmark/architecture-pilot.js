// Blank native architecture and prop study. Explicit raster tools; no imported art.
// Proof compositing/nearest enlargement only uses core raster helper; all assets drawn by SDK.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {unzipSync} from 'fflate'
const repo=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const profile=JSON.parse(readFileSync(join(repo,'scripts/blank-asset-benchmark/profile.json')))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=b=>Buffer.from(b,'base64')
const c={outline:'#342a32',deep:'#503c42',wood0:'#694936',wood1:'#896047',wood2:'#b47b52',wood3:'#d9a36a',wood4:'#eac58a',stone0:'#51505b',stone1:'#6b6870',stone2:'#8a8580',stone3:'#ada49a',stone4:'#d1c5b0',leaf0:'#28483d',leaf1:'#3e6548',leaf2:'#58804d',leaf3:'#79a15a',leaf4:'#a9bc72',brick0:'#633e49',brick1:'#94534d',brick2:'#bd7459',brick3:'#de9b70',glass0:'#31535a',glass1:'#47777c',glass2:'#70a2a0',glass3:'#a4c7b8',brass:'#b18b52',gold:'#e0b969',goldlight:'#f1d79a'}
const P=(ink,points)=>({kind:'polygon',filled:true,color:c[ink],points})
const R=(ink,x,y,w,h)=>({kind:'rectangle',filled:true,color:c[ink],points:[[x,y],[x+w-1,y+h-1]]})
const L=(ink,points)=>({kind:'pencil',color:c[ink],points})
const layer=(name,...strokes)=>({name,strokes})
const specs=[]
// Anvil horn left, long bright faceplate, narrow waist, flared heel + separate open tongs.
specs.push({slug:'anvil-tongs',name:'Rustwater smithy · anvil and tongs',width:48,height:40,anchor:[24,31],collision:{x:8,y:21,width:29,height:10},layers:[
 layer('Contact shadow',P('leaf0',[[4,29],[11,26],[27,25],[37,28],[45,32],[38,35],[13,35],[4,33]]),P('deep',[[9,30],[18,28],[34,29],[39,32],[30,33],[14,33]])),
 layer('Cast iron silhouette',P('outline',[[4,15],[10,12],[15,10],[34,10],[39,13],[39,17],[34,19],[28,19],[27,23],[29,26],[33,28],[33,32],[10,32],[10,29],[15,26],[17,23],[16,19],[11,19],[4,17]]),
 P('stone0',[[5,15],[11,13],[17,12],[33,12],[38,14],[38,16],[34,18],[27,18],[26,23],[28,27],[32,29],[32,31],[11,31],[11,29],[16,27],[18,23],[17,18],[11,18],[5,16]]),
 P('stone1',[[17,18],[22,18],[23,25],[20,28],[14,29],[16,27],[18,23]]),
 P('stone2',[[12,29],[17,27],[21,28],[26,27],[31,29],[25,30],[14,30]])),
 layer('Forged faceplate and horn',P('stone3',[[5,15],[14,12],[17,11],[34,11],[38,13],[34,15],[16,15],[10,16]]),
 P('stone4',[[13,12],[17,11],[34,11],[36,12],[32,13],[17,13]]),
 L('stone2',[[8,16],[14,16],[16,15],[33,15],[37,14]]),R('stone0',29,12,2,1),L('stone3',[[20,19],[20,23],[18,26]])),
 layer('Separate forged tongs',P('outline',[[33,21],[35,20],[38,22],[40,25],[46,31],[46,33],[44,33],[38,27],[36,24],[33,23]]),P('outline',[[35,22],[36,24],[40,25],[46,25],[47,28],[45,29],[44,27],[39,27],[34,25],[32,24],[31,22],[32,21]]),L('stone2',[[33,22],[35,21],[38,24],[39,26],[45,32]]),L('stone1',[[32,23],[35,24],[39,26],[45,26],[46,27]]),R('stone3',39,25,1,1))
]})
// A compact gatehouse castle silhouette rather than roof generator: two crenellated cylindrical-ish polygon towers,
// rear keep with defensible roofline and entrance, wall plane shading and small slit windows.
const battlement=(x,y,w,ink='stone3')=>{
 const a=[R('outline',x,y+6,w,8),R(ink,x+1,y+7,w-2,6)]
 for(let xx=x;xx<x+w-4;xx+=10){a.push(R('outline',xx,y,7,9),R(ink,xx+1,y+1,5,7),R('stone4',xx+1,y+1,5,1))}
 return a
}
function tower(x,y,w,h){
 const bx=x+w,bottom=y+h
 const center=x+Math.floor(w/2),near=bx-7
 return [
 P('outline',[[x,y+10],[x+5,y+3],[bx-7,y+3],[bx,y+10],[bx,bottom-5],[bx-6,bottom],[x+5,bottom],[x,bottom-5]]),
 P('stone1',[[x+1,y+10],[x+6,y+4],[bx-8,y+4],[bx-1,y+10],[bx-1,bottom-6],[bx-6,bottom-1],[x+5,bottom-1],[x+1,bottom-6]]),
 P('stone2',[[x+2,y+11],[x+7,y+5],[near,y+5],[near,bottom-3],[x+5,bottom-1],[x+2,bottom-5]]),
 P('stone0',[[near,y+8],[bx-1,y+10],[bx-1,bottom-6],[bx-6,bottom-1],[near,bottom-3]]),
 P('stone3',[[x+3,y+8],[x+7,y+4],[bx-8,y+4],[bx-4,y+8],[near,y+11],[x+5,y+11]]),
 ...battlement(x+1,y,w-1,'stone2'),
 R('stone0',x+9,y+23,5,11),R('outline',x+10,y+24,3,9),R('stone3',x+9,y+23,5,1),R('stone3',x+8,y+33,7,1),
 R('stone0',x+9,y+43,5,9),R('outline',x+10,y+44,3,7),R('stone3',x+9,y+51,5,1),
 ...[y+19,y+31,y+44,bottom-9].flatMap((v,i)=>[L('stone1',[[x+2,v],[x+6+i%2*4,v]]),L('stone3',[[x+13,v+1],[x+18,v+1]]),L('stone1',[[x+13,v],[x+18,v]])])
 ]
}
specs.push({slug:'castle',name:'Rustwater · stone gatehouse castle',width:128,height:120,anchor:[64,108],collision:{x:12,y:75,width:105,height:33},layers:[
 layer('Ground and cast shadow',P('leaf0',[[7,96],[17,84],[93,84],[114,93],[126,105],[117,113],[24,116],[7,108]]),P('deep',[[15,99],[26,92],[106,96],[119,105],[109,110],[22,110]])),
 layer('Rear keep · two visible masonry faces',P('outline',[[32,22],[43,10],[84,10],[98,22],[98,73],[84,83],[32,73]]),P('stone1',[[33,23],[44,12],[83,12],[97,23],[97,72],[84,82],[33,72]]),P('stone2',[[34,24],[83,24],[83,80],[34,72]]),P('stone0',[[84,24],[97,23],[97,72],[84,82]]),P('stone3',[[34,22],[44,11],[83,11],[96,22],[84,27],[34,27]]),...battlement(31,15,55),...battlement(84,15,14,'stone1'),R('outline',50,36,5,11),R('stone0',51,38,3,8),R('stone3',49,47,7,2),R('outline',69,36,5,11),R('stone0',70,38,3,8),R('stone3',68,47,7,2),
 L('stone3',[[42,53],[49,53]]),L('stone1',[[57,62],[66,62]]),L('stone3',[[57,63],[66,63]]),L('stone1',[[35,32],[44,32],[44,35]]),L('stone3',[[35,33],[43,33]]),L('stone1',[[57,49],[65,49],[65,52]]),L('stone3',[[57,50],[64,50]]),L('stone1',[[75,30],[82,30]]),L('stone3',[[75,31],[82,31]]),L('stone1',[[87,38],[94,36]]),L('stone1',[[87,55],[95,53]])),
 layer('Curtain wall · raised walkway',P('outline',[[25,59],[34,52],[91,52],[103,60],[103,99],[91,108],[25,103]]),P('stone1',[[26,60],[35,54],[90,54],[102,61],[102,98],[91,107],[26,102]]),P('stone2',[[27,63],[91,63],[91,106],[27,101]]),P('stone0',[[92,63],[102,61],[102,98],[91,107]]),P('stone3',[[27,60],[35,54],[90,54],[101,60],[90,65],[27,65]]),...battlement(28,54,64,'stone3'),
 L('stone1',[[32,78],[45,78]]),L('stone3',[[32,79],[45,79]]),L('stone1',[[76,85],[90,85]]),L('stone3',[[76,86],[90,86]]),L('stone1',[[39,69],[48,69],[48,72]]),L('stone3',[[39,70],[47,70]]),L('stone1',[[80,72],[89,72],[89,75]]),L('stone3',[[80,73],[88,73]]),L('stone1',[[32,88],[41,88],[41,91]]),L('stone3',[[32,89],[40,89]])),
 layer('Left projecting watchtower',...tower(10,49,29,57)),
 layer('Right projecting watchtower',...tower(93,49,26,57)),
 layer('Deep arch and raised oak door',P('outline',[[49,103],[49,83],[54,75],[60,72],[67,72],[74,75],[79,83],[79,103]]),P('stone3',[[51,103],[51,83],[56,77],[61,74],[66,74],[72,77],[77,83],[77,103]]),P('outline',[[54,103],[54,84],[59,78],[64,76],[69,78],[74,84],[74,103]]),P('wood0',[[56,102],[56,85],[60,80],[64,78],[68,80],[72,85],[72,102]]),
 ...[59,63,67].map(x=>L('wood1',[[x,84],[x,102]])),R('deep',56,88,16,2),R('deep',56,97,16,2),R('brass',61,92,2,2),R('brass',66,92,2,2),
 L('stone1',[[54,79],[57,81]]),L('stone1',[[62,74],[62,77]]),L('stone1',[[71,78],[69,81]])),
 layer('Restrained stone wear and banner',R('wood0',63,7,1,23),P('brick0',[[64,8],[79,9],[76,14],[79,18],[64,17]]),P('brick2',[[65,9],[76,10],[73,14],[76,16],[65,16]]),R('gold',68,12,3,2),R('stone3',29,94,5,1),R('stone1',37,91,5,1),R('stone1',84,93,4,1),R('stone3',85,94,4,1),P('leaf0',[[13,100],[18,99],[21,102],[17,104],[13,104]]),P('leaf1',[[14,101],[18,100],[19,102],[16,103]]),R('leaf0',102,102,7,2))
]})
// Greenhouse with roof and front glass panels. Native opaque desaturated glass and reflected pane streaks,
// rather than alpha compositing or claiming true transmission.
specs.push({slug:'greenhouse',name:'Rustwater · timber and glass greenhouse',width:96,height:84,anchor:[48,74],collision:{x:10,y:51,width:76,height:21},layers:[
 layer('Ground contact shadow',P('leaf0',[[7,62],[16,52],[77,52],[91,62],[94,73],[86,79],[13,79],[5,72]]),P('deep',[[12,67],[24,59],[77,61],[87,69],[84,75],[18,76],[9,72]])),
 layer('Foundation, interior and side wall',P('outline',[[9,36],[27,20],[71,20],[86,36],[86,67],[71,75],[9,72]]),P('stone0',[[10,37],[28,22],[70,22],[85,37],[85,66],[71,74],[10,71]]),P('stone3',[[11,64],[70,64],[70,73],[11,70]]),P('stone1',[[71,64],[85,60],[85,66],[71,73]]),P('glass0',[[11,39],[70,39],[70,64],[11,64]]),P('glass1',[[71,39],[85,34],[85,60],[71,64]])),
 layer('Interior vegetation and dim glass reflection',P('leaf0',[[13,58],[18,45],[22,49],[25,43],[30,52],[34,47],[38,58],[36,62],[13,62]]),P('leaf1',[[15,57],[19,47],[22,53],[25,46],[30,54],[34,50],[36,60],[15,61]]),P('leaf0',[[45,57],[48,48],[54,44],[58,51],[61,45],[67,52],[69,62],[45,62]]),P('leaf1',[[46,57],[50,50],[54,47],[58,54],[61,48],[66,54],[68,60],[46,61]]),L('glass2',[[14,43],[20,43],[14,50]]),L('glass2',[[46,43],[53,43],[47,50]]),L('glass1',[[18,58],[34,58]]),L('glass1',[[47,58],[67,58]])),
 layer('Timber glazing bars and side frames',R('wood0',9,37,3,29),R('wood2',10,39,1,24),R('wood0',69,37,3,29),R('wood2',69,40,1,24),R('wood1',12,38,57,3),R('wood3',12,38,57,1),R('wood0',12,62,57,3),R('wood2',12,62,57,1),...([26,43,57].flatMap(x=>[R('wood0',x,40,2,23),R('wood2',x,40,1,22)])),L('wood0',[[72,40],[85,35],[85,61],[72,65],[72,40]]),L('wood2',[[77,38],[77,63]]),L('wood1',[[81,36],[81,61]]),L('wood1',[[72,52],[85,47]])),
 layer('Pitched glass roof · lit left and shaded right planes',P('outline',[[7,38],[26,10],[70,10],[89,34],[72,42],[7,40]]),P('glass0',[[8,38],[27,11],[69,11],[88,34],[72,41],[8,39]]),P('glass2',[[10,37],[27,12],[69,12],[53,35],[10,38]]),P('glass1',[[69,12],[87,34],[72,40],[53,35]]),
 P('glass3',[[14,31],[28,13],[36,13],[22,32]]),P('glass2',[[57,29],[68,14],[76,25],[70,30]]),P('glass3',[[45,13],[48,13],[32,36],[29,36]]),
 ...[27,41,55,69].map(x=>L('wood0',[[x,11],[x-17,37]])),L('wood1',[[27,12],[69,12],[87,34],[72,40],[8,39]]),L('wood3',[[27,12],[69,12]]),L('wood0',[[15,29],[74,28]]),L('wood2',[[14,30],[73,29]]),L('wood0',[[53,35],[72,40]]),L('wood2',[[75,20],[59,36]]),L('wood3',[[8,38],[52,36],[72,40]])),
 layer('Entrance, hardware and foundation stones',R('outline',37,45,15,25),R('wood2',38,46,13,23),R('glass0',40,48,9,17),R('glass2',41,49,2,9),R('wood0',44,48,1,17),R('brass',48,61,2,1),R('wood0',37,68,15,2),R('stone4',35,71,19,2),R('stone2',35,73,19,1),L('stone1',[[13,68],[23,68]]),L('stone2',[[58,69],[66,69]]),R('leaf1',14,71,3,1),R('leaf0',80,67,3,2))
]})
const fencePost={slug:'fence-post',name:'Native cedar fence post',width:12,height:27,anchor:[6,24],collision:{x:2,y:19,width:8,height:5},layers:[
 layer('Cedar post',P('outline',[[2,6],[5,2],[10,5],[10,23],[7,25],[2,23]]),P('wood0',[[3,6],[5,3],[9,5],[9,22],[7,24],[3,22]]),P('wood2',[[3,6],[5,4],[6,5],[6,23],[3,22]]),L('wood3',[[3,6],[5,4],[8,5]]),R('wood1',7,7,1,14))
]}
const fenceRail={slug:'fence-rail',name:'Native cedar rail span',width:26,height:27,anchor:[13,24],collision:{x:0,y:18,width:26,height:4},layers:[
 layer('Two cedar rails',P('outline',[[0,9],[24,9],[25,11],[25,15],[0,15]]),P('wood1',[[0,10],[24,10],[24,14],[0,14]]),R('wood2',0,10,24,2),P('outline',[[0,17],[24,17],[25,18],[25,22],[0,22]]),P('wood0',[[0,18],[24,18],[24,21],[0,21]]),R('wood2',0,18,24,2),L('wood3',[[5,10],[12,10]]),L('wood1',[[9,20],[17,20]]))
]}
const cornerRail={slug:'fence-corner-rail',name:'Native cedar corner return',width:22,height:36,anchor:[11,33],collision:{x:0,y:22,width:22,height:10},layers:[
 layer('Two receding cedar rails',P('outline',[[0,9],[21,0],[21,6],[0,16]]),P('wood1',[[0,10],[20,1],[20,5],[0,15]]),L('wood2',[[0,10],[20,1]]),P('outline',[[0,17],[21,8],[21,14],[0,24]]),P('wood0',[[0,18],[20,9],[20,13],[0,23]]),L('wood2',[[0,18],[20,9]]))
]}
const gateSpan={slug:'fence-gate-span',name:'Native cedar gate with hinge',width:26,height:27,anchor:[13,24],collision:{x:0,y:18,width:26,height:4},layers:[
 layer('Braced gate and hinge',R('outline',0,8,26,15),R('wood0',1,9,24,13),R('wood2',1,10,24,2),R('wood2',1,19,24,2),...([5,10,15,20].map(x=>R('wood1',x,11,2,9))),L('wood2',[[3,20],[22,11]]),L('wood3',[[3,19],[22,10]]),R('deep',2,12,3,2),R('deep',2,18,3,2),R('brass',22,15,2,2))
]}
const metadata=(s)=>({anchor:[s.anchor[0]/s.width,s.anchor[1]/s.height],pivot:[s.anchor[0]/s.width,s.anchor[1]/s.height],collision:s.collision,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter',license:'Original'})
export async function run(out){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),log=[],rows=[],start=performance.now()
 const call=async(tool,args={})=>{
  const begin=performance.now()
  try{const r=await app.call(tool,args);log.push({tool,ms:Math.round((performance.now()-begin)*100)/100,ok:true});return r}
  catch(e){log.push({tool,ms:Math.round((performance.now()-begin)*100)/100,ok:false,error:e.message});throw e}
 }
 try{
  const projectId=(await call('project.create',{name:'Rustwater architecture benchmark'})).result.id
  const full=(t,args={})=>call(t,{projectId,...args}),go=async(t,args={})=>(await full(t,args)).result
  assert.equal((await go('workspace.inspect')).assets.length,0)
  await go('style.update',{patch:profile})
  const save=(n,b)=>writeFileSync(join(out,n),b)
  const read=async id=>bytes((await go('render.preview',{assetId:id})).data)
  const checkAsset=async(id,s,from,started,extra={})=>{
   const native=await read(id),im=decode(native),a=(await go('asset.inspect',{assetId:id})).asset
   assert.deepEqual([im.w,im.h],[s.width,s.height])
   const colors=new Set();let alpha=0
   for(let i=0;i<im.data.length;i+=4){
    assert.ok(im.data[i+3]===0||im.data[i+3]===255)
    if(im.data[i+3]){alpha++;colors.add('#'+im.data.subarray(i,i+3).toString('hex'))}
   }
   assert.ok(alpha>0&&[...colors].every(k=>profile.palette.includes(k)))
   const pack=(await go('editable_asset.export',{assetId:id})).data,preview=await full('editable_asset.preview',{data:pack}),copy=(await go('editable_asset.restore',{data:pack,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})).assetId
   assert.deepEqual(await read(copy),native)
   const b=(await go('asset.inspect',{assetId:copy})).asset
   for(const k of ['anchor','pivot','collision','pixelScale','tileSize','worldScale','perspective'])assert.deepEqual(a[k],b[k])
   await go('history.undo');await assert.rejects(()=>go('asset.inspect',{assetId:copy}));assert.deepEqual(await read(id),native)
   const pk=(await go('export.asset',{assetId:id,format:'png',scale:1}));assert.deepEqual(decode(bytes(pk.data)).data,im.data)
   const json=bytes((await go('export.asset',{assetId:id,format:'json'})).data)
   save(s.slug+'.png',native);save(s.slug+'-4x.png',png(resize(im,im.w*4,im.h*4)));save(s.slug+'.sfasset.zip',bytes(pack));save(s.slug+'.json',json)
   for(const [j,l] of a.layers.entries())save(s.slug+'-layer-'+j+'.png',bytes((await go('render.preview',{assetId:id,layerId:l.id})).data))
   const row={slug:s.slug,name:a.name,assetId:id,frameCount:a.frames.length,technical:'pass',reason:'Native palette, editable archive and output PNG verified',profile:profile.name,pngPath:s.slug+'.png',archivePath:s.slug+'.sfasset.zip',jsonPath:s.slug+'.json',dimensions:[s.width,s.height],anchor:a.anchor,pivot:a.pivot,collision:a.collision,layerCount:a.layers.length,colors:[...colors].sort(),visiblePixels:alpha,nativePngSha256:sha(native),editableBytes:bytes(pack).length,exportExact:true,archiveReopenExact:true,undoExact:true,source:'blank-native',toolCounts:Object.fromEntries([...new Set(log.slice(from).map(x=>x.tool))].map(k=>[k,log.slice(from).filter(x=>x.tool===k).length])),actualApiCalls:log.length-from,wallMs:Math.round(performance.now()-started),...extra}
   rows.push(row);return {id,a,native,row}
  }
  async function draw(s,proof=true){
   const from=log.length,started=performance.now()
   const a=await go('asset.create',{name:s.name,width:s.width,height:s.height,category:'Architecture'})
   const id=a.assetId,initial=await read(id);assert.ok(decode(initial).data.every(x=>x===0))
   await go('asset.update',{assetId:id,patch:metadata(s)})
   const lid=a.asset.layers[0].id
   await go('layer.update',{assetId:id,layerId:lid,patch:{name:s.layers[0].name}})
   const actual=[]
   for(const [j,l] of s.layers.entries()){
    const layerId=j?(await go('layer.create',{assetId:id,name:l.name})).layerId:lid
    for(const stroke of l.strokes){await go('draw.stroke',{assetId:id,layerId,...stroke});actual.push('draw.stroke')}
   }
   // Undo the last actual raster stroke and verify deterministic redo, not just archive restore.
   const final=await read(id);await go('history.undo');const undone=await read(id);assert.notDeepEqual(undone,final)
   await go('history.redo');assert.deepEqual(await read(id),final)
   if(proof)return checkAsset(id,s,from,started,{nativeStrokeCount:actual.length,lastDrawingUndoRedoExact:true})
   return {id,a:(await go('asset.inspect',{assetId:id})).asset,native:final,from,started,strokes:actual.length}
  }
  for(const s of specs)await draw(s)
  const modules={}
  for(const s of [fencePost,fenceRail,cornerRail,gateSpan]){
   const m=await draw(s,false);modules[s.slug]=m
   const isPost=s.slug==='fence-post',kind=isPost?'cedar-post':s.slug
   const sockets=isPost?[
    {name:'east',point:[7,10],accepts:['fence-rail','fence-corner-rail','fence-gate-span']},
    {name:'west',point:[3,10],accepts:['fence-rail','fence-corner-rail','fence-gate-span']}
   ]:[{name:'start',point:[0,10],accepts:['cedar-post']},{name:'end',point:s.slug==='fence-corner-rail'?[21,1]:[25,10],accepts:['cedar-post']}]
   await go('modular_component.register',{assetId:m.id,definition:{kind,sockets}})
   await checkAsset(m.id,s,m.from,m.started,{nativeStrokeCount:m.strokes,registeredSocketKind:kind})
  }
  const M=(slug)=>({sourceAssetId:modules[slug].id,layerIds:modules[slug].a.layers.map(l=>l.id)})
  async function assembly(slug,kind,partList,width,height,pivot,collision){
   const from=log.length,started=performance.now(),recipe={name:'Rustwater '+slug,width,height,category:'Architecture',pivot,collision,parts:partList}
   const version=(await full('workspace.inspect')).version
   const q=await full('modular_assembly.preview',{recipe,expectedVersion:version})
   assert.equal(q.version,version)
   const ret=await go('modular_assembly.apply',{recipe:q.result.recipe,fingerprint:q.result.fingerprint,expectedVersion:version})
   const id=ret.assetId;assert.deepEqual(await read(id),bytes(q.result.data))
   await go('history.undo');await assert.rejects(()=>go('asset.inspect',{assetId:id}))
   const v2=(await full('workspace.inspect')).version,q2=await full('modular_assembly.preview',{recipe,expectedVersion:v2})
   assert.deepEqual(bytes(q2.result.data),bytes(q.result.data))
   const copy=(await go('modular_assembly.apply',{recipe:q2.result.recipe,fingerprint:q2.result.fingerprint,expectedVersion:v2})).assetId
   const result=await checkAsset(copy,{slug,width,height},from,started,{assembly:kind,socketPlacements:q2.result.partPlacements.map(p=>({origin:p.origin,target:p.target})),assemblyUndoExact:true})
   for(const m of Object.values(modules))assert.deepEqual(await read(m.id),m.native)
   return result
  }
  // Rails first then posts are intentionally overlaid at attachment ends; sockets anchor aligned native rails.
  const attach=(slug,parentPart,parentSocket,socket)=>({...M(slug),attachment:{parentPart,parentSocket,socket}})
  const first=(x,y)=>({...M('fence-post'),x,y})
  await assembly('fence-straight','registered compatible sockets',[first(2,4),attach('fence-rail',0,'east','start'),attach('fence-post',1,'end','west')],42,34,[21,29],{x:3,y:23,width:36,height:7})
  await assembly('fence-corner','five-part L: registered compatible sockets, straight run plus receding native return',[first(2,16),attach('fence-rail',0,'east','start'),attach('fence-post',1,'end','west'),attach('fence-corner-rail',2,'east','start'),attach('fence-post',3,'end','west')],74,58,[35,43],{x:3,y:25,width:68,height:17})
  await assembly('fence-gate','registered compatible sockets; closed gate, no gameplay open animation',[first(2,4),attach('fence-gate-span',0,'east','start'),attach('fence-post',1,'end','west')],42,34,[21,29],{x:3,y:23,width:36,height:7})
  const staticOutputs=rows.filter(r=>!['fence-post','fence-rail','fence-corner-rail','fence-gate-span'].includes(r.slug));const engineExports=[];for(const engine of ['godot','phaser']){const p=await go('export.engine',{engine,ids:staticOutputs.map(r=>r.assetId),pixelsPerUnit:32});const data=bytes(p.data);assert.equal(data.readUInt32LE(0),0x04034b50);const files=unzipSync(data),meta=JSON.parse(Buffer.from(files['metadata.json'])),atlas=decode(Buffer.from(files['atlas.png']));assert.equal(meta.frames.length,staticOutputs.length);for(const f of meta.frames){const r=staticOutputs.find(x=>x.assetId===f.id);assert.ok(r&&f.frame===0);assert.deepEqual(f.sourceSize,r.dimensions);assert.deepEqual(f.anchor,r.anchor);assert.deepEqual(f.pivot,r.pivot);assert.deepEqual(f.collision,r.collision);const src=decode(readFileSync(join(out,r.slug+'.png'))),[x,y,w,h]=f.rect;assert.deepEqual([w,h],r.dimensions);for(let row=0;row<h;row++)assert.deepEqual(atlas.data.subarray(((y+row)*atlas.w+x)*4,((y+row)*atlas.w+x+w)*4),src.data.subarray(row*w*4,(row+1)*w*4))}save('architecture-'+engine+'.zip',data);engineExports.push({engine,byteLength:data.length,sha256:sha(data),exactNativeAtlasFrames:meta.frames.length,metadataExact:true,runtimeExecuted:false})}
  const port=(await go('project.export_file')).data
  save('architecture.spriteforge',bytes(port))
  const replay=(await call('project.import_file',{data:port})).result.id
  const all=(await call('workspace.inspect',{projectId})).result.assets
  const restored=(await call('workspace.inspect',{projectId:replay})).result.assets
  assert.equal(all.length,restored.length)
  for(const a of all)assert.equal((await call('render.preview',{projectId,assetId:a.id})).result.data,(await call('render.preview',{projectId:replay,assetId:a.id})).result.data)
  const display=rows.filter(x=>!['fence-post','fence-rail','fence-corner-rail','fence-gate-span'].includes(x.slug))
  const board=bitmap(320,240)
  // Native scale 1×, no generated textures; plain shared-profile grass swatch for legibility.
  for(let i=0;i<board.data.length;i+=4)board.data.set([62,101,72,255],i)
  const positions=[[12,28],[80,8],[216,31],[18,164],[95,158],[170,164]]
  for(const [j,r] of display.entries()){blit(board,decode(readFileSync(join(out,r.slug+'.png'))),...positions[j])}
  save('board-1x.png',png(board));save('board-4x.png',png(resize(board,board.w*4,board.h*4)))
  const tools=Object.fromEntries([...new Set(log.map(x=>x.tool))].map(k=>[k,log.filter(x=>x.tool===k).length]))
  const report={scope:'Original blank native architecture benchmark, no imported art; constructor not used for unsupported battlement or glazed roof; walls/roof/fence manually authored; gate static, corner uses conservative rectangular collision not a full multi-rect collision mesh.',profile:profile.name,reference:{url:'https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects',principles:'Consistent 3/4 projection, tile-scale sizing and subtle ground-contact shadows; no assets used from reference.'},testCommand:'node scripts/blank-asset-benchmark/architecture-pilot.js',engineExports,rows,totalApiCalls:log.length,tools,elapsedMs:Math.round(performance.now()-start),portableAllFramesExact:true,artisticScore:null,productionChanged:false}
  save('report.json',JSON.stringify(report,null,2)+'\n');save('sdk-call-log.json',JSON.stringify(log,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(await run(resolve(process.argv[2]??'sample/blank-asset-benchmark/architecture')))
