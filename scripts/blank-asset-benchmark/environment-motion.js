// Original hand-authored native primitives through existing SDK, not raster synthesis.
import {studio} from '../../sdk.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {decode,bitmap,blit,png,resize} from '../../core/raster.js'
import {fileURLToPath} from 'node:url'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const out=join(root,'sample/blank-asset-benchmark/environment')
const profile=JSON.parse(readFileSync(join(root,'scripts/blank-asset-benchmark/profile.json')))
const palette=new Set(profile.palette.map(x=>x.toLowerCase()))
const hash=b=>createHash('sha256').update(b).digest('hex')
const ink={dark:'#28483d',shade:'#3e6548',leaf:'#58804d',lit:'#79a15a',ligh:'#a9bc72',wood:'#694936',brown:'#896047',sand:'#eac58a',wet:'#d9a36a',water:'#47777c',deep:'#31535a',shallow:'#70a2a0',foam:'#a4c7b8',black:'#342a32',warm:'#633e49',rust:'#94534d',orange:'#bd7459',sun:'#de9b70',yellow:'#f1d79a'}
const P=(color,points)=>({kind:'polygon',filled:true,color,points})
const L=(color,points,size=1)=>({kind:'pencil',color,points,size,pixelPerfect:true})
const R=(color,x0,y0,x1,y1)=>({kind:'rectangle',filled:true,color,points:[[x0,y0],[x1,y1]]})
const shift=(points,dx,dy=0)=>points.map(([x,y])=>[x+dx,y+dy])
const drawStep=(assetId,layerId,frame,shape)=>({tool:'draw.stroke',args:{assetId,layerId,...(frame===undefined?{}:{frame}),...shape}})
// Stem bases stay fixed while tips and leaf blades bend, with staggered offsets.
const reedPose=(left,mid,right)=>[
 P(ink.dark,[[14,27],[14,20],[13+mid,13],[12+mid,7],[13+mid,2],[15+mid,7],[15+mid,13],[17,22],[18,27]]),
 P(ink.shade,[[15,26],[15,20],[14+mid,12],[13+mid,5],[14+mid,8],[16+mid,14],[17,23],[17,26]]),
 L(ink.lit,[[15,22],[14+mid,14],[13+mid,6]]),
 P(ink.dark,[[14,26],[11,20],[5+left,15],[3+left,10],[7+left,12],[12+left,17],[15,22]]),
 P(ink.leaf,[[13,23],[10,19],[5+left,14],[4+left,11],[7+left,13],[11+left,17]]),
 L(ink.lit,[[5+left,13],[8+left,15],[11,20]]),
 P(ink.dark,[[17,26],[18,19],[22+right,12],[28+right,8],[29+right,9],[24+right,15],[21,21],[19,26]]),
 P(ink.leaf,[[18,24],[19,19],[23+right,13],[28+right,9],[25+right,13],[20,21]]),
 L(ink.lit,[[20,19],[24+right,13],[28+right,9]]),
 P(ink.wood,[[11+mid,2],[12+mid,1],[14+mid,1],[15+mid,2],[15+mid,5],[14+mid,7],[12+mid,6],[11+mid,4]]),
 L(ink.brown,[[12+mid,2],[12+mid,4],[13+mid,5]]),
 P(ink.shade,[[15,26],[12,23],[8,21],[8,23],[12,27],[17,28]]),
 P(ink.leaf,[[17,27],[21,23],[25,21],[24,24],[20,28],[16,28]]),
 L(ink.dark,[[12,28],[17,29],[21,28]]),
 L(ink.wood,[[15,28],[17,28]])
]
const reedPhases=[[0,0,-1],[-1,-1,-1],[-1,-2,-1],[0,-1,0],[1,1,1],[1,2,1],[0,1,0],[0,0,0]]
// Butterfly body is fixed, wings unfold/close by deliberate changing silhouette.
function butterflyPose(width,raise){
 const c=12,b=12
 if(width===1)return [
 P(ink.black,[[c-2,5],[c-1,4],[c,8],[c+1,4],[c+2,5],[c+2,13],[c,17],[c-2,13]]),
 L(ink.rust,[[c-1,6],[c-1,11],[c-1,14]]),L(ink.sun,[[c+1,6],[c+1,10]])
 ]
 const wing=(sign)=>p=>p.map(([x,y])=>[c+sign*x,y])
 const shapes=[]
 for(const sign of [-1,1]){
  const W=wing(sign),outer=[[1,11],[Math.max(2,width-2),5+raise],[width,6+raise],[width,10],[width-2,13],[width-1,16],[width-3,19],[3,18],[1,15]]
  const inner=[[2,11],[Math.max(2,width-2),7+raise],[width-1,8+raise],[width-1,10],[width-3,13],[width-2,16],[width-3,18],[3,17],[2,14]]
  shapes.push(P(ink.black,W(outer)),P(sign===-1?ink.sun:ink.orange,W(inner)))
  shapes.push(P(ink.rust,W([[2,12],[width-2,11],[width-3,14],[width-2,16],[width-3,18],[3,17],[2,15]])))
  if(width>=6){shapes.push(L(ink.yellow,W([[width-3,8+raise],[width-2,9+raise]])),L(ink.warm,W([[width-3,16],[width-4,16]])))}
  if(width>=4)shapes.push(L(ink.orange,W([[3,11],[width-2,9+raise]])))
 }
 return shapes
}
const flyPhases=[[9,0],[7,-1],[4,-2],[1,-2],[4,-1],[7,0]]
const waveLines=[
 [[0,14],[5,13],[10,15],[15,14],[20,12],[25,13],[31,14]],
 [[0,13],[5,12],[10,14],[15,13],[20,11],[25,12],[31,13]],
 [[0,11],[5,10],[10,12],[15,11],[20,9],[25,10],[31,11]],
 [[0,10],[5,9],[10,11],[15,10],[20,8],[25,9],[31,10]],
 [[0,11],[5,11],[10,12],[15,11],[20,9],[25,11],[31,11]],
 [[0,13],[5,13],[10,14],[15,13],[20,11],[25,12],[31,13]],
 [[0,15],[5,14],[10,16],[15,15],[20,13],[25,14],[31,15]],
 [[0,15],[5,13],[10,16],[15,15],[20,13],[25,14],[31,15]]
]
const band=(line,yDelta)=>line.map(([x,y])=>[x,y+yDelta])
const wavePose=(line,i)=>[
 P(ink.shallow,[...line,[31,31],[0,31]]),
 P(ink.water,[...band(line,3),[31,31],[0,31]]),
 P(ink.deep,[[0,25],[5,24],[10,25],[15,24],[20,23],[25,24],[31,25],[31,31],[0,31]]),
 L(ink.foam,line),
 ...(i>=1&&i<=4?[L(ink.foam,shift([[6,0],[8,0],[10,1]],0,line[1][1]+2)),L(ink.foam,shift([[20,0],[22,0],[25,1]],0,line[4][1]+2))]:[]),
 L(ink.shallow,[[4+(i%3),19],[7+(i%3),19],[10+(i%3),20]]),
 L(ink.shallow,[[18-(i%3),21],[21-(i%3),21],[24-(i%3),20]]),
 L(ink.water,[[11,27],[15,27],[16,26]]),
]
const recipes=[
 {id:'wind-reed',name:'Wind bent river reed',w:32,h:32,anchor:[.5,29/32],tag:'wind',dur:[150,120,90,120,140,110,140,150],poses:reedPhases.map(p=>reedPose(...p)),static:[],category:'Nature',scope:'local reed sway, fixed base; not physical wind or canopy mesh'},
 {id:'butterfly',name:'Amber butterfly flutter',w:24,h:24,anchor:[.5,.7],tag:'flutter',dur:[95,90,75,75,90,95],poses:flyPhases.map(p=>butterflyPose(...p)),static:[P(ink.black,[[12,7],[13,9],[13,14],[12,17],[11,14],[11,9]]),L(ink.warm,[[12,9],[12,14]]),L(ink.black,[[12,8],[10,5],[9,5]]),L(ink.black,[[12,8],[14,5],[15,5]])],bodyLast:true,category:'Nature',scope:'original flutter loop; no flight path or particle emitter'},
 {id:'shoreline-wave',name:'Shoreline wash transition',w:32,h:32,anchor:[.5,1],tag:'wash',dur:[155,130,110,105,130,145,165,160],poses:waveLines.map(wavePose),static:[R(ink.sand,0,0,31,31),P(ink.wet,[[0,9],[5,8],[10,10],[15,9],[20,7],[25,8],[31,9],[31,31],[0,31]]),L(ink.wet,[[4,3],[6,3],[7,4]]),L(ink.wet,[[18,4],[21,4]]),L(ink.wet,[[12,6],[14,6]])],category:'Terrain',scope:'horizontal animated 32px transition tile; sand above/deep water below, not general brush/autotile/collision'}
]
async function run(){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),reports=[]
 let calls=0,operations=0,counts={}
 const call=async(tool,args={})=>{
  calls++;counts[tool]=(counts[tool]??0)+1
  if(tool==='workflow.batch')operations+=args.steps.length
  const r=await app.call(tool,args);assert.ok(r.ok,JSON.stringify(r.error));return r.result
 }
 try{
  const {id:projectId}=await call('project.create',{name:'Blank environment motion'})
  const use=(tool,args={})=>call(tool,{projectId,...args})
  await use('style.update',{patch:profile})
  for(const r of recipes){
   const start=performance.now(),c0=calls,o0=operations,tool0={...counts},dir=join(out,r.id);mkdirSync(dir,{recursive:true})
   const a=(await use('asset.create',{name:r.name,width:r.w,height:r.h,category:r.category})).asset
   const base=a.layers[0].id
   await use('layer.update',{assetId:a.id,layerId:base,patch:{name:r.bodyLast?'Wings':'Static material'}})
   let motion=base,staticLayer=base
   if(r.bodyLast){staticLayer=(await use('layer.create',{assetId:a.id,name:'Body and antennae'})).layerId}
   else {motion=(await use('layer.create',{assetId:a.id,name:'Frame drawings'})).layerId}
   await use('asset.update',{assetId:a.id,patch:{anchor:r.anchor,pivot:r.anchor}})
   if(r.static.length)await use('workflow.batch',{steps:r.static.map(x=>drawStep(a.id,staticLayer,undefined,x))})
   for(let i=0;i<r.poses.length;i++){
    if(i)await use('timeline.frame',{assetId:a.id,index:i-1,action:'insert'})
    await use('workflow.batch',{steps:r.poses[i].map(x=>drawStep(a.id,motion,i,x))})
    await use('timeline.frame',{assetId:a.id,index:i,action:'update',tag:r.tag,duration:r.dur[i]})
   }
   await use('timeline.clip',{assetId:a.id,tag:r.tag,direction:'none',loop:true})
   const inspection=(await use('asset.inspect',{assetId:a.id})).asset
   assert.equal(inspection.frames.length,r.poses.length);assert.deepEqual(inspection.frames.map(f=>f.duration),r.dur);assert.equal(inspection.clips[0].loop,true)
   const images=[],nativeBytes=[]
   for(let i=0;i<r.poses.length;i++){
    const source=Buffer.from((await use('render.preview',{assetId:a.id,frame:i})).data,'base64'),b=decode(source)
    images.push(b);nativeBytes.push(source);writeFileSync(join(dir,'frame-'+i+'.png'),source)
   }
   const frameHashes=images.map(b=>hash(b.data))
   const colors=new Set(),partial=[];let offPalette=0
   for(let j=0;j<images.length;j++){
    const b=images[j];let partialCount=0
    for(let i=0;i<b.data.length;i+=4)if(b.data[i+3]){const rgb='#'+b.data.subarray(i,i+3).toString('hex');colors.add(rgb);if(!palette.has(rgb))offPalette++;if(b.data[i+3]!==255)partialCount++}
    partial.push(partialCount)
   }
   assert.equal(offPalette,0);assert.ok(partial.every(x=>x===0))
   let seams=null
   if(r.id==='shoreline-wave'){
    let horizontal=0,dry=0,water=0
    for(const f of images){
     for(let y=0;y<32;y++)horizontal+=+(f.data.readUInt32BE(y*32*4)!==f.data.readUInt32BE((y*32+31)*4))
     for(let x=0;x<32;x++){
      dry+=+(f.data.readUInt32BE(x*4)!==0xeac58aff)
      water+=+(f.data.readUInt32BE((31*32+x)*4)!==0x31535aff)
     }
    }
    seams={horizontalEdgeDifferences:horizontal,dryTopDifferences:dry,deepBottomDifferences:water,checkedPositions:images.length*96,verticalSelfRepeat:false}
    assert.equal(horizontal+dry+water,0)
   }
   let rootStable=null
   if(r.id==='wind-reed'){
    let differences=0
    for(const b of images.slice(1))for(let y=28;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;differences+=+(b.data.readUInt32BE(i)!==images[0].data.readUInt32BE(i))}
    rootStable={bottomRows:4,differences};assert.equal(differences,0)
   }
   const exports={}
   for(const [format,ext] of [['gif','gif'],['apng','apng'],['frames','zip'],['sheet','zip']]){
    const data=Buffer.from((await use('export.asset',{assetId:a.id,format,tag:r.tag,...(format==='sheet'?{columns:4}: {})})).data,'base64')
    const name=format==='frames'?'frames.zip':format==='sheet'?'sheet.zip':'native.'+ext
    writeFileSync(join(dir,name),data);exports[format]={file:name,sha256:hash(data),bytes:data.length}
    if(format==='frames'){
     const f=unzipSync(data);for(let i=0;i<images.length;i++)assert.deepEqual(decode(Buffer.from(f[i+'.png'])).data,images[i].data)
     const meta=JSON.parse(Buffer.from(f['metadata.json']));assert.deepEqual(meta.frames.map(x=>x.duration),r.dur)
    }
   }
   const gif4=Buffer.from((await use('export.asset',{assetId:a.id,format:'gif',tag:r.tag,scale:4})).data,'base64');writeFileSync(join(dir,'preview-4x.gif'),gif4)
   // Editable single-asset archive explicitly rejects animation. Portable
   // project archive retains all editable layers, cels and timeline data.
   let editableSingleAssetUnsupported
   try{await use('editable_asset.export',{assetId:a.id});throw new Error('Expected static-only archive restriction')}
   catch(error){assert.match(error.message,/standalone static raster asset/);editableSingleAssetUnsupported=error.message}
   const archive=Buffer.from((await use('project.export_file')).data,'base64');writeFileSync(join(dir,'editable-project.spriteforge'),archive)
   const reopenedApp=studio({database:':memory:'})
   try{
    const imported=await reopenedApp.call('project.import_file',{data:archive.toString('base64')});calls++;counts['project.import_file']=(counts['project.import_file']??0)+1
    const restoredProject=imported.result.id
    const restored=await reopenedApp.call('asset.inspect',{projectId:restoredProject,assetId:a.id});calls++;counts['asset.inspect']=(counts['asset.inspect']??0)+1
    assert.deepEqual(restored.result.asset.frames,inspection.frames)
    assert.deepEqual(restored.result.asset.clips,inspection.clips)
    for(let i=0;i<images.length;i++){
     const native=await reopenedApp.call('render.preview',{projectId:restoredProject,assetId:a.id,frame:i});calls++;counts['render.preview']=(counts['render.preview']??0)+1
     assert.deepEqual(decode(Buffer.from(native.result.data,'base64')).data,images[i].data)
    }
   }finally{reopenedApp.close()}
   const board=bitmap((r.w+2)*4-2,(r.h+2)*Math.ceil(images.length/4)-2)
   images.forEach((b,i)=>blit(board,b,(i%4)*(r.w+2),Math.floor(i/4)*(r.h+2)))
   writeFileSync(join(dir,'board-1x.png'),png(board));writeFileSync(join(dir,'board-4x.png'),png(resize(board,board.w*4,board.h*4)))
   const changedFraction=(a,b)=>{let changed=0,covered=0;for(let i=0;i<a.data.length;i+=4){if(a.data[i+3]||b.data[i+3])covered++;if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))changed++}return {changed,covered,fraction:covered?Math.round(changed/covered*10000)/10000:null}}
   const transitions=images.map((b,i)=>changedFraction(b,images[(i+1)%images.length]))
   const report={id:r.id,name:r.name,scope:r.scope,dimensions:[r.w,r.h],frameCount:images.length,frameHashes,uniqueFrames:new Set(frameHashes).size,frameDurationMs:r.dur,totalLoopMs:r.dur.reduce((a,b)=>a+b),loop:true,colors:[...colors].sort(),offPalette,partialAlphaPixels:partial,rootStable,seams,transitions,source:'blank canvas, hand-authored native SDK draw strokes',sdkCalls:calls-c0,atomicDrawingSteps:operations-o0,toolCounts:Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]-(tool0[k]??0)]).filter(([,v])=>v)),elapsedMs:Math.round(performance.now()-start),editableArchive:{file:'editable-project.spriteforge',sha256:hash(archive),bytes:archive.length,reopenedAllFramesExact:true,editableSingleAssetUnsupported},exports,preview:'board-1x.png',animatedPreview:'preview-4x.gif',assetId:a.id,artisticScore:null,reward:null}
   writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');reports.push(report);console.log(r.id,report.uniqueFrames,report.seams,report.elapsedMs)
  }
  const file=Buffer.from((await use('project.export_file')).data,'base64');writeFileSync(join(out,'environment-motion.spriteforge'),file)
  writeFileSync(join(out,'report.json'),JSON.stringify({profile:profile.name,scope:'3 fresh native SDK-based environment loops, no runtime physics/brush integration',assetCount:reports.length,projectSha256:hash(file),reports,limitations:['Editable single-asset archive is static-only; portable editable project preserves animated layers/cels.','Existing world-water-motion animates interior water only; this authored shoreline is a horizontal animated transition tile, not wired into terrain brushes.','Wind and butterfly animation requires authored pose shapes; no universal plant or creature motion generator tested.','Season structural variants allocated to botany group.']},null,2)+'\n')
 }finally{app.close()}
}
await run()
