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
const out=join(root,'sample/environment-decor-motion-pro/assets')
const profile=JSON.parse(readFileSync(join(root,'scripts/blank-asset-benchmark/profile.json')))
const palette=new Set(profile.palette.map(x=>x.toLowerCase()))
const hash=b=>createHash('sha256').update(b).digest('hex')
const ink={dark:'#28483d',shade:'#3e6548',leaf:'#58804d',lit:'#79a15a',ligh:'#a9bc72',wood:'#694936',brown:'#896047',sand:'#eac58a',wet:'#d9a36a',water:'#47777c',deep:'#31535a',shallow:'#70a2a0',foam:'#a4c7b8',black:'#342a32',warm:'#633e49',rust:'#94534d',orange:'#bd7459',sun:'#de9b70',yellow:'#f1d79a'}
const P=(color,points)=>({kind:'polygon',filled:true,color,points})
const L=(color,points,size=1)=>({kind:'pencil',color,points,size,pixelPerfect:true})
const R=(color,x0,y0,x1,y1)=>({kind:'rectangle',filled:true,color,points:[[x0,y0],[x1,y1]]})
const shift=(points,dx,dy=0)=>points.map(([x,y])=>[x+dx,y+dy])
const drawStep=(assetId,layerId,frame,shape)=>({tool:'draw.stroke',args:{assetId,layerId,...(frame===undefined?{}:{frame}),...shape}})
// Original authored silhouettes based on feather grass morphology; not reference pixels.
// The attachment heights are staggered; upper stem motion is stronger than base.
function featherPose(q){
 const C={deep:ink.dark,under:ink.shade,mid:ink.leaf,light:ink.lit,dry:ink.sand,ochre:ink.wet};
 const a=[]
 const stems=[{x:8,y:11,tip:3,root:12,phase:1},{x:13,y:5,tip:8,root:13,phase:0},{x:18,y:2,tip:13,root:15,phase:1},{x:21,y:13,tip:21,root:16,phase:0},{x:25,y:8,tip:24,root:17,phase:1}]
 for(const s of stems){
  const d=q===0?0:q*(s.phase?1:2);
  const tip=s.tip+d, mid=Math.round((s.root+tip)/2)
  a.push(L(C.deep,[[s.root,27],[s.root,22],[mid,15],[tip,s.y+3]]))
  a.push(L(C.mid,[[s.root-1,25],[mid,16],[tip,s.y+5]]))
  // three unequal tufts, not identical ovals
  a.push(P(C.ochre,[[tip,s.y],[tip+1,s.y+2],[tip+2,s.y+4],[tip+1,s.y+5],[tip-1,s.y+3],[tip-1,s.y+1]]))
  a.push(L(C.dry,[[tip,s.y],[tip,s.y+2],[tip+1,s.y+3]]))
 }
 // Broad basal foliage with one-sided lighting
 a.push(P(C.deep,[[7,28],[5,22],[3,19],[8,21],[13,26],[14,29]]))
 a.push(L(C.mid,[[5,21],[9,24],[12,27]]))
 a.push(P(C.under,[[14,28],[12,20],[8,16],[11,17],[15,23],[16,29]]))
 a.push(L(C.light,[[9,17],[13,22],[14,26]]))
 a.push(P(C.deep,[[14,29],[20,22],[26,21],[22,25],[19,29]]))
 a.push(L(C.mid,[[16,28],[21,24],[25,22]]))
 a.push(L(C.deep,[[8,29],[13,30],[17,30],[21,29]]))
 return a
}
const shade='#31535a',cyan='#70a2a0',light='#a4c7b8',cream='#f1d79a',deep='#342a32'
function blueMotion(dx,dy,spread){
 // At human 23 px height, butterfly visible wings are 5-9 px, not 24 px.
 // Body remains legible while flight makes a tiny closed arc within native anchor.
 const c=8+dx,b=7+dy,wing=(sign,points)=>points.map(([x,y])=>[c+sign*x,b+y])
 const a=[]
 for(const sign of [-1,1]){
  if(spread===1){
   a.push(L(shade,wing(sign,[[1,-3],[1,0],[1,2]])))
   a.push(L(cyan,wing(sign,[[1,-2],[1,0]])))
  }else{
   a.push(P(shade,wing(sign,[[1,-1],[spread-1,-3],[spread,-2],[spread,0],[spread-1,1],[spread-2,2],[1,2]])))
   a.push(P(cyan,wing(sign,[[1,-1],[spread-1,-2],[spread-1,0],[spread-2,1],[1,1]])))
   a.push(L(light,wing(sign,[[spread-1,-2],[Math.max(1,spread-2),-2]])))
  }
 }
 a.push(L(deep,[[c,b-1],[c,b+2]]))
 a.push(L(shade,[[c-1,b-2],[c,b-1],[c+1,b-2]]))
 return a
}
const pole=[
 P(ink.dark,[[8,35],[9,22],[9,6],[11,4],[13,5],[13,27],[14,35]]),
 P(ink.wood,[[10,34],[10,7],[11,5],[12,6],[12,34]]),
 L(ink.brown,[[10,8],[10,21],[10,31]]),
 P(ink.dark,[[10,7],[13,4],[22,4],[24,6],[23,8],[20,6],[13,6],[12,8]]),
 L(ink.brown,[[13,4],[19,4],[22,5]]),
 P(ink.wood,[[8,35],[7,36],[9,37],[14,37],[16,36],[13,35]]),
 L(ink.dark,[[7,37],[12,38],[17,37]]),
 L(ink.shade,[[11,37],[15,37]])
]
function chimePose(q,tail){
 const x=21+q,y=13
 return [
  L(ink.black,[[21,6],[21,9],[x,12]]),
  P(ink.black,[[x-2,y],[x+1,y],[x+3,y+5],[x+5,y+8],[x+3,y+10],[x-4,y+10],[x-5,y+8],[x-3,y+5]]),
  P(ink.wood,[[x-2,y+1],[x+1,y+1],[x+2,y+5],[x+4,y+8],[x-4,y+8],[x-2,y+5]]),
  P('#b18b52',[[x-2,y+1],[x,y+1],[x+1,y+5],[x+3,y+7],[x-3,y+7],[x-2,y+5]]),
  L('#e0b969',[[x-2,y+3],[x-2,y+6],[x-3,y+7]]),
  L(ink.sand,[[x-1,y+1],[x,y+1]]),
  L(ink.black,[[x-4,y+9],[x+3,y+9]]),
  L(ink.black,[[x,y+10],[x,y+12],[x+tail,y+15]]),
  P(ink.warm,[[x+tail-1,y+14],[x+tail+1,y+14],[x+tail+2,y+17],[x+tail,y+19],[x+tail-2,y+18]]),
  L(ink.rust,[[x+tail,y+15],[x+tail-1,y+17]]),
 ]
}
const recipes=[
 {id:'feather-grass',name:'Tufted feather grass',w:32,h:32,anchor:[.5,31/32],tag:'breeze',dur:[180,120,110,170,130,110,150,200],poses:[0,1,2,1,0,-1,-2,-1].map(featherPose),static:[],category:'Nature',scope:'root-stable grass with clustered feather tips; not canopy simulation'},
 {id:'blue-butterfly',name:'Little blue meadow butterfly',w:16,h:16,anchor:[.5,.875],tag:'flight',dur:[110,90,100,90,110,90,100,110],poses:[[0,0,4],[1,-1,3],[2,-2,1],[2,-1,3],[1,0,4],[0,1,2],[-1,1,1],[-1,0,3]].map(a=>blueMotion(...a)),static:[],category:'Nature',scope:'local closed flight arc, no pathing or collision'},
 {id:'wind-chime',name:'Brass garden wind bell',w:32,h:40,anchor:[12/32,39/40],tag:'swing',dur:[180,160,125,170,180,125,140,160],poses:[[0,0],[1,1],[2,1],[1,0],[0,-1],[-1,-1],[-2,-1],[-1,0]].map(a=>chimePose(...a)),static:pole,category:'Props',scope:'stationary timber support plus hinged decorative brass bell; noncolliding decor, no sound'}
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
   if(r.id==='feather-grass'){
    let differences=0
    for(const b of images.slice(1))for(let y=29;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;differences+=+(b.data.readUInt32BE(i)!==images[0].data.readUInt32BE(i))}
    rootStable={bottomRows:3,differences};assert.equal(differences,0)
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
  writeFileSync(join(out,'report.json'),JSON.stringify({profile:profile.name,scope:'3 original native SDK-based environment loops, no physics',assetCount:reports.length,projectSha256:hash(file),reports,limitations:['Editable single-asset archive is static-only; portable editable project preserves animated layers/cels.','Existing static prop brush does not support animated assets; scene stage placement is tested separately.','Native poses are authored, not a universal wind/creature solver.','No terrain, sound, collision, pathfinding, or seasons authored in this pilot.']},null,2)+'\n')
 }finally{app.close()}
}
await run()
