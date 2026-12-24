import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,bounds} from '../../../core/raster.js'
import {clipOrder,clipSettings} from '../../../core/clips.js'
import {frameGameMetadata} from '../../../core/game-metadata.js'
import {skeletonContacts,solveSkeleton} from '../../../core/skeleton.js'
import {extendedActionTags} from '../../../core/extended-actions.js'
const here=new URL('./',import.meta.url),base=new URL('../../',here),read=n=>fs.readFileSync(new URL(n,base)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const fixtures=[
 ['herbalist32','character-stylized-walk-pro/art/styled-walk.spriteforge','character-stylized-walk-pro/art/walk-art-proof.json'],
 ['compact16','character-compact-rig-pro/art/compact-walk.spriteforge','character-compact-rig-pro/art/walk-art-proof.json'],
 ['knight','character-archetype-pro/knight/knight.spriteforge','character-archetype-pro/knight/knight-proof.json'],
 ['orc','character-archetype-pro/orc/orc.spriteforge','character-archetype-pro/orc/proof.json'],
 ['woman','character-archetype-pro/woman/woman.spriteforge','character-archetype-pro/woman/proof.json'],
 ['grip32','character-rig-pro-next/qa/grip-engine/grip-sockets.spriteforge','character-rig-pro-next/grip/crate-grip-proof.json'],
 ['grip16','character-rig-pro-next/qa/grip-compact-engine/grip-sockets.spriteforge','character-rig-pro-next/grip-compact/crate-grip-proof.json'],
 ['historical-v3','character-anatomy-walk-pro/motion/worker-motion.spriteforge','character-anatomy-walk-pro/motion/proof.json'],
 ['historical-original','character-animation-original-pro/motion/worker-motion.spriteforge','character-animation-original-pro/motion/proof.json'],
]
const oldProof=JSON.parse(read(fixtures[7][2])),archiveOld=JSON.parse(read(fixtures[7][1])),catalog=[...new Set([...archiveOld.project.assets[oldProof.donor.down].frames.map(f=>f.tag),...extendedActionTags])].sort();assert.equal(catalog.length,37)
function components(im,diagonal=false){
 const seen=new Set,cells=new Set();for(let i=0;i<im.w*im.h;i++)if(im.data[4*i+3])cells.add(i)
 const comps=[],steps=diagonal?[[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]:[[0,1],[0,-1],[1,0],[-1,0]]
 for(const i of cells){if(seen.has(i))continue;const q=[i];seen.add(i);for(let j=0;j<q.length;j++){const x=q[j]%im.w,y=Math.floor(q[j]/im.w);for(const [dx,dy]of steps){const u=x+dx,v=y+dy,k=v*im.w+u;if(u>=0&&u<im.w&&v>=0&&v<im.h&&cells.has(k)&&!seen.has(k)){seen.add(k);q.push(k)}}}comps.push(q.length)}
 return comps.sort((a,b)=>b-a)
}
function frameAudit(a,index,im){
 const f=a.frames[index],b=bounds(im),partial=im.data.filter((x,i)=>i%4===3&&x>0&&x<255).length,edge=b?b.x===0||b.y===0||b.x+b.w===im.w||b.y+b.h===im.h:false
 const controls=Object.values(f.bonePose??{}),game=frameGameMetadata(a,index)
 const c=a.skeleton?skeletonContacts(a.skeleton,f):[],errors=c.map(x=>x.error)
 const pose=a.skeleton?Object.fromEntries([...solveSkeleton(a.skeleton,f)].map(([id,j])=>[id,{x:j.x,y:j.y,angle:j.angle}])):{}
 return {index,tag:f.tag,timeMs:f.duration,event:f.event??null,anchor:a.anchor??[.5,.5],pivot:a.pivot??[.5,.5],rawHash:sha(im.data),pngHash:sha(png(im)),bounds:b,edge,partialAlpha:partial,components4:components(im),components8:components(im,true),poseControlCount:controls.length,rotationControlCount:controls.filter(c=>Math.abs(c.degrees??0)>1e-8).length,ikTargetCount:Object.keys(f.ikTargets??{}).length,ikContacts:c,maxIkError:errors.length?Math.max(...errors):null,pose,game}
}
const call=(e,t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
const output={catalog,sourceScope:'selected latest authored masters + two front grip fixtures + two earlier four-way authored sets, not donor generator copies',cases:[]}
for(const [name,path,pf]of fixtures){
 const source=read(path),sourceHash=sha(source),proof=JSON.parse(read(pf)),ids=proof.group??{down:proof.assetId},e=new Engine(':memory:'),other=new Engine(':memory:')
 try{
  const pid=call(e,'project.import_file',{data:source.toString('base64')}).id,archive=e.store.load(pid).p,initialVersion=e.store.row(pid).version,initialAssets=Object.fromEntries(Object.values(ids).map(id=>[id,structuredClone(archive.assets[id])]))
  const directionRows=[],assets={},all=[]
  for(const [direction,id]of Object.entries(ids)){
   const a=archive.assets[id],frames=a.frames.map((_,i)=>frameAudit(a,i,e.store.render(a,i)))
   const tags=[...new Set(a.frames.map(f=>f.tag))]
   const clips=Object.fromEntries(tags.map(tag=>{
    const order=clipOrder(a,tag),settings=clipSettings(a,tag),rows=order.map(i=>frames[i])
    directionRows.push({direction,id,tag,order})
    return [tag,{direction:settings?.direction??'none',loop:settings?.loop??true,order,durationMs:rows.reduce((t,f)=>t+f.timeMs,0),events:rows.filter(f=>f.event).map(f=>({index:f.index,event:f.event})),distinctRasters:new Set(rows.map(f=>f.rawHash)).size}]
   }))
   assets[id]={id,name:a.name,direction,canvas:[a.width,a.height],clips,frames,rigBoneCount:a.skeleton?.bones.length??0,ikChainCount:a.skeleton?.chains.length??0,gameSocketCount:a.gameSockets?.length??0}
   all.push(...frames)
  }
  // Full project portable roundtrip and exact selected frame raster/control data.
  const serialized=call(e,'project.export_file',{projectId:pid}),reopened=call(other,'project.import_file',{data:serialized.data}).id,restore=other.store.load(reopened).p
  for(const [id,v]of Object.entries(assets)){const a=restore.assets[id],before=initialAssets[id];assert.deepEqual(a.frames,before.frames);assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.clips,before.clips);assert.deepEqual(a.gameSockets,before.gameSockets)
   for(const f of v.frames){assert.equal(sha(other.store.render(a,f.index).data),f.rawHash,name+' '+id+' reopened rgba '+f.index);assert.deepEqual(frameGameMetadata(a,f.index),f.game)}
  }
  const enginePacks={}
  for(const engine of ['godot','phaser']){
   const pack=call(e,'export.engine',{projectId:pid,ids:Object.values(ids),engine}),bytes=Buffer.from(pack.data,'base64'),file=name+'-'+engine+'.zip'
   put(file,bytes);enginePacks[engine]={file,hash:sha(bytes),clipCount:pack.metadata.clips.length}
   for(const c of pack.metadata.clips){const v=assets[c.assetId],clip=v.clips[c.tag];assert.ok(clip);assert.equal(c.direction,clip.direction);assert.equal(c.loop,clip.loop);assert.deepEqual(c.frames.map(f=>f.index),clip.order);for(const f of c.frames){const x=v.frames[f.index];assert.equal(f.ms,x.timeMs);assert.equal(f.event??null,x.event);assert.deepEqual(f.anchor,x.anchor);assert.deepEqual(f.pivot,x.pivot);for(const k of ['sockets','hitboxes','hurtboxes'])assert.deepEqual(f[k],x.game[k])}}
  }
  const w=Math.max(...Object.values(assets).map(a=>a.canvas[0])),h=Math.max(...Object.values(assets).map(a=>a.canvas[1])),maxFrames=Math.max(...directionRows.map(r=>r.order.length))
  const grid=bitmap(w*maxFrames,h*directionRows.length)
  for(const [row,r]of directionRows.entries())for(const [column,index]of r.order.entries())blit(grid,e.store.render(archive.assets[r.id],index),column*w,row*h)
  put(name+'-native-grid.png',png(grid))
  const presentTags=[...new Set(Object.values(assets).flatMap(a=>Object.keys(a.clips)))].sort(),summary={
   frames:all.length,assets:Object.keys(assets).length,clipCount:directionRows.length,emptyFrames:all.filter(f=>!f.bounds).length,edgeFrames:all.filter(f=>f.edge).length,partialAlphaFrames:all.filter(f=>f.partialAlpha).length,disconnected4:all.filter(f=>f.components4.length>1).length,disconnected8:all.filter(f=>f.components8.length>1).length,posedFrames:all.filter(f=>f.poseControlCount).length,rotatedFrames:all.filter(f=>f.rotationControlCount).length,ikTargetFrames:all.filter(f=>f.ikTargetCount).length,socketFrames:all.filter(f=>f.game.sockets?.length).length,eventFrames:all.filter(f=>f.event).length,maxIkError:Math.max(0,...all.map(f=>f.maxIkError??0)),ikFramesOverHalfPixel:all.filter(f=>f.maxIkError>.5).length
  }
  assert.equal(e.store.row(pid).version,initialVersion);for(const [id,a]of Object.entries(initialAssets))assert.deepEqual(e.store.load(pid).p.assets[id],a);assert.equal(sha(read(path)),sourceHash)
  const record={name,sourceFile:path,sourceHash,sourceProtected:true,portableRoundtripExact:true,presentTags,missingCatalogTags:catalog.filter(t=>!presentTags.includes(t)),extraTags:presentTags.filter(t=>!catalog.includes(t)),directionsByTag:Object.fromEntries(presentTags.map(tag=>[tag,Object.values(assets).filter(a=>a.clips[tag]).map(a=>a.direction)])),summary,assets,gridRows:directionRows,enginePacks}
  put(name+'-proof.json',JSON.stringify(record,null,2)+'\n');output.cases.push({...record,assets:undefined,gridRows:undefined});console.log(name,JSON.stringify(summary),presentTags.join(','))
 }finally{e.store.db.close();other.store.db.close()}
}
output.total=Object.fromEntries(['frames','assets','clipCount','emptyFrames','edgeFrames','partialAlphaFrames','disconnected4','disconnected8','posedFrames','rotatedFrames','ikTargetFrames','socketFrames','eventFrames','ikFramesOverHalfPixel'].map(k=>[k,output.cases.reduce((n,c)=>n+c.summary[k],0)]))
put('native-audit.json',JSON.stringify(output,null,2)+'\n');console.log('TOTAL',output.total)
