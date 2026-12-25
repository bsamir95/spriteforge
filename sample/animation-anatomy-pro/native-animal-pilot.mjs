/** Native animal verification, not an animal generator or semantic recognition.
 * Replays existing authored raster roles and builds rest-frame diagnostic
 * duplicates through public commands. Original source archives stay unchanged.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Engine } from '../../core/index.js'
import { clipOrder } from '../../core/clips.js'
import { bitmap, blit, png, resize } from '../../core/raster.js'
import { solveSkeleton } from '../../core/skeleton.js'
import { framePlacements } from '../../core/layer-placement.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const specs = {
  chicken: {
    front: '3d9b32f4-9de', sourceRight: '6c005c50-61c',
    roles: ['Feet and toes', 'Body, wing and tail', 'Head and comb'],
    semanticProfile: 'avian',
    shadow: 'Ground shadow',
  },
  gazelle: {
    front: 'faf79829-1e0', sourceRight: '501fc3d5-4e8',
    roles: ['Far pair · hand-authored cels', 'Torso & coat · native pixels', 'Near pair · hand-authored cels', 'Neck, head, horns & tail · native cels'],
    semanticProfile: 'quadruped',
    shadow: 'Ground contact shadow',
  }
}
const visibleCount = img => {
  let count = 0
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i]) { assert.equal(img.data[i], 255); count++ }
  return count
}
function rasterRuns(img, belongs) {
  const runs = []
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w;) {
    const at = (y*img.w+x)*4
    if (!img.data[at+3] || !belongs(x, y)) { x++; continue }
    assert.equal(img.data[at+3], 255)
    const color = img.data.readUInt32BE(at)
    let end = x+1
    while (end < img.w && belongs(end, y) && img.data.readUInt32BE((y*img.w+end)*4) === color) end++
    runs.push({x,y,length:end-x,color:'#'+img.data.subarray(at,at+3).toString('hex')})
    x = end
  }
  return runs
}
const all = () => true
const leftOf = x => u => u < x
const rightOf = x => u => u >= x

// Bone endpoints taken from the original authored right-side neutral pixel
// recipes: gazelle hip/knee/hock/hoof in sideLimb and hen toe centerline in
// partsFor (scripts/blank-asset-benchmark/*-pilot.js). They are intentionally
// a 2D rest annotation, never a retargeted motion rig.
const geometry = {
 chicken: {
   root: [12,14],
   layers: [
    ['Shadow','Ground shadow',all,null],
    ['Far leg','Feet and toes',leftOf(13),'far-ankle'],
    ['Near leg','Feet and toes',rightOf(13),'near-ankle'],
    ['Torso, wing and tail','Body, wing and tail',all,'trunk'],
    ['Head','Head and comb',all,'neck']
   ],
   bones: [
    ['far-ankle','trunk',[10,19]], ['far-toe','far-ankle',[10,21]],
    ['near-ankle','trunk',[14,19]], ['near-toe','near-ankle',[14,21]],
    ['neck','trunk',[16,12]], ['crown','neck',[16,7]]
   ],
 },
 gazelle: {
   root:[20,23],
   layers:[
    ['Shadow','Ground contact shadow',all,null],
    ['Far hind leg','Far pair · hand-authored cels',leftOf(23),'far-hind-hip'],
    ['Far foreleg','Far pair · hand-authored cels',rightOf(23),'far-fore-shoulder'],
    ['Torso','Torso & coat · native pixels',all,'trunk'],
    ['Near hind leg','Near pair · hand-authored cels',leftOf(23),'near-hind-hip'],
    ['Near foreleg','Near pair · hand-authored cels',rightOf(23),'near-fore-shoulder'],
    ['Tail','Neck, head, horns & tail · native cels',leftOf(20),'tail-root'],
    ['Head, neck and horns','Neck, head, horns & tail · native cels',rightOf(20),'neck'],
   ],
   bones:[
    ['far-hind-hip','trunk',[15,24]], ['far-hind-knee','far-hind-hip',[17,28]], ['far-hind-hock','far-hind-knee',[14,31]], ['far-hind-hoof','far-hind-hock',[15,36]],
    ['far-fore-shoulder','trunk',[31,24]], ['far-fore-knee','far-fore-shoulder',[30,30]], ['far-fore-hoof','far-fore-knee',[31,36]],
    ['near-hind-hip','trunk',[12,25]], ['near-hind-knee','near-hind-hip',[14,29]], ['near-hind-hock','near-hind-knee',[11,35]], ['near-hind-hoof','near-hind-hock',[12,40]],
    ['near-fore-shoulder','trunk',[29,25]], ['near-fore-knee','near-fore-shoulder',[28,31]], ['near-fore-hoof','near-fore-knee',[29,40]],
    ['tail-root','trunk',[8,20]], ['tail-tip','tail-root',[4,20]],
    ['neck','trunk',[31,22]], ['head','neck',[36,13]],
   ],
 }
}
function call(engine, tool, args) {
  const r = engine.call(tool, args)
  assert.ok(r.ok, tool + ': '+r.error?.message)
  return r.result
}
function makeRestDuplicate(engine, projectId, a, species) {
  const s=geometry[species], go=(tool,args)=>call(engine,tool,{projectId,...args})
  const source = engine.store.render(a,0)
  const {assetId,asset} = go('asset.create',{name:species+' authored rest anatomy diagnostic',width:a.width,height:a.height,category:'Animals'})
  go('asset.update',{assetId,patch:{references:[a.id],description:'One frozen original neutral raster, explicit side-view anatomical anchors; not an authored gait.',anchor:a.anchor,pivot:a.pivot,pixelScale:a.pixelScale,tileSize:a.tileSize,worldScale:a.worldScale,perspective:a.perspective}})
  const ids = {}
  for(const [i,[name,sourceName,where,boneId]] of s.layers.entries()){
    const layerId=i===0?asset.layers[0].id:go('layer.create',{assetId,name}).layerId
    if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
    const orig=a.layers.find(l=>l.name===sourceName)
    assert.ok(orig,sourceName)
    const img=engine.store.render(a,0,orig.id)
    const runs=rasterRuns(img,where)
    assert.ok(runs.length,name)
    go('draw.pixel_runs',{assetId,layerId,runs})
    ids[name]={layerId,boneId}
  }
  const get=()=>engine.store.load(projectId).p.assets[assetId]
  assert.deepEqual(engine.store.render(get(),0).data,source.data,'exact reassembly before rig')
  const coords = new Map([['trunk',s.root]])
  go('skeleton.add_bone',{assetId,boneId:'trunk',offset:s.root})
  for(const [boneId,parentId,xy] of s.bones){
    const parent=coords.get(parentId)
    go('skeleton.add_bone',{assetId,boneId,parentId,offset:xy.map((v,i)=>v-parent[i])})
    coords.set(boneId,xy)
  }
  for(const {boneId,layerId} of Object.values(ids))if(boneId)go('skeleton.bind_layer',{assetId,layerId,boneId,pivot:coords.get(boneId)})
  go('timeline.frame',{assetId,index:0,action:'update',tag:'Neutral',duration:500})
  go('timeline.clip',{assetId,tag:'Neutral',direction:'right',loop:false,order:[0]})
  const duplicate=get(), rebuilt=engine.store.render(duplicate,0)
  assert.deepEqual(rebuilt.data,source.data,'exact reassembly after rig')
  const solved=solveSkeleton(duplicate.skeleton,duplicate.frames[0])
  for(const [id,expected] of coords){
    const actual=solved.get(id)
    assert.deepEqual([actual.x,actual.y],expected,'rest joint '+id)
  }
  // Match each bound segment independently by its native isolated raster.
  // Only the bound joint and the visible region can be established; distal
  // joints on a shared leg layer remain unbound and are not new pose evidence.
  return {assetId,ids,coords,get,source,duplicate,rebuilt}
}
// Diagnostic overlay only: rig coordinates are solved by the existing engine.
// Far and near limbs have different colors to expose projected overlap.
function rigBoard(a,img){
 const scale=4,wide=img.w*scale,high=img.h*scale,b=bitmap(wide*2,high)
 for(let i=0;i<b.data.length;i+=4)b.data.set([49,60,61,255],i)
 const enlarged=resize(img,wide,high)
 blit(b,enlarged,0,0);blit(b,enlarged,wide,0)
 const joints=solveSkeleton(a.skeleton,a.frames[0])
 const point=id=>{const {x,y}=joints.get(id);return [wide+Math.round(x*scale+scale/2),Math.round(y*scale+scale/2)]}
 const color=id=>id.startsWith('far-')?[96,193,255,255]:id.startsWith('near-')?[255,172,100,255]:[177,255,152,255]
 const put=(x,y,col)=>{if(x>=wide&&x<b.w&&y>=0&&y<b.h)b.data.set(col,(y*b.w+x)*4)}
 for(const bone of a.skeleton.bones){
  if(!bone.parentId)continue
  const [x1,y1]=point(bone.parentId),[x2,y2]=point(bone.id),count=Math.max(Math.abs(x2-x1),Math.abs(y2-y1))
  for(let j=0;j<=count;j++)put(Math.round(x1+(x2-x1)*j/Math.max(1,count)),Math.round(y1+(y2-y1)*j/Math.max(1,count)),color(bone.id))
 }
 for(const bone of a.skeleton.bones){
  const [x,y]=point(bone.id)
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)put(x+dx,y+dy,[250,250,250,255])
 }
 return b
}
function nativeRoleRows(engine, a, names, indices){
  return indices.map(index=>{
    const composite=engine.store.render(a,index)
    const owner=new Array(a.width*a.height).fill(null),images=new Map()
    const placed=framePlacements(a,a.frames[index])
    for(const {layer,over} of placed){
      assert.equal(layer.visible,true); assert.equal(layer.opacity*(over.opacity??1),1); assert.equal(layer.blend,'normal')
      const img=engine.store.render(a,index,layer.id)
      visibleCount(img); images.set(layer.name,img)
      for(let i=0;i<owner.length;i++)if(img.data[4*i+3])owner[i]=layer.name
    }
    for(let i=0;i<owner.length;i++){
      assert.equal(Boolean(owner[i]),Boolean(composite.data[4*i+3]))
      if(owner[i])assert.equal(images.get(owner[i]).data.readUInt32BE(i*4),composite.data.readUInt32BE(i*4))
    }
    return {index,rgbaSha256:sha(composite.data),roles:names.map(name=>{
      const img=images.get(name)
      assert.ok(img,name)
      const nativePixels=visibleCount(img),visiblePixels=owner.filter(n=>n===name).length
      return {role:name,nativePixels,visiblePixels,occludedPixels:nativePixels-visiblePixels,rgbaSha256:sha(img.data)}
    })}
  })
}
function noRigParts(a, names){
 return names.map(role=>({role,layerIds:[a.layers.find(l=>l.name===role).id],minPixels:1}))
}

export async function runNativeAnimalPilot({output,python=true}={}){
 const engine=new Engine(':memory:')
 const results={}
 if(output)mkdirSync(output,{recursive:true})
 try{
  for(const [species,s] of Object.entries(specs)){
   const path=join(root,'sample','blank-asset-benchmark',species,species+'.spriteforge')
   const bytes=readFileSync(path),projectId=call(engine,'project.import_file',{data:bytes.toString('base64')}).id
   const get=()=>engine.store.load(projectId).p
   const sourceSnapshot=structuredClone(get())
   const members=get().assets[s.front].directionSet.members
   const rows=[]
   for(const [direction,assetId] of Object.entries(members)){
    const a=get().assets[assetId];assert.equal(a.skeleton,undefined)
    const parts=noRigParts(a,s.roles)
    for(const clip of a.clips){
     const indices=clipOrder(a,clip.tag),r=nativeRoleRows(engine,a,s.roles,indices)
     assert.ok(r.every(f=>f.roles.every(p=>p.nativePixels>0)))
     let report
     if(python){
      report=call(engine,'python_analysis.review',{projectId,assetId,options:{mode:'anatomy',clip:{tag:clip.tag,start:0,count:indices.length},parts}})
      const measured=report.analysis.report
      assert.equal(measured.scope,'declared-pixel-parts')
      assert.equal(measured.semanticRecognition,false)
      assert.equal(measured.groundContactInferred,false)
      assert.deepEqual(report.analysis.sources.map(f=>[f.index,f.rgbaSha256]),r.map(f=>[f.index,f.rgbaSha256]))
      assert.equal(measured.candidateCount,0)
      assert.equal(measured.frames.length,r.length)
      for(const [i,frame] of measured.frames.entries()){
       assert.equal(frame.index,r[i].index)
       assert.equal(frame.durationMs,a.frames[frame.index].duration)
       assert.deepEqual(frame.bones,[])
       assert.deepEqual(frame.contacts,[])
       assert.deepEqual(frame.connections,[])
       assert.equal(frame.parts.length,r[i].roles.length)
       for(const [j,part] of frame.parts.entries()){
        const expected=r[i].roles[j], state=expected.visiblePixels===expected.nativePixels?'visible':expected.visiblePixels?'partly-occluded':'occluded'
        assert.equal(part.role,expected.role)
        assert.equal(part.boneId,null)
        assert.equal(part.placedPixels,expected.nativePixels)
        assert.equal(part.visiblePixels,expected.visiblePixels)
        assert.equal(part.layers[0].rgbaSha256,expected.rgbaSha256)
        assert.equal(part.state,state)
        assert.equal(part.nearestJointDistance,null)
        assert.deepEqual(part.issues,[])
       }
      }
     }
     rows.push({direction,tag:clip.tag,indices,native:r, ...(report?{python:report.analysis}: {})})
    }
   }
   assert.deepEqual(get(),sourceSnapshot,'all animal read-only requests')
   const sourceRight=sourceSnapshot.assets[s.sourceRight]
   assert.equal(sourceRight.skeleton,undefined)
   const rest=makeRestDuplicate(engine,projectId,sourceRight,species)
   const parts=Object.entries(rest.ids).filter(([,i])=>i.boneId).map(([role,{boneId,layerId}])=>({boneId,role,layerIds:[layerId],minPixels:1,jointTolerance:2}))
   const check=()=>call(engine,'python_analysis.review',{projectId,assetId:rest.assetId,options:{mode:'anatomy',clip:{tag:'Neutral',start:0,count:1},parts}})
   const restBefore=structuredClone(get()), positive=python?check().analysis:null
   assert.deepEqual(get(),restBefore)
   const good=rest.rebuilt
   // Deliberately detach one actual bound leg from this diagnostic duplicate.
   // Other original assets and positive frame remain byte-identical.
   const leg=species==='chicken'?'Near leg':'Near foreleg'
   const layerId=rest.ids[leg].layerId
   call(engine,'timeline.keyframe',{projectId,assetId:rest.assetId,index:0,layerId,x:species==='chicken'?5:10,y:-3})
   const detached=engine.store.render(rest.get(),0)
   assert.notDeepEqual(detached.data,good.data)
   const detachedBefore=structuredClone(get()), detachedReview=python?check().analysis:null
   assert.deepEqual(get(),detachedBefore)
   call(engine,'history.undo',{projectId})
   assert.deepEqual(engine.store.render(rest.get(),0).data,good.data)
   // Clear frame cel without deleting the actual layer/bone.
   call(engine,'timeline.cel',{projectId,assetId:rest.assetId,layerId,index:0,op:'clear'})
   const missing=engine.store.render(rest.get(),0)
   assert.notDeepEqual(missing.data,good.data)
   const missingBefore=structuredClone(get()), missingReview=python?check().analysis:null
   assert.deepEqual(get(),missingBefore)
   call(engine,'history.undo',{projectId})
   assert.deepEqual(engine.store.render(rest.get(),0).data,good.data)
   // A fully occluded bound leg is not a missing leg. Add a cover using the
   // exact currently visible colors of the composite at its placed pixels.
   // The composite must be identical; only topmost ownership changes.
   const legRaster=engine.store.render(rest.get(),0,layerId)
   const coverId=call(engine,'layer.create',{projectId,assetId:rest.assetId,name:'Diagnostic identical-color occluder'}).layerId
   const coverRuns=rasterRuns(good,(x,y)=>Boolean(legRaster.data[(y*sourceRight.width+x)*4+3]))
   const steps=coverRuns.map(({x,y,length,color})=>({tool:'draw.stroke',args:{assetId:rest.assetId,layerId:coverId,kind:'pencil',points:length===1?[[x,y]]:[[x,y],[x+length-1,y]],size:1,color}}))
   for(let i=0;i<steps.length;i+=80)call(engine,'workflow.batch',{projectId,steps:steps.slice(i,i+80)})
   const covered=engine.store.render(rest.get(),0)
   assert.deepEqual(covered.data,good.data)
   const coveredBefore=structuredClone(get()), occludedReview=python?check().analysis:null
   assert.deepEqual(get(),coveredBefore)
   call(engine,'layer.delete',{projectId,assetId:rest.assetId,layerId:coverId})
   assert.deepEqual(engine.store.render(rest.get(),0).data,good.data)
   for(const [id,a] of Object.entries(sourceSnapshot.assets))assert.deepEqual(get().assets[id],a)
   assert.deepEqual(readFileSync(path),bytes)
   const exportData=call(engine,'project.export_file',{projectId}).data
   const reopenId=call(engine,'project.import_file',{data:exportData}).id
   const reopened=engine.store.load(reopenId).p.assets[rest.assetId]
   assert.deepEqual(engine.store.render(reopened,0).data,good.data)
   assert.deepEqual(reopened.skeleton,rest.get().skeleton)
   if(python){
    const find=(review,role)=>review.report.frames[0].parts.find(p=>p.role===role)
    assert.equal(positive.report.scope,'skeletal-pixel')
    assert.equal(positive.report.candidateCount,0)
    assert.equal(positive.report.semanticRecognition,false)
    assert.equal(positive.report.groundContactInferred,false)
    assert.equal(positive.report.frames[0].bones.length,rest.duplicate.skeleton.bones.length)
    const d=find(detachedReview,leg),m=find(missingReview,leg),o=find(occludedReview,leg)
    assert.ok(d.issues.includes('joint-detached-candidate'))
    assert.ok(d.nearestJointDistance>2)
    assert.equal(m.state,'empty-source')
    assert.ok(m.issues.includes('empty-source'))
    assert.equal(m.placedPixels,0)
    assert.equal(o.state,'occluded')
    assert.equal(o.placedPixels,visibleCount(legRaster))
    assert.equal(o.visiblePixels,0)
    assert.equal(o.nearestJointDistance,null)
    assert.deepEqual(o.issues,[])
    assert.equal(occludedReview.report.candidateCount,0)
    assert.equal(occludedReview.report.frames[0].connections.find(c=>c.child===leg).distance,null)
   }
   if(output){
    const board=bitmap(sourceRight.width*3,sourceRight.height)
    for(const [i,img] of [good,detached,missing].entries())blit(board,img,i*sourceRight.width,0)
    writeFileSync(join(output,species+'-controls-1x.png'),png(board))
    writeFileSync(join(output,species+'-controls-4x.png'),png(resize(board,board.w*4,board.h*4)))
    writeFileSync(join(output,species+'-rest-rig-4x.png'),png(rigBoard(rest.duplicate,good)))
    writeFileSync(join(output,species+'-rest-diagnostic.spriteforge'),Buffer.from(exportData,'base64'))
   }
   results[species]={
    sourceSha256:sha(bytes),unrigged:true,profile:s.semanticProfile,
    nativeFrames:rows.reduce((n,r)=>n+r.indices.length,0),clips:rows,
    limits:'No individual limb/head/tail inference from grouped cels; source has no joint or IK motion, this is explicit pixel evidence.',
    restDiagnostic:{
     direction:'right',nativeFrame:0,rigBones:rest.get().skeleton.bones.length,boundLayers:rest.get().skeleton.bindings.length,
     compositeRgbaSha256:sha(good.data),exactSourcePixels:true,portableReplayExact:true,
     positive,detached:{role:leg,rgbaSha256:sha(detached.data),analysis:detachedReview},
     missing:{role:leg,rgbaSha256:sha(missing.data),analysis:missingReview},
     occluded:{role:leg,placedPixels:visibleCount(legRaster),visiblePixels:0,exactComposite:true,analysis:occludedReview},
     note:'Frozen rest annotation; distal joints are authored projection landmarks, not independently bound upper/lower limb sprites or actual gait motion.'
    }
   }
  }
  const report={verifiedPython:python,visualReview:'Human Review Required',results}
  if(output)writeFileSync(join(output,'native-animal-anatomy-proof.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{engine.store.db.close()}
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const output=resolve(process.argv[2]??join(root,'output','native-animal-anatomy'))
 const r=await runNativeAnimalPilot({output,python:!process.argv.includes('--no-python')})
 console.log(JSON.stringify({verifiedPython:r.verifiedPython,summary:Object.fromEntries(Object.entries(r.results).map(([species,v])=>[species,{nativeFrames:v.nativeFrames,clips:v.clips.length,rigBones:v.restDiagnostic.rigBones,boundLayers:v.restDiagnostic.boundLayers,exactSourcePixels:v.restDiagnostic.exactSourcePixels,portableReplayExact:v.restDiagnostic.portableReplayExact}]))},null,2))
}
