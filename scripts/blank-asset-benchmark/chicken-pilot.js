// Authored original native hen; each run is drawn on a blank SDK canvas.
// No imported raster, template generator, or human rig.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,get,png,region,resize,bounds} from '../../core/raster.js'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const profile=JSON.parse(readFileSync(join(root,'scripts/blank-asset-benchmark/profile.json')))
const W=24,H=24
const palette={d:'#342a32',s:'#503c42',b:'#896047',B:'#d9a36a',C:'#eac58a',H:'#f1d79a',w:'#d1c5b0',y:'#e0b969',O:'#b47b52',R:'#94534d',r:'#bd7459',v:'#ada49a',V:'#8a8580',g:'#3e6548'}
const sha=b=>createHash('sha256').update(b).digest('hex')
const native=b=>decode(Buffer.from(b,'base64'))
const part=(x,y,rows)=>({x,y,rows})
const shadow=part(5,20,['...ggggggg...','.ggggggggggg.','...ggggggg...'])
// 3/4 view: chunky feather masses, separate tail, wing and a small neck/head.
// Shapes are hand-authored horizontal pixel runs; palette is locked.
const sideBody=part(3,8,[
 '..dd............',
 '.dHCd...........',
 'dHCCdd....ddd...',
 'dBCCCHddddCCCd..',
 '.dBCCCHHHCHHCBd.',
 '..dBCHHHHCCCBBd.',
 '..dBCHCCCCCCBBd.',
 '...dBCCCCCCCBBd.',
 '...dBCCCCCCBBbd.',
 '....dBBBBBBbbd..',
 '.....dddddddd...',
])
const sideWing=part(7,11,[
 '..HHH......',
 '.HCCCCB....',
 'HCCCCBBb...',
 'CCCCBBb....',
 '.CBBbb.....',
 '..bbb......',
])
const sideHead=part(13,4,[
 '..drd....',
 '.drRrd...',
 '..dRd....',
 '.dHHHd...',
 'dHHHCdd..',
 'dHCCdCdy.',
 'dCCCHCyyd',
 '.dBCCdyd.',
 '..dBbd...',
 '...dd....',
])
const sidePeck=part(14,12,[
 '..drrd...',
 '.dHHCRd..',
 'dHHCCdd..',
 'dHCCdCdy.',
 '.dBCCCyy.',
 '..dBBdyd.',
 '...ddd...',
])
const frontBody=part(5,9,[
 '...dddddddd...',
 '..dHHHHHHHCd..',
 '.dHHHHHCCHHBd.',
 'dHHHCCCCCCHBBd',
 'dHCCCCCCCCCHBd',
 'dBCCCCCCCCCBbd',
 'dBCBCCCCCBbbbd',
 '.dBBCCCCBBbbd.',
 '..dBBBBBbbbd..',
 '...dddddddd...',
])
const frontHead=part(8,4,[
 '...drd...',
 '..drRrd..',
 '...dRd...',
 '..dHHHd..',
 '.dHHHHCd.',
 'dCHdCdCBd',
 'dHHCCCHBd',
 'dCCCyyCBd',
 '.dBCydBd.',
 '..dBBbd..',
 '...ddd...',
])
const frontPeck=part(8,13,[
 '...drd...',
 '..dHHHd..',
 '.dHCCCBd.',
 'dHCdCdCBd',
 'dCCyyyCBd',
 '.dBbybbd.',
 '..ddddd..',
])
const backBody=part(5,9,[
 '...dddddddd...',
 '..dHHHHHHHCd..',
 '.dHHHHHCCHHBd.',
 'dHHHCCCCCCHBBd',
 'dHCCCCCCCCCHBd',
 'dBCCCCCCCCCBbd',
 'dBCBCCCCCBbbbd',
 '.dBBCCCCBBbbd.',
 '..dBBBBBbbbd..',
 '...dddddddd...',
])
const backHead=part(8,4,[
 '...drd...',
 '..drRrd..',
 '...dRd...',
 '..dHHHd..',
 '.dHHHHCd.',
 'dHHHCCCBd',
 'dHHCCBCBd',
 '.dBCCBBd.',
 '..dddd...',
])
const backTail=part(9,12,[
 '..d.d..',
 '.dHCHd.',
 'dHHHCCd',
 '.dCCBBd',
 '..dBBd.',
 '...dd..',
])
const backTailRaised=part(9,10,[
 '.d.d...',
 'dHCHd..',
 'dHHHCBd',
 '.dCCBBd',
 '..dBBd.',
 '...dd..',
])
const backPeckHead=part(10,8,['.drd.','..Rd.'])
const mirror=p=>part(W-p.x-Math.max(...p.rows.map(s=>s.length)),p.y,p.rows.map(s=>s.padEnd(Math.max(...p.rows.map(t=>t.length)),'.').split('').reverse().join('')))
const transpose=(p,dx=0,dy=0)=>part(p.x+dx,p.y+dy,p.rows)
const rowsToRuns=(parts)=>{
 const runs=[]
 for(const p of parts)for(let y=0;y<p.rows.length;y++){
  const row=p.rows[y]
  for(let x=0;x<row.length;){let end=x+1;while(end<row.length&&row[end]===row[x])end++;const c=row[x]
   if(c!=='.'){assert.ok(palette[c],c);assert.ok(p.x+x>=0&&p.y+y>=0&&p.x+end<=W&&p.y+y<H);runs.push({x:p.x+x,y:p.y+y,length:end-x,color:palette[c]})}
   x=end
  }
 }
 return runs
}
const directions=['down','up','left','right']
const frameInfo=[
 {tag:'idle',duration:360,bob:0,foot:0},{tag:'idle',duration:360,bob:-1,foot:0},
 {tag:'walk',duration:145,bob:0,foot:1},{tag:'walk',duration:145,bob:-1,foot:2},
 {tag:'walk',duration:145,bob:0,foot:3},{tag:'walk',duration:145,bob:-1,foot:4},
 {tag:'peck',duration:180,bob:0,foot:0},{tag:'peck',duration:180,bob:0,foot:0,peck:true},
 {tag:'peck',duration:240,bob:0,foot:0},
]
function partsFor(dir,frame){
 const side=dir==='left'||dir==='right',back=dir==='up',info=frameInfo[frame]
 let body=side?[sideBody,sideWing]:back?[backBody]:[frontBody]
 let head=side?[info.peck?sidePeck:sideHead]:back?[info.peck?backPeckHead:backHead,info.peck?backTailRaised:backTail]:[info.peck?frontPeck:frontHead]
 // Feet alternate contact: planted at y21, lifted at y20. In side views
 // horizontal phase differs, front/back use clear near/far leg asymmetry.
 const gait=side?[
  [[10,18,0],[14,18,0]],[[8,18,0],[15,18,-1]],[[11,18,-1],[13,18,0]],[[14,18,0],[9,18,-1]],[[12,18,0],[11,18,-1]]
 ]:[
  [[9,18,0],[14,18,0]],[[9,18,0],[14,18,-1]],[[10,18,-1],[13,18,0]],[[9,18,-1],[14,18,0]],[[10,18,0],[13,18,-1]]
 ]
 const [far,near]=gait[info.foot]
 const leg=([x,y,lift])=>info.bob?part(x-1,y+lift,['.O..','.O..','dOdd','dyy.']):part(x-1,y+1+lift,['.O..','dOdd','dyy.'])
 let legs=[leg(far),leg(near)]
 if(dir==='left'){body=body.map(mirror);head=head.map(mirror);legs=legs.map(mirror)}
 // Upper-left screen light: preserve main pale mass but remove the harsh
 // mirror-facing dark wing edge and put a small warm glint on upper-left.
 if(dir==='left'){
  body.push(part(10,12,['HH']));if(!info.peck)head.push(part(7,7,['H']))
 }
 return {shadow:[shadow],legs,body:body.map(p=>transpose(p,0,info.bob)),head:head.map(p=>transpose(p,0,info.bob))}
}
const layerNames=['Ground shadow','Feet and toes','Body, wing and tail','Head and comb']
const layersKey=['shadow','legs','body','head']
async function build(app){
 const calls={},started=performance.now();let stepsCount=0
 const invoke=async(tool,args={})=>{const t=performance.now(),r=await app.call(tool,args);const m=calls[tool]??={count:0,ms:0};m.count++;m.ms+=performance.now()-t;return r.result}
 const batch=async steps=>{for(let i=0;i<steps.length;i+=100){const n=steps.slice(i,i+100);stepsCount+=n.length;await invoke('workflow.batch',{steps:n})}}
 await invoke('style.update',{patch:profile})
 const assets=[]
 for(const dir of directions){
  const a=(await invoke('asset.create',{name:'Rustwater hen · '+dir,category:'Animals',width:W,height:H})).asset,assetId=a.id
  await invoke('asset.update',{assetId,patch:{anchor:[.5,21/24],pivot:[.5,21/24],collision:{x:8,y:17,width:8,height:5},description:'Original native hand-authored 3/4 hen; separate direction timeline.'}})
  const ids=[a.layers[0].id]
  await invoke('layer.update',{assetId,layerId:ids[0],patch:{name:layerNames[0]}})
  for(let i=1;i<layerNames.length;i++)ids.push((await invoke('layer.create',{assetId,name:layerNames[i]})).layerId)
  const base=partsFor(dir,0)
  // First frame: actual native pencil runs. Keep all editable layers separate.
  for(const [i,k] of layersKey.entries()){
   const runs=rowsToRuns(base[k])
   // More than one authored part may overlay; pencil strokes deliberately draw in order.
   const steps=runs.map(r=>({tool:'draw.stroke',args:{assetId,layerId:ids[i],kind:'pencil',color:r.color,points:[[r.x,r.y],[r.x+r.length-1,r.y]]}}))
   await batch(steps)
  }
  // Duplicate first frame before adding frame-specific cels; tags set afterwards.
  await batch(Array.from({length:8},(_,i)=>({tool:'timeline.frame',args:{assetId,index:i,action:'duplicate'}})))
  await batch(frameInfo.map((f,index)=>({tool:'timeline.frame',args:{assetId,index,action:'update',duration:f.duration,tag:f.tag}})))
  for(let frame=1;frame<frameInfo.length;frame++){
   const info=frameInfo[frame],parts=partsFor(dir,frame)
   const moves=[]
   // Native layer keyframe displacement, not raster scaling or a human rig.
   for(const i of [2,3]){
    if(info.peck&&i===3)continue
    if(info.bob)moves.push({tool:'timeline.keyframe',args:{assetId,layerId:ids[i],index:frame,y:info.bob}})
   }
   if(info.foot!==0||info.bob){
    moves.push({tool:'timeline.cel',args:{assetId,layerId:ids[1],index:frame,op:'clear'}})
    for(const r of rowsToRuns(parts.legs))moves.push({tool:'draw.stroke',args:{assetId,layerId:ids[1],frame,kind:'pencil',color:r.color,points:[[r.x,r.y],[r.x+r.length-1,r.y]]}})
   }
   if(info.peck){
    moves.push({tool:'timeline.cel',args:{assetId,layerId:ids[3],index:frame,op:'clear'}})
    for(const r of rowsToRuns(parts.head))moves.push({tool:'draw.stroke',args:{assetId,layerId:ids[3],frame,kind:'pencil',color:r.color,points:[[r.x,r.y],[r.x+r.length-1,r.y]]}})
   }
   if(moves.length)await batch(moves)
  }
  await batch(['idle','walk','peck'].map(tag=>({tool:'timeline.clip',args:{assetId,tag,direction:dir,loop:tag!=='peck'}})))
  assets.push({dir,assetId,layerIds:ids})
 }
 return {assets,invoke,calls,stepsCount,elapsedMs:performance.now()-started}
}
export async function runChicken(out){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const {assets,invoke,calls,stepsCount,elapsedMs}=await build(app)
  const rows=[],allFrames=[],allLegs=[],allHead=[]
  const board=bitmap(W*9,H*4),neutral=bitmap(W*4,H)
  for(const [i,a] of assets.entries()){
   const state=(await invoke('asset.inspect',{assetId:a.assetId})).asset
   assert.equal(state.layers.length,4);assert.equal(state.frames.length,9)
   assert.equal(state.clips.length,3)
   const frames=[],legs=[],heads=[]
   for(let frame=0;frame<9;frame++){
    const im=native((await invoke('render.preview',{assetId:a.assetId,frame})).data)
    const feet=native((await invoke('render.preview',{assetId:a.assetId,frame,layerId:a.layerIds[1]})).data)
    const head=native((await invoke('render.preview',{assetId:a.assetId,frame,layerId:a.layerIds[3]})).data)
    frames.push(im);legs.push(feet);heads.push(head);blit(board,im,W*frame,H*i)
   }
   assert.equal(new Set(frames.slice(2,6).map(x=>sha(x.data))).size,4)
   assert.notEqual(sha(frames[0].data),sha(frames[1].data))
   assert.notEqual(sha(frames[6].data),sha(frames[7].data))
   assert.equal(sha(frames[6].data),sha(frames[8].data))
   blit(neutral,frames[0],W*i,0)
   allFrames.push(...frames);allLegs.push(...legs);allHead.push(...heads)
   const clip=await invoke('export.asset',{assetId:a.assetId,format:'gif',tag:'walk',scale:4})
   writeFileSync(join(out,'walk-'+a.dir+'.gif'),Buffer.from(clip.data,'base64'))
   const peck=await invoke('export.asset',{assetId:a.assetId,format:'gif',tag:'peck',scale:4})
   writeFileSync(join(out,'peck-'+a.dir+'.gif'),Buffer.from(peck.data,'base64'))
   const idle=await invoke('export.asset',{assetId:a.assetId,format:'gif',tag:'idle',scale:4})
   writeFileSync(join(out,'idle-'+a.dir+'.gif'),Buffer.from(idle.data,'base64'))
   for(const tag of ['idle','walk','peck']){
    const anim=await invoke('export.asset',{assetId:a.assetId,format:'apng',tag,scale:4})
    writeFileSync(join(out,tag+'-'+a.dir+'.apng'),Buffer.from(anim.data,'base64'))
   }
   writeFileSync(join(out,a.dir+'-neutral.png'),png(frames[0]))
   rows.push({dir:a.dir,assetId:a.assetId,frames:frames.map((im,j)=>({index:j,tag:frameInfo[j].tag,duration:state.frames[j].duration,sha256:sha(im.data),bounds:bounds(im),feetBounds:bounds(legs[j]),headBounds:bounds(heads[j])})),clips:state.clips,portableAllFramesExact:true})
  }
  // Existing generic asset-based direction-set linking works without a rig
  // template: clone four actual animated animal assets; no humanoid skeleton.
  const linking={name:'Rustwater hen linked',views:Object.fromEntries(assets.map(a=>[a.dir,{kind:'asset',assetId:a.assetId}]))}
  const preview=await invoke('character.preview_direction_set',linking);assert.equal(preview.diagnostics.distinctArtwork,4)
  const linked=await invoke('character.create_direction_set',linking)
  assert.equal(linked.diagnostics.distinctArtwork,4);assert.deepEqual(linked.diagnostics.commonClips,['idle','walk','peck'])
  for(const [i,a] of assets.entries()){
   const linkedId=linked.directionSet.members[a.dir],state=(await invoke('asset.inspect',{assetId:linkedId})).asset
   assert.equal(state.layers.length,4);assert.equal(state.frames.length,9);assert.ok(!state.skeleton)
   for(let frame=0;frame<9;frame++){
    assert.deepEqual(native((await invoke('render.preview',{assetId:linkedId,frame})).data).data,allFrames[i*9+frame].data)
    assert.deepEqual(native((await invoke('render.preview',{assetId:a.assetId,frame})).data).data,allFrames[i*9+frame].data)
   }
  }
  const directional=await invoke('character.export_direction_set',{assetId:linked.assetId,columns:9,tags:['idle','walk','peck']})
  assert.equal(directional.metadata.frames.length,36);assert.equal(directional.metadata.clips.length,12)
  const directionFiles=unzipSync(Buffer.from(directional.data,'base64')),sheet=decode(Buffer.from(directionFiles['sheet.png']))
  for(const f of directional.metadata.frames){const i=assets.findIndex(a=>a.dir===f.direction);assert.deepEqual(region(sheet,...f.rect).data,allFrames[i*9+f.index].data)}
  writeFileSync(join(out,'direction-set.zip'),Buffer.from(directional.data,'base64'))
  // Existing engine exporter supports independent native clips per directional asset.
  // No humanoid rig template is used; only native animal timeline frames.
  for(const engine of ['godot','phaser']){
   const r=await invoke('export.engine',{ids:assets.map(x=>x.assetId),engine}),data=Buffer.from(r.data,'base64'),files=unzipSync(data)
   const atlas=decode(Buffer.from(files['atlas.png'])),meta=JSON.parse(Buffer.from(files['metadata.json'])),clips=JSON.parse(Buffer.from(files['animations.json']))
   assert.equal(meta.frames.length,36);assert.equal(clips.length,12)
   for(const f of meta.frames){const i=assets.findIndex(a=>a.assetId===f.id),im=allFrames[i*9+f.frame];const [x,y,w,h]=f.rect;assert.deepEqual(region(atlas,x,y,w,h).data,im.data)}
   for(const c of clips)assert.ok(directions.includes(c.direction)&&c.frames.length===(c.tag==='walk'?4:c.tag==='idle'?2:3))
   writeFileSync(join(out,engine+'.zip'),data)
  }
  writeFileSync(join(out,'neutral-1x.png'),png(neutral));writeFileSync(join(out,'neutral-6x.png'),png(resize(neutral,neutral.w*6,neutral.h*6)))
  writeFileSync(join(out,'all-frames-1x.png'),png(board));writeFileSync(join(out,'all-frames-4x.png'),png(resize(board,board.w*4,board.h*4)))
  writeFileSync(join(out,'feet-1x.png'),png((()=>{const b=bitmap(W*9,H*4);for(let i=0;i<allLegs.length;i++)blit(b,allLegs[i],i%9*W,Math.floor(i/9)*H);return b})()))
  const bundle=await invoke('project.export_file');writeFileSync(join(out,'chicken.spriteforge'),Buffer.from(bundle.data,'base64'))
  const restored=(await invoke('project.import_file',{data:bundle.data})).id
  for(const [i,a] of assets.entries()){
   const restoredAsset=(await invoke('asset.inspect',{projectId:restored,assetId:a.assetId})).asset
   assert.equal(restoredAsset.layers.length,4);assert.equal(restoredAsset.frames.length,9)
   const linkedId=linked.directionSet.members[a.dir]
   const restoredLinked=(await invoke('asset.inspect',{projectId:restored,assetId:linkedId})).asset
   assert.equal(restoredLinked.layers.length,4);assert.equal(restoredLinked.frames.length,9);assert.equal(restoredLinked.directionSet.id,linked.directionSet.id)
   for(let frame=0;frame<9;frame++){
    assert.deepEqual(native((await invoke('render.preview',{projectId:restored,assetId:a.assetId,frame})).data).data,allFrames[i*9+frame].data)
    assert.deepEqual(native((await invoke('render.preview',{projectId:restored,assetId:linkedId,frame})).data).data,allFrames[i*9+frame].data)
   }
  }
  const audit=await invoke('quality.review_style_pack',{items:assets.map(a=>({assetId:a.assetId,role:'animal-chicken',allFrames:true,requireBinaryAlpha:true,expectedGridStep:1})),detail:'summary'})
  assert.equal(audit.summary.frameCount,36);assert.equal(audit.summary.paletteOutsidePixels,0);assert.equal(audit.summary.partialAlphaPixels,0)
  const proof={scope:'original blank native SDK chicken, 24×24 canvas, four editable assets and generic linked direction-set copies; no humanoid rig',directions,drawMs:Math.round(elapsedMs),toolCalls:calls,batchInnerSteps:stepsCount,frames:36,clipCount:12,engineExport:['godot','phaser'],engineRuntimePlayed:false,portableExact:36,linkedPortableExact:36,linkedExact:36,directionalExportExact:36,directionSet:linked.directionSet,editableArchive:'project .spriteforge supports animation; standalone editable_asset.export rejected animation; no false static copy',rows,audit,artisticScore:null}
  writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
  console.log(JSON.stringify({drawMs:proof.drawMs,stepsCount,toolCalls:Object.values(calls).reduce((n,r)=>n+r.count,0),frames:36,alpha:audit.summary.partialAlphaPixels,paletteOutside:audit.summary.paletteOutsidePixels},null,2));return proof
 }finally{app.close()}
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'')).href)await runChicken(resolve(process.argv[2]??'sample/blank-asset-benchmark/chicken'))
