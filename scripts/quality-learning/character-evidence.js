/**
 * Research-only, category-specific native character evidence.
 * Real existing SpriteForge projects; no tutorial images or new art claims.
 * Controls are isolated copies in memory, never source project mutations.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { Engine } from '../../core/index.js'
import { auditAnatomy } from '../../core/animation-anatomy-qa.js'
import { clipOrder, clipSettings } from '../../core/clips.js'
import { bitmap, blit, png, decode, resize } from '../../core/raster.js'

const ROOT='sample/quality-learning-pro/character'
const hash=b=>createHash('sha256').update(b).digest('hex')
const fileRef=path=>({path,sha256:hash(readFileSync(path))})
const dump=(path,value)=>{writeFileSync(path,JSON.stringify(value,null,2)+'\n');return fileRef(path)}
const viewsOrder=['down','down-right','right','up-right','up','up-left','left','down-left']
const sources=[
  {key:'compact',groupId:'profile-native-body',familyId:'profile-native-body',role:'train',
    path:'sample/character-profile-motion-pro/motion/compact-1x1-motion.spriteforge',front:'5822d532-94e',
    rights:'docs/CHARACTER-PROFILE-MOTION-PRO.az.md',visualHistory:'Prior technical prototype explicitly not artistically accepted.'},
  {key:'tall',groupId:'profile-native-body',familyId:'profile-native-body',role:'train',
    path:'sample/character-profile-motion-pro/motion/adult-1x2-motion.spriteforge',front:'ebf8900f-da6',
    rights:'docs/CHARACTER-PROFILE-MOTION-PRO.az.md',visualHistory:'Prior technical prototype explicitly not artistically accepted.'},
  {key:'orchard',groupId:'orchard-native-worker',familyId:'orchard-native-worker',role:'validation',
    path:'sample/character-final-visual-pro/worker-motion.spriteforge',front:'1cc3cceb-787',
    rights:'docs/CHARACTER-ANIMATION-ORIGINAL-PRO.az.md',visualHistory:'Past native iteration; no new independent visual approval for these exact artifacts.'},
  {key:'orc',groupId:'broad-native-orc',familyId:'broad-native-orc',role:'test',
    path:'sample/character-archetype-pro/orc/orc.spriteforge',front:'844cdf55-2d5',
    rights:'docs/CHARACTER-ARCHETYPE-PRO.az.md',visualHistory:'Prior scoped art score 7.8/10, not a new independent approval or premium positive.'}
]

const rgbaHash=b=>hash(b.data)
const palette=images=>[...new Set(images.flatMap(im=>{
  const colors=new Set();for(let i=0;i<im.data.length;i+=4)if(im.data[i+3])colors.add('#'+im.data.subarray(i,i+3).toString('hex'))
  return [...colors]
}))].sort()
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const copy=im=>({w:im.w,h:im.h,data:Buffer.from(im.data)})
const profile=a=>({pivot:a.pivot,anchor:a.anchor,width:a.width,height:a.height})
function nativePng(path,im){
  const bytes=png(im)
  const reopened=decode(bytes)
  assert.equal(rgbaHash(reopened),rgbaHash(im),'PNG must preserve source native bytes')
  writeFileSync(path,bytes)
  return {path,pngSha256:hash(bytes),rgbaSha256:rgbaHash(im),width:im.w,height:im.h}
}
function clipView(a,direction,tag,indices){
  return {asset:a,direction,clips:new Map([[tag,indices.map((index,position)=>({assetId:a.id,direction,tag,index,position}))]])}
}
function headTorso(a){
  const names=a.layers.map(l=>l.name)
  return [names.includes('Face')?'Face':'Head',names.includes('Tunic')?'Tunic':'Torso']
}
function parts(a){
  const [head,torso]=headTorso(a)
  // Only standing/walk (not crouch, jump, death, ghost or VFX).
  // One visible boot is enough: opposite foot can be genuinely occluded.
  return [
    {name:'head',layerNames:[head,'Hair',...(a.layers.some(l=>l.name==='Hood')?['Hood']:[])],minVisibleLayers:1,minVisiblePixels:1},
    {name:'torso',layerNames:[torso],minVisibleLayers:1,minVisiblePixels:1},
    {name:'boot',layerNames:['Near boot','Far boot'],minVisibleLayers:1,minVisiblePixels:1},
  ]
}
function layerEvidence(store,views,getImage){
  const p=parts(views[0].asset)
  if(!views.every(({asset})=>p.every(x=>x.layerNames.every(n=>asset.layers.filter(l=>l.name===n).length===1))))
    return {status:'unknown',reason:'Explicit named anatomy unavailable'}
  const r=auditAnatomy({store,views,getImage,options:{parts:p,stableColorLayers:[],fragments:{connectivity:8,maxPixels:2}}})
  return {status:r.framesNotComparable?'unknown':r.parts.some(x=>x.belowThreshold)?'failed':'measured',report:r,
    scope:'Visible layer ownership, only declared standing/walk profiles; not anatomy beauty or inferred body part.'}
}
function readMetrics(images){
  return images.map(im=>{
    let n=0,partial=0,minX=im.w,minY=im.h,maxX=-1,maxY=-1
    const seen=new Uint8Array(im.w*im.h)
    let components=0,maxArea=0
    for(let i=0;i<seen.length;i++){
      const alpha=im.data[4*i+3]
      if(alpha){n++;if(alpha!==255)partial++;const x=i%im.w,y=Math.floor(i/im.w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
      if(!alpha||seen[i])continue
      components++;seen[i]=1;const stack=[i]
      for(let p=0;p<stack.length;p++){
        const j=stack[p],x=j%im.w,y=Math.floor(j/im.w)
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if(!dy&&!dx)continue
          const u=x+dx,v=y+dy,k=v*im.w+u
          if(u<0||v<0||u>=im.w||v>=im.h||seen[k]||!im.data[k*4+3])continue
          seen[k]=1;stack.push(k)
        }
      }
      maxArea=Math.max(maxArea,stack.length)
    }
    return {visible:n,partialAlpha:partial,components8:components,largestComponent:maxArea,bounds:n?[minX,minY,maxX-minX+1,maxY-minY+1]:null,
      edgeContact:n>0&&(minX===0||minY===0||maxX===im.w-1||maxY===im.h-1),baselineY:n?maxY:null}
  })
}
function contactTrack(){
  // Existing real Phaser frame-onset proof for the Orchard right walk only.
  const root='sample/character-final-visual-pro/evidence/engine/'
  const sole=JSON.parse(readFileSync(root+'sole-contact-proof.json','utf8')).results.find(x=>x.direction==='right'&&x.start===0)
  const timeline=JSON.parse(readFileSync(root+'phaser-proof.json','utf8')).measurements.find(x=>x.facing==='right').samples
  const anchor=JSON.parse(readFileSync(root+'scene-proof.json','utf8')).sceneAnchor
  return {name:'Near boot',tolerance:.5,colors:[[52,42,50]],samples:sole.runtimeWindows[0].frameOnsets.map((t,i)=>{
    const r=timeline.find(x=>x.t===t);assert.equal(r.frame,i)
    const p=sole.visibleSolePixels[i];assert.ok(Number.isInteger(p.x))
    return {index:4+i,sole:[p.x,p.y],world:[r.x,r.y],anchor}
  })}
}
function motionEvidence(python,images,indices,options){
  // Reuse existing optional read-only worker; do not reinvent motion analysis.
  const data=JSON.stringify({command:'review',width:images[0].w,height:images[0].h,frames:images.map((im,i)=>({index:indices[i],rgba:im.data.toString('base64'),sha256:rgbaHash(im)})),options:{mode:'motion',loop:true,binaryAlpha:true,maxArtifactPixels:2,...options}})
  const r=spawnSync(python,['-I','-B','-u','plugins/python-analysis/worker.py'],{input:data,encoding:'utf8',timeout:5000,maxBuffer:65536,windowsHide:true})
  assert.equal(r.status,0,r.stderr||String(r.error))
  const result=JSON.parse(r.stdout)
  assert.deepEqual(result.sources.map(x=>x.rgbaSha256),images.map(rgbaHash))
  return result.report
}
const frameContract=(a,tag,indices)=>({tag,loop:clipSettings(a,tag)?.loop??true,sequence:indices.map(index=>({index,tag:a.frames[index].tag,duration:a.frames[index].duration,event:a.frames[index].event??null}))})
function shift(im,dx){
  const out=bitmap(im.w,im.h)
  blit(out,im,dx,0)
  return out
}
function board(path,clean,modified){
  const w=clean[0].w,h=clean[0].h,im=bitmap(Math.max(clean.length,modified.length)*w,2*h)
  clean.forEach((f,i)=>blit(im,f,i*w,0));modified.forEach((f,i)=>blit(im,f,i*w,h))
  writeFileSync(path+'-1x.png',png(im))
  writeFileSync(path+'-4x.png',png(resize(im,im.w*4,im.h*4)))
}

export async function characterEvidence({python,output=ROOT}) {
  mkdirSync(output,{recursive:true})
  const candidates=[],cases=[],locks={},sourceProof=[]
  for(const spec of sources){
    const bytes=readFileSync(spec.path),sourceHash=hash(bytes),e=new Engine(':memory:')
    try{
      const imported=await e.execute('project.import_file',{data:bytes.toString('base64')});assert.ok(imported.ok,imported.error?.message)
      const pid=imported.result.id,initial=e.store.load(pid),project=initial.p
      const counts=()=>['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('select count(*) n from '+t).get().n)
      const initialCounts=counts(),front=project.assets[spec.front],members=front.directionSet.members
      const dirs=viewsOrder.filter(x=>Object.hasOwn(members,x))
      const all=dirs.map(direction=>({direction,a:project.assets[members[direction]]}))
      const right=project.assets[members.right]
      const idleTag=front.frames.find(f=>f.tag.toLowerCase()==='idle').tag
      const walkTag=right.frames.find(f=>f.tag.toLowerCase()==='walk').tag
      const neutral=all.map(({direction,a})=>({direction,a,index:clipOrder(a,idleTag)[0]}))
      const walkIndices=clipOrder(right,walkTag)
      assert.ok(walkIndices.length===4||walkIndices.length===8)
      const originals=neutral.map(({a,index})=>e.store.render(a,index))
      const walkOriginal=walkIndices.map(i=>e.store.render(right,i))
      const originalStaticPalette=palette(originals), originalWalkPalette=palette(walkOriginal)
      const expectedStaticProfiles=neutral.map(x=>profile(x.a)),expectedWalkProfile=profile(right)
      const expectedFrames=frameContract(right,walkTag,walkIndices)
      locks[spec.groupId]=spec.role
      const source={path:spec.path,sha256:sourceHash,license:'repository-original',rightsReviewed:true,rightsEvidence:fileRef(spec.rights)}
      sourceProof.push({source,key:spec.key,role:spec.role,groupId:spec.groupId,visualHistory:spec.visualHistory,
        directions:dirs,staticPalette:originalStaticPalette,walkPalette:originalWalkPalette,expectedFrames,expectedStaticProfiles,
        frames:walkOriginal.map(rgbaHash)})

      function add({id,category,images,allowedPalette,checks,caseType,groundTruth,metrics,boardPaths=[]}){
        const dest=output+'/'+id;mkdirSync(dest,{recursive:true})
        const artifacts=images.map((im,i)=>nativePng(dest+'/frame-'+String(i).padStart(2,'0')+'.png',im))
        const report={candidateId:id,artifactRgbaSha256s:artifacts.map(x=>x.rgbaSha256),caseType,groundTruth,
          sourceKey:spec.key,sourceSha256:sourceHash,checks,metrics,visualHistory:spec.visualHistory,boardPaths,
          limitations:'Only technical, profile-specific evidence. No independent visual acceptance, no art score, no tutorial assets, no automatic correction.'}
        const evidence=dump(dest+'/evidence.json',report)
        const refChecks=Object.fromEntries(Object.entries(checks).filter(([,x])=>typeof x.passed==='boolean').map(([k,v])=>[k,{passed:v.passed,evidence}]))
        candidates.push({id,category,groupId:spec.groupId,familyId:spec.familyId,producerId:'spriteforge-native-corpus',role:spec.role,
          source,artifacts,contract:{allowedPalette,alpha:'binary'},checks:refChecks})
        const hardPixel=images.some(im=>readMetrics([im])[0].partialAlpha>0)||palette(images).some(x=>!allowedPalette.includes(x))
        cases.push({id,category,caseType,groundTruth,technicalFailures:Object.entries(checks).filter(([,x])=>x.passed===false).map(([k])=>k),
          missingChecks:Object.entries(checks).filter(([,x])=>x.passed===null).map(([k])=>k),hardPixel,evidence:evidence.path})
      }
      function staticCase(kind){
        const views=neutral.map(({a,direction,index})=>({a:structuredClone(a),direction,index}))
        const replacement=new Map()
        if(kind==='duplicate-direction'){
          const left=views.find(x=>x.direction==='left'),rightN=views.find(x=>x.direction==='right')
          replacement.set(left.a.id+'/'+left.index,e.store.render(rightN.a,rightN.index))
        }
        const getImage=(a,index)=>replacement.get(a.id+'/'+index)??e.store.render(a,index)
        const images=views.map(x=>getImage(x.a,x.index))
        const metrics=readMetrics(images),anatomy=layerEvidence(e.store,views.map(x=>clipView(x.a,x.direction,idleTag,[x.index])),getImage)
        const left=views.findIndex(x=>x.direction==='left'),r=views.findIndex(x=>x.direction==='right')
        const equalOpposite=rgbaHash(images[left])===rgbaHash(images[r])
        const pivotExact=views.every((x,i)=>same(profile(x.a),expectedStaticProfiles[i]))
        const allDirected=new Set(views.map(x=>x.a.id)).size===dirs.length&&views.every((x,i)=>x.direction===dirs[i]&&x.a.directionSet?.id===front.directionSet.id&&Object.keys(x.a.directionSet.members).length===dirs.length&&dirs.every(d=>x.a.directionSet.members[d]===members[d]))
        const checks={
          silhouetteReadability:{passed:metrics.every(x=>x.visible>0&&x.components8===1),scope:'Technical proxy: connected nonempty silhouette only. Human readability undetermined.',metrics},
          anatomyConsistency:{passed:anatomy.status==='unknown'?null:anatomy.status==='measured',scope:anatomy.scope,anatomy},
          pivotAlignment:{passed:pivotExact,scope:'Explicit authored normalized pivot and anchor; not world contact.',profiles:views.map(x=>profile(x.a))},
          directionConsistency:{passed:allDirected&&!equalOpposite,scope:'Declared reciprocal direction group and distinct explicit opposite raster; does not infer visual gaze or require asymmetry.',allDirected,equalOpposite}
        }
        const id=spec.key+'-neutral-'+kind
        if(kind!=='native'){
          const path=output+'/'+id+'-comparison';board(path,originals,images)
          add({id,category:'character',images,allowedPalette:originalStaticPalette,checks,caseType:'controlled-negative',groundTruth:'Left view replaced by exact right native raster without changing declared direction.',metrics,boardPaths:[path+'-1x.png',path+'-4x.png']})
          assert.equal(checks.directionConsistency.passed,false)
        }else add({id,category:'character',images,allowedPalette:originalStaticPalette,checks,caseType:'native-control',groundTruth:'Original neutral direction poses; technical control, no premium reference label.',metrics})
      }
      function walkCase(kind){
        const a=structuredClone(right),indices=[...walkIndices]
        const replacement=new Map(),tracks=spec.key==='orchard'?[contactTrack()]:[]
        if(kind==='missing-boots'){
          const index=indices[1]
          for(const layer of a.layers.filter(l=>['Near boot','Far boot'].includes(l.name)))a.frames[index].overrides[layer.id]={...a.frames[index].overrides[layer.id],opacity:0}
        }else if(kind==='palette-flicker'||kind==='partial-alpha'){
          const im=copy(e.store.render(a,indices[1]));const at=im.data.findIndex((_,i)=>i%4===3&&im.data[i]===255)-3
          assert.ok(at>=0);if(kind==='palette-flicker')im.data.set([255,1,254,255],at);else im.data[at+3]=128;replacement.set(a.id+'/'+indices[1],im)
        }else if(kind==='wrong-timing')a.frames[indices[1]].duration+=37
        else if(kind==='pivot-drift')a.pivot=[a.pivot[0]+1/a.width,a.pivot[1]]
        else if(kind==='contact-slip'){
          const i=indices[1],im=e.store.render(a,i);replacement.set(a.id+'/'+i,shift(im,2));tracks[0].samples[1].sole[0]+=2
        }else if(kind==='wrong-loop') {
          assert.ok(a.clips.some(c=>c.tag===walkTag));a.clips.find(c=>c.tag===walkTag).loop=false
        }
        const getImage=(a,index)=>replacement.get(a.id+'/'+index)??e.store.render(a,index)
        const images=indices.map(i=>getImage(a,i))
        const semantics=frameContract(a,walkTag,indices)
        const m=motionEvidence(python,images,indices,{loop:semantics.loop,pivots:indices.map(()=>[a.pivot[0]*a.width,a.pivot[1]*a.height]),contactTracks:tracks})
        const anatomy=layerEvidence(e.store,[clipView(a,'right',walkTag,indices)],getImage)
        const distinct=new Set(images.map(rgbaHash)).size
        const contact=m.contacts[0]??null
        const contactFail=contact?.exceedsTolerance===true
        const metrics=readMetrics(images)
        const moved=distinct>=2
        // Occlusion is unknown rather than a pass unless at least one observable boot
        // is proven. An explicit measured contact violation is a hard failure.
        const motionPass=contactFail||!moved||anatomy.status==='failed'?false:anatomy.status==='unknown'||contact?.status!=='measured'?null:true
        const checks={
          motionConsistency:{passed:motionPass,moved,distinctFrames:distinct,anatomy,contact,
            contactStatus:contact?.status??'not-measured-no-world-track',temporalCandidates:m.temporal.candidateCount,
            scope:'Named visible parts and actual varied poses. Historical measured Orchard world contact only; other cases have no world contact proof.'},
          pivotAlignment:{passed:same(profile(a),expectedWalkProfile),scope:'Native authored pivot/anchor unchanged; no universal pixel height target.',actual:profile(a),expected:expectedWalkProfile},
          frameSemantics:{passed:same(semantics.sequence,expectedFrames.sequence),scope:'Exact nominated source clip order, phase index, duration and event metadata.',actual:semantics.sequence,expected:expectedFrames.sequence},
          loopOrTransition:{passed:semantics.loop!==expectedFrames.loop?false:m.boundary?.outlierCandidate===true?null:true,
            scope:'Authored loop contract; statistical seam outlier requires manual review, not defect inference.',expectedLoop:expectedFrames.loop,actualLoop:semantics.loop,boundary:m.boundary}
        }
        const descriptions={
          native:'Unmodified native walk clip, technical control only.',
          'missing-boots':'Both named boot layers hidden only in one frame. No intentional swing/occlusion inference.',
          'palette-flicker':'One opaque visible pixel changed to deliberate foreign RGB, alpha unchanged.',
          'partial-alpha':'One opaque visible pixel changed to alpha128, RGB unchanged.',
          'wrong-timing':'One authored frame duration changed by +37ms without changing native pixels.',
          'pivot-drift':'Declared horizontal pivot shifted by 1 native px; native pixels unchanged.',
          'contact-slip':'Historical real right-walk onset retained, one raster shifted +2px, the visible sole nominated at shifted position.',
          'wrong-loop':'Declared source loop changed to nonloop without changing native pixels.'
        }
        const id=spec.key+'-walk-'+kind
        const path=output+'/'+id+'-comparison'
        if(kind!=='native'&&['missing-boots','palette-flicker','partial-alpha','contact-slip'].includes(kind))board(path,walkOriginal,images)
        add({id,category:'animation',images,allowedPalette:originalWalkPalette,checks,caseType:kind==='native'?'native-control':'controlled-negative',
          groundTruth:descriptions[kind],metrics:{raster:metrics,motion:m},boardPaths:kind!=='native'&&['missing-boots','palette-flicker','partial-alpha','contact-slip'].includes(kind)?[path+'-1x.png',path+'-4x.png']:[]})
        if(kind==='missing-boots')assert.equal(checks.motionConsistency.passed,false)
        if(kind==='wrong-timing')assert.equal(checks.frameSemantics.passed,false)
        if(kind==='pivot-drift')assert.equal(checks.pivotAlignment.passed,false)
        if(kind==='wrong-loop')assert.equal(checks.loopOrTransition.passed,false)
        if(kind==='contact-slip'){assert.ok(contactFail);assert.equal(contact.maxWorldDrift,2.4)}
      }
      staticCase('native');staticCase('duplicate-direction')
      walkCase('native');walkCase('missing-boots');walkCase('palette-flicker');walkCase('partial-alpha');walkCase('wrong-timing');walkCase('pivot-drift')
      if(spec.key==='orchard'){walkCase('contact-slip');walkCase('wrong-loop')}
      // Candidate art construction and corruption never changes source project,
      // SQLite rows, pixel blobs, revisions or earlier authored source archive.
      assert.deepEqual(e.store.load(pid),initial);assert.deepEqual(counts(),initialCounts)
      assert.equal(hash(readFileSync(spec.path)),sourceHash)
    }finally{e.store.db.close()}
  }
  // All known corruptions should have factual failure or explicit pixel contract failure.
  assert.ok(cases.filter(x=>x.caseType==='controlled-negative').every(x=>x.hardPixel||x.technicalFailures.length>0))
  const manifest={schemaVersion:1,groupLocks:locks,candidates}
  dump(output+'/manifest.json',manifest)
  // A real non-character project asset must abstain rather than acquire invented anatomy.
  const nonCharacter=new Engine(':memory:')
  let outOfScope
  try{const p=nonCharacter.store.load('woodland').p,a=p.assets.cottage
    assert.ok(a);outOfScope=layerEvidence(nonCharacter.store,[clipView(a,'none',a.frames[0].tag,[0])],(asset,index)=>nonCharacter.store.render(asset,index))
    assert.equal(outOfScope.status,'unknown')
  }finally{nonCharacter.store.db.close()}
  const summary={format:'spriteforge.character-evidence.v1',outOfScope,sources:sourceProof,cases,
    nativeFrames:candidates.reduce((sum,c)=>sum+c.artifacts.length,0),
    controlledNegatives:cases.filter(x=>x.caseType==='controlled-negative').length,
    nativeControls:cases.filter(x=>x.caseType==='native-control').length,
    sourceUnchanged:true,visualReview:null,
    references:[{url:'https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation',principles:'Compare rotations, synchronized pose dimensions, deliberate simplification and consistent phase rhythm.'},
      {url:'https://saint11.org/blog/consistency/',principles:'Native project grid and style consistency; intentional exceptions are not automatically wrong.'},
      {url:'https://saint11.org/blog/pixel-art-tutorials/',principles:'Tutorial topics used for guidance, not pixels or training examples.'}]}
  dump(output+'/summary.json',summary)
  return {manifest,summary}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await characterEvidence({python:process.env.SPRITEFORGE_TEST_PYTHON||'python3',output:process.argv[2]||ROOT})
 console.log(JSON.stringify({nativeFrames:result.summary.nativeFrames,nativeControls:result.summary.nativeControls,controlledNegatives:result.summary.controlledNegatives,
   cases:result.summary.cases.map(x=>({id:x.id,technicalFailures:x.technicalFailures,missingChecks:x.missingChecks,hardPixel:x.hardPixel}))},null,2))
}
