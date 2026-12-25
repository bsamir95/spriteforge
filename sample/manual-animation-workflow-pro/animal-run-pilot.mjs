// Manual run-clip diagnostic. A user's existing native gazelle raster is split,
// bound and keyed with ordinary editable SpriteForge commands. No generator,
// private renderer or semantic recognition. Source archive never modified.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync,writeFileSync,mkdirSync,existsSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { studio } from '../../sdk.js'
import { bitmap,blit,bounds,decode,png,resize,region } from '../../core/raster.js'
import { solveSkeleton } from '../../core/skeleton.js'

const source=process.argv[2]??'output/native-animal-verified/gazelle-rest-diagnostic.spriteforge'
const out=resolve(process.argv[3]??'output/manual-animation-animal')
assert.ok(existsSync(source),'Reproduce native rest rig using the earlier native-animal-pilot first')
mkdirSync(out,{recursive:true})
const bytes=readFileSync(source),sha=b=>createHash('sha256').update(b).digest('hex')
const archive=JSON.parse(bytes),restSource=Object.values(archive.project.assets).find(a=>a.name==='gazelle authored rest anatomy diagnostic')
assert.ok(restSource?.skeleton)
const db=join(out,'authoring.sqlite')
assert.ok(!existsSync(db),'Choose a new output folder to avoid overwriting a live project')
const app=studio({database:db})
const call=async(tool,args={})=>(await app.call(tool,args)).result
const sourceId=(await call('project.import_file',{data:bytes.toString('base64')})).id
const go=async(tool,args={})=>call(tool,{projectId:sourceId,...args})
const asset=async id=>(await go('asset.inspect',{assetId:id})).asset
const render=async (id,frame=0,layerId)=>decode(Buffer.from((await go('render.preview',{assetId:id,frame,...(layerId?{layerId}:{})})).data,'base64'))
const snapshot=await asset(restSource.id), original=await render(restSource.id)
const priorOriginals=[]
for(const originalAsset of Object.values(archive.project.assets).filter(a=>a.id!==restSource.id)){
 const originalState=await asset(originalAsset.id),hashes=[]
 for(let i=0;i<originalState.frames.length;i++)hashes.push(sha((await render(originalAsset.id,i)).data))
 priorOriginals.push({state:originalState,hashes})
}
const noGenerator=true
const splitSpec={
 'Far hind leg':[['Far hind thigh','far-hind-hip',-Infinity,28],['Far hind shin','far-hind-knee',28,31],['Far hind foot','far-hind-hock',31,Infinity]],
 'Near hind leg':[['Near hind thigh','near-hind-hip',-Infinity,29],['Near hind shin','near-hind-knee',29,35],['Near hind foot','near-hind-hock',35,Infinity]],
 'Far foreleg':[['Far fore upper','far-fore-shoulder',-Infinity,30],['Far fore lower','far-fore-knee',30,Infinity]],
 'Near foreleg':[['Near fore upper','near-fore-shoulder',-Infinity,31],['Near fore lower','near-fore-knee',31,Infinity]],
}
// One shared existing joint row preserves rest pixels exactly and provides an
// overlap when rotating two rigid native pixel layers. The split rows are
// manually declared rest landmarks, not color-based automatic segmentation.
function pixelRuns(img,y0=-Infinity,y1=Infinity){
 const runs=[]
 for(let y=0;y<img.h;y++)for(let x=0;x<img.w;){
   const at=(y*img.w+x)*4
   if(y<y0||y>y1||img.data[at+3]===0){x++;continue}
   assert.equal(img.data[at+3],255)
   const color=img.data.readUInt32BE(at)
   let end=x+1
   while(end<img.w&&img.data.readUInt32BE((y*img.w+end)*4)===color)end++
   runs.push({x,y,length:end-x,color:'#'+img.data.subarray(at,at+3).toString('hex')});x=end
 }
 return runs
}
function count(img){let n=0;for(let i=3;i<img.data.length;i+=4)if(img.data[i])n++;return n}
function sheet(images,scale){
 const b=bitmap(images[0].w*images.length,images[0].h)
 images.forEach((im,i)=>blit(b,im,i*im.w,0))
 return scale===1?b:resize(b,b.w*scale,b.h*scale)
}
function connected(img) {
 const w=img.w,h=img.h,mask=new Uint8Array(w*h)
 for(let i=0;i<w*h;i++)mask[i]=img.data[i*4+3]!==0
 let total=0,sizes=[]
 for(let i=0;i<mask.length;i++)if(mask[i]){
  ++total;let q=[i];mask[i]=0
  for(let j=0;j<q.length;j++){
   const pos=q[j],x=pos%w,y=Math.floor(pos/w)
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const nx=x+dx,ny=y+dy,p=ny*w+nx
    if(nx>=0&&nx<w&&ny>=0&&ny<h&&mask[p]){mask[p]=0;q.push(p)}
   }
  }
  sizes.push(q.length)
 }
 return sizes.sort((a,b)=>b-a)
}
// Hand-authored side-view gait study, eight discrete FK keys, not a gait
// generator. All joint lengths remain fixed by the existing rig solver.
// Each row: trunk height shift, tail, neck, four groups of joint rotations.
// Hind: hip/knee/hock, fore: shoulder/knee. Negative = forward on screen.
const keyframes=[
 {phase:'front-reach',root:-1,tail:-8,neck:3,fh:[30,-28,4],nh:[25,-12,0],ff:[-33,8],nf:[-25,5],ms:72,event:'reach'},
 {phase:'front-load',root:0,tail:-4,neck:7,fh:[16,-48,34],nh:[20,-50,30],ff:[-14,3],nf:[-5,-1],ms:72,event:'front_contact'},
 {phase:'fold',root:-1,tail:4,neck:4,fh:[-15,-35,35],nh:[-22,-28,40],ff:[15,42],nf:[5,50],ms:65},
 {phase:'gather',root:-1,tail:10,neck:4,fh:[-44,15,32],nh:[-39,-4,28],ff:[35,30],nf:[44,20],ms:68},
 {phase:'hind-reach',root:-1,tail:6,neck:4,fh:[-25,35,3],nh:[-33,30,5],ff:[38,-12],nf:[28,18],ms:69},
 {phase:'hind-load',root:0,tail:1,neck:-7,fh:[-10,10,0],nh:[-5,5,0],ff:[20,-10],nf:[22,-20],ms:72,event:'hind_contact'},
 {phase:'push-off',root:-1,tail:-6,neck:-2,fh:[28,10,-8],nh:[24,12,-6],ff:[-15,-4],nf:[-12,0],ms:68},
 {phase:'extended',root:-1,tail:-9,neck:3,fh:[44,-8,0],nh:[40,0,-4],ff:[-46,2],nf:[-39,0],ms:70,event:'flight'},
]
try{
 const {assetId}=await go('asset.create',{name:'Gazelle · editable running study',width:snapshot.width,height:snapshot.height,category:'Animals'})
 await go('asset.update',{assetId,patch:{references:[snapshot.id],description:'Existing native side raster split at manually selected joints. Editable eight-key rig study, not a generated or artist-approved gait.',anchor:snapshot.anchor,pivot:snapshot.pivot,pixelScale:snapshot.pixelScale,tileSize:snapshot.tileSize,worldScale:snapshot.worldScale,perspective:snapshot.perspective}})
 const draft=await asset(assetId), initialId=draft.layers[0].id
 const defs=[]
 for(const old of snapshot.layers){
  const im=await render(snapshot.id,0,old.id),binding=snapshot.skeleton.bindings.find(b=>b.layerId===old.id)
  const entries=splitSpec[old.name]??[[old.name,binding?.boneId,-Infinity,Infinity]]
  for(const [name,boneId,y0,y1] of entries){
   const layerId=defs.length===0?initialId:(await go('layer.create',{assetId,name})).layerId
   if(defs.length===0)await go('layer.update',{assetId,layerId,patch:{name}})
   const runs=pixelRuns(im,y0,y1)
   assert.ok(runs.length,'empty split '+name)
   await go('draw.pixel_runs',{assetId,layerId,runs})
   defs.push({name,boneId,layerId,sourceLayer:old.name,pixels:runs.reduce((s,r)=>s+r.length,0)})
  }
 }
 assert.deepEqual((await render(assetId)).data,original.data,'split rest raster must remain exact')
 const restJoints=solveSkeleton(snapshot.skeleton,{})
 for(const b of snapshot.skeleton.bones)await go('skeleton.add_bone',{assetId,boneId:b.id,...(b.parentId?{parentId:b.parentId}:{}),offset:b.offset})
 for(const d of defs)if(d.boneId){const j=restJoints.get(d.boneId);await go('skeleton.bind_layer',{assetId,layerId:d.layerId,boneId:d.boneId,pivot:[j.x,j.y]})}
 await go('timeline.frame',{assetId,index:0,action:'update',tag:'Neutral',duration:500})
 await go('timeline.clip',{assetId,tag:'Neutral',direction:'right',loop:false,order:[0]})
 assert.deepEqual((await render(assetId)).data,original.data,'bound rest raster must remain exact')
 const beforeRun=await asset(assetId)
 // Add eight new frames, without modifying the saved neutral cel.
 for(const [i,k] of keyframes.entries()){
  const f=i+1
  await go('timeline.frame',{assetId,index:i,action:'duplicate'})
  await go('timeline.frame',{assetId,index:f,action:'update',tag:'Run',duration:k.ms,event:k.event??''})
  const angles={'tail-root':k.tail,neck:k.neck,
   'far-hind-hip':k.fh[0],'far-hind-knee':k.fh[1],'far-hind-hock':k.fh[2],
   'near-hind-hip':k.nh[0],'near-hind-knee':k.nh[1],'near-hind-hock':k.nh[2],
   'far-fore-shoulder':k.ff[0],'far-fore-knee':k.ff[1],
   'near-fore-shoulder':k.nf[0],'near-fore-knee':k.nf[1]}
  await go('workflow.batch',{steps:[
   {tool:'skeleton.pose',args:{assetId,index:f,boneId:'trunk',y:k.root}},
   ...Object.entries(angles).map(([boneId,degrees])=>({tool:'skeleton.pose',args:{assetId,index:f,boneId,degrees}})),
  ]})
 }
 await go('timeline.clip',{assetId,tag:'Run',direction:'right',loop:true,order:[1,2,3,4,5,6,7,8]})
 const authored=await asset(assetId), imgs=[],rows=[]
 assert.deepEqual(authored.frames[0],beforeRun.frames[0]);assert.deepEqual(authored.clips[0],beforeRun.clips[0])
 assert.deepEqual((await render(assetId)).data,original.data)
 for(const [i,k] of keyframes.entries()){
  const index=i+1,im=await render(assetId,index),j=solveSkeleton(authored.skeleton,authored.frames[index])
  const shadow=await render(assetId,index,defs[0].layerId)
  assert.deepEqual(shadow.data,(await render(assetId,0,defs[0].layerId)).data)
  // Assess animal silhouette separately from intentional detached shadow.
  const body=bitmap(im.w,im.h)
  for(const d of defs.slice(1))blit(body,await render(assetId,index,d.layerId),0,0)
  const b=bounds(body)
  assert.ok(b.x>0&&b.y>0&&b.x+b.w<body.w&&b.y+b.h<body.h,'clipped '+k.phase)
  let maxError=0
  for(const bone of authored.skeleton.bones){if(!bone.parentId)continue;const p=j.get(bone.parentId),q=j.get(bone.id);maxError=Math.max(maxError,Math.abs(Math.hypot(p.x-q.x,p.y-q.y)-Math.hypot(...bone.offset)))}
  assert.ok(maxError<1e-7,'FK changed a segment length')
  rows.push({index,phase:k.phase,duration:k.ms,event:k.event??null,rgbaSha256:sha(im.data),bounds:b,bodyComponents:connected(body),visiblePixels:count(body),maxBoneLengthError:maxError,
   hooves:Object.fromEntries(['far-hind-hoof','near-hind-hoof','far-fore-hoof','near-fore-hoof'].map(id=>{const p=j.get(id);return [id,[p.x,p.y]]}))})
  imgs.push(im)
 }
 assert.equal(new Set(rows.map(r=>r.rgbaSha256)).size,8)
 writeFileSync(join(out,'gazelle-run-1x.png'),png(sheet(imgs,1)))
 writeFileSync(join(out,'gazelle-run-4x.png'),png(sheet(imgs,4)))
 const python=(await go('python_analysis.review',{assetId,options:{mode:'anatomy',clip:{tag:'Run',start:0,count:8}}}))
 assert.deepEqual(python.analysis.sources.map(f=>f.rgbaSha256),rows.map(r=>r.rgbaSha256))
 assert.equal(python.analysis.report.frames.length,8)
 assert.ok(python.analysis.report.frames.every(f=>f.bones.every(b=>!b.candidate)),'unexpected FK segment candidate')
 writeFileSync(join(out,'gazelle-run-anatomy.json'),JSON.stringify(python,null,2)+'\n')
 // Export the actual editable project and runtime animation metadata+atlas.
 const portable=Buffer.from((await go('project.export_file')).data,'base64')
 writeFileSync(join(out,'gazelle-run-editable.spriteforge'),portable)
 const reopenId=(await call('project.import_file',{data:portable.toString('base64')})).id
 const re=(await call('asset.inspect',{projectId:reopenId,assetId})).asset
 assert.deepEqual(re.skeleton,authored.skeleton);assert.deepEqual(re.frames,authored.frames);assert.deepEqual(re.clips,authored.clips)
 for(const row of rows){const b=decode(Buffer.from((await call('render.preview',{projectId:reopenId,assetId,frame:row.index})).data,'base64'));assert.equal(sha(b.data),row.rgbaSha256)}
 const engines={}
 for(const engine of ['godot','phaser']){
  const pack=Buffer.from((await go('export.engine',{ids:[assetId],engine})).data,'base64')
  writeFileSync(join(out,engine+'.zip'),pack)
  const files=unzipSync(pack), clips=JSON.parse(Buffer.from(files['animations.json']).toString())
  const run=clips.find(c=>c.tag==='Run')
  assert.equal(run.direction,'right');assert.equal(run.loop,true)
  assert.deepEqual(run.frames.map(f=>[f.index,f.ms,f.event||null]),rows.map(r=>[r.index,r.duration,r.event]))
  const atlas=decode(Buffer.from(files['atlas.png']))
  for(const [i,f] of run.frames.entries())assert.equal(sha(region(atlas,...f.rect).data),rows[i].rgbaSha256)
  engines[engine]={sha256:sha(pack),atlasExact:true,clipCount:clips.length,frameOccurrences:clips.reduce((n,c)=>n+c.frames.length,0)}
 }
 // No untouched source asset or original clip may be changed.
 assert.deepEqual(await asset(snapshot.id),snapshot)
 for(const {state,hashes} of priorOriginals){assert.deepEqual(await asset(state.id),state);for(let i=0;i<hashes.length;i++)assert.equal(sha((await render(state.id,i)).data),hashes[i])}
 assert.deepEqual(readFileSync(source),bytes)
 const result={scope:'Manual editable side-view FK run exercise; diagnostic only, no premium artistic, gait physics or ground-contact guarantee',noGenerator,sourceSha256:sha(bytes),sourceUnchanged:true,restExact:true,portableReopenExact:true,assetId,
   boneCount:authored.skeleton.bones.length,layerCount:authored.layers.length,bindingCount:authored.skeleton.bindings.length,
   originalAssetsUnchanged:priorOriginals.length,originalFramesUnchanged:priorOriginals.reduce((n,a)=>n+a.hashes.length,0),frames:rows,python:{candidateCount:python.analysis.report.candidateCount,
    frames:python.analysis.report.frames.map(f=>({index:f.index,candidateCount:f.candidateCount,parts:f.parts.map(p=>({role:p.role,state:p.state,issues:p.issues,nearestJointDistance:p.nearestJointDistance})),connections:f.connections.filter(c=>c.candidate)}))},engines}
 writeFileSync(join(out,'gazelle-run-proof.json'),JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify({assetId,frames:rows.map(r=>({phase:r.phase,components:r.bodyComponents,visible:r.visiblePixels,hooves:r.hooves})),candidateCount:result.python.candidateCount,engines,sourceUnchanged:true},null,2))
}finally{app.close()}
