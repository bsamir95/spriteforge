// Read frozen actual outputs independently. No regeneration of source art.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { Engine } from '../../../../core/index.js'
import { bitmap,blit,decode,png,bounds } from '../../../../core/raster.js'
import { framePlacements } from '../../../../core/layer-placement.js'
const here=new URL('../',import.meta.url),base=new URL('../../character-balanced-body-pro/',here),read=(at,n)=>readFileSync(new URL(n,at)),sha=b=>createHash('sha256').update(b).digest('hex')
const evidence=JSON.parse(read(here,'proof.json')),original=JSON.parse(read(base,'qa/native-rig-proof.json')),native=JSON.parse(read(base,'proof.json')),sizes=[]
assert.equal(evidence.records.length,4)
for(const r of evidence.records){
 const src=original.profiles.find(p=>p.id===r.profileId),sourceProfile=native.profiles.find(p=>p.id===r.profileId)
 const originalBytes=read(base,src.projectFile),project=read(here,r.portableProject.file)
 assert.equal(sha(originalBytes),r.sourceHash);assert.equal(sha(project),r.portableProject.sha256)
 const e=new Engine(':memory:')
 const call=(tool,args={})=>{const x=e.call(tool,args);assert.ok(x.ok,tool+JSON.stringify(x.error));return x.result}
 try{
  const sourcePid=call('project.import_file',{data:originalBytes.toString('base64')}).id,pid=call('project.import_file',{data:project.toString('base64')}).id
  const originalState=e.store.load(sourcePid).p,actual=()=>e.store.load(pid).p,go=(tool,args={})=>call(tool,{projectId:pid,...args})
  const sourceIds=Object.keys(originalState.assets), normalize=({projectId,...asset})=>asset
  for(const id of sourceIds){
   const a=originalState.assets[id],b=actual().assets[id];assert.deepEqual(normalize(b),normalize(a),'Source asset object changed '+id);assert.deepEqual(e.store.render(b,0).data,e.store.render(a,0).data)
  }
  let exported=0,duplicated=0,idleNeutral=0,supportMeasured=0,supportUnknown=0,maxSupport=0,paletteFrames=0,maxEndpointReachDelta=-Infinity,maxChainDelta=-Infinity
  const distinct={}
  const [w,h]=r.canvas
  for(const mode of ['mannequin','dressed']){
   const ids=r.group[mode].set,duplicate=go('character.duplicate_direction_set',{assetId:ids.down,name:'Independent QA '+mode}).directionSet.members
   const zipPath=fileURLToPath(new URL(r.profileId+'-'+mode+'-directional.zip',here))
   const metadata=JSON.parse(execFileSync('unzip',['-p',zipPath,'animations.json'],{maxBuffer:10000000}))
   const sheet=decode(execFileSync('unzip',['-p',zipPath,'sheet.png'],{maxBuffer:10000000}))
   assert.deepEqual(metadata,r.modes[mode].exportMetadata);assert.deepEqual(metadata.cell,r.canvas)
   distinct[mode]={}
   for(const d of evidence.directionOrder){
    const a=actual().assets[ids[d]],b=actual().assets[duplicate[d]],source=actual().assets[r.group[mode].sourceSet[d]],dir=r.modes[mode].directions[d],ow=e.store.render(source,0)
    const allowed=new Set
    for(const l of source.layers){const x=e.store.render(source,0,l.id);for(let i=0;i<x.data.length;i+=4)if(x.data[i+3])allowed.add(x.data.subarray(i,i+3).toString('hex'))}
    assert.equal(a.frames.length,r.recipe.frameCount+2);assert.deepEqual(a.anchor,r.anchor.map((v,i)=>v/r.canvas[i]));assert.deepEqual(a.anchor,source.anchor)
    assert.deepEqual(e.store.render(a,0).data,ow.data);idleNeutral++
    distinct[mode][d]={}
    const origins={}
    for(const [tag,clip]of Object.entries(dir.clips)){
     distinct[mode][d][tag]=new Set(clip.frames.map(f=>f.hash)).size
     for(const f of clip.frames){
      const im=e.store.render(a,f.index),cloned=e.store.render(b,f.index),mf=metadata.frames.find(x=>x.assetId===a.id&&x.index===f.index)
      assert.deepEqual(im.data,cloned.data);duplicated++
      assert.equal(sha(png(im)),f.hash);assert.ok(mf);assert.equal(mf.tag,tag);assert.equal(mf.duration,f.duration);assert.deepEqual(mf.anchor,a.anchor);assert.deepEqual(mf.pivot,a.pivot);assert.equal(mf.loop,true);assert.equal(mf.direction,d);assert.equal(mf.event,null)
      const [x,y,ww,hh]=mf.rect;assert.deepEqual([ww,hh],[w,h])
      for(let row=0;row<h;row++)assert.deepEqual(sheet.data.subarray(((y+row)*sheet.w+x)*4,((y+row)*sheet.w+x+w)*4),im.data.subarray(row*w*4,(row+1)*w*4))
      exported++
      const bb=bounds(im);assert.ok(bb&&bb.x>0&&bb.y>0&&bb.x+bb.w<w&&bb.y+bb.h<h)
      for(let i=0;i<im.data.length;i+=4){const a=im.data[i+3];assert.ok(a===255||a===0);if(a)assert.ok(allowed.has(im.data.subarray(i,i+3).toString('hex')))}
      paletteFrames++
      if(tag!=='Walk')continue
      const phase=r.recipe.views[d].frames[f.position],owner=Array(w*h).fill(null),boots={}
      for(const {layer:l,over}of framePlacements(a,a.frames[f.index])){
       if(!l.visible||l.opacity*(over.opacity??1)===0)continue
       const v=e.store.render(a,f.index,l.id)
       if(l.name.endsWith(' boot'))boots[l.name]=v
       for(let i=0;i<w*h;i++)if(v.data[i*4+3])owner[i]=l.name
      }
      for(const s of ['near','far']){
       const n=s==='near'?'Near boot':'Far boot',boot=boots[n],opaque=[]
       for(let i=0;i<w*h;i++)if(boot.data[i*4+3])opaque.push(i)
       assert.ok(opaque.length)
       if(!phase.contacts[s].support){delete origins[s];continue}
       const y=Math.max(...opaque.map(i=>Math.floor(i/w))),isolated=opaque.filter(i=>Math.floor(i/w)===y),visible=isolated.filter(i=>owner[i]===n)
       if(visible.length!==isolated.length){supportUnknown++;continue}
       const c=[visible.reduce((sum,i)=>sum+i%w,0)/visible.length,y].map((v,i)=>v+phase.projectedWorld[i])
       origins[s]??=c;maxSupport=Math.max(maxSupport,Math.hypot(...c.map((v,i)=>v-origins[s][i])));supportMeasured++
       const p=phase.joints[s]
       // Compute projected endpoint/segment limits from frozen neutral joint recipe.
       const rest=sourceProfile.views[d].joints[s],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),restLen=dist(rest.hip,rest.knee)+dist(rest.knee,rest.ankle)
       maxEndpointReachDelta=Math.max(maxEndpointReachDelta,dist(p.hip,p.ankle)-restLen)
       maxChainDelta=Math.max(maxChainDelta,dist(p.hip,p.knee)+dist(p.knee,p.ankle)-restLen)
      }
     }
    }
   }
  }
  assert.ok(maxSupport<=.75)
  assert.equal(exported,r.summary.frames);assert.equal(duplicated,r.summary.frames);assert.equal(supportMeasured,r.summary.measuredSupportFrames);assert.equal(supportUnknown,r.summary.unknownSupportFrames)
  for(const id of sourceIds)assert.deepEqual(normalize(actual().assets[id]),normalize(originalState.assets[id]))
  const result={profileId:r.profileId,protectedSourceAssets:sourceIds.length,exported,duplicated,idleNeutral,supportMeasured,supportUnknown,maxSupport,paletteFrames,maxEndpointReachDelta,maxChainDelta,distinct}
  sizes.push(result);console.log(r.profileId,JSON.stringify(result))
 }finally{e.store.db.close()}
}
writeFileSync(new URL('qa/independent-proof.json',here),JSON.stringify({status:'actual frozen portable projects, independent layer ownership and export pixel QA; not an art score',sizes},null,2)+'\n')
