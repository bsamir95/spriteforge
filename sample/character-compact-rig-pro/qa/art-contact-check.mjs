// Independently look at actual authored layer renders and R/G/B/A for a
// physical sole marker. A hidden/absent marker is unknown, not zero drift.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode} from '../../../core/raster.js'
import {framePlacements} from '../../../core/layer-placement.js'
const read=n=>fs.readFileSync(new URL('../art/'+n,import.meta.url)),p=JSON.parse(read('walk-art-proof.json')),src=read('compact-walk.spriteforge'),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,r.error?.message);return r.result}
try{
 assert.equal(sha(src),p.projectHash)
 const pid=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args)=>call(t,{projectId:pid,...args}),rows={}
 for(const d of Object.keys(p.group)){
  const r=p.records[d],a=e.store.load(pid).p.assets[r.assetId],frames=[]
  const rest=go('skeleton.inspect_pose',{assetId:a.id,index:0}).joints.find(j=>j.boneId==='head')
  const headLayers=['Head','Hair'].map(name=>a.layers.find(l=>l.name===name))
  const shift=(im,dx,dy)=>{const shifted=bitmap(16,16);for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=(y*16+x)*4;if(!im.data[i+3])continue;const u=x+dx,v=y+dy;assert.ok(u>=0&&u<16&&v>=0&&v<16);shifted.data.set(im.data.subarray(i,i+4),(v*16+u)*4)}return shifted}
  for(const f of r.frames){
   const actual=e.store.render(a,f.frame),bytes=Buffer.from(go('render.preview',{assetId:a.id,frame:f.frame}).data,'base64');assert.equal(sha(bytes),f.hash);assert.deepEqual(decode(bytes).data,actual.data)
   if(f.tag!=='walk')continue
   const owner=Array(256).fill(null),composed=bitmap(16,16)
   for(const {layer:l,over}of framePlacements(a,a.frames[f.frame])){
    if(!l.visible||l.opacity*(over.opacity??1)===0)continue
    const im=e.store.render(a,f.frame,l.id);for(let i=0;i<256;i++)if(im.data[4*i+3]===255)owner[i]=l.name
    blit(composed,im,0,0)
   }
   assert.deepEqual(composed.data,actual.data)
   const sole={}
   for(const [side,s]of Object.entries(f.sole)){
    const i=s.native[1]*16+s.native[0],seen=owner[i]===s.expectedRole
    assert.equal(seen,s.visible)
    assert.equal(owner[i],s.owner)
    sole[side]={planted:s.planted,visible:seen,native:s.native,actualOwner:owner[i],expectedRole:s.expectedRole,nativeWorld:seen?s.nativeWorld:null}
   }
   const posed=go('skeleton.inspect_pose',{assetId:a.id,index:f.frame}).joints.find(j=>j.boneId==='head'),dx=posed.x-rest.x,dy=posed.y-rest.y
   assert.ok(Number.isInteger(dx)&&Number.isInteger(dy))
   for(const layer of headLayers){const original=e.store.render(a,0,layer.id);const rendered=e.store.render(a,f.frame,layer.id);assert.deepEqual(rendered.data,shift(original,dx,dy).data,d+' face/head not rigid translation '+f.frame+' '+layer.name)}
   const eyes=Object.keys(f.headMarkers).filter(k=>k.endsWith('-eye')).length
   const rgb=actual.data
   let totalEyePixels=0
   for(let i=0;i<rgb.length;i+=4)if(rgb[i+3]===255&&rgb.subarray(i,i+3).toString('hex')==='392a3d')totalEyePixels++
   assert.equal(totalEyePixels,eyes,'face marker not preserved '+d+'/'+f.frame)
   frames.push({phase:f.phase,position:f.position,sole,eyePixels:eyes})
  }
  rows[d]=frames
 }
 const all=Object.values(rows).flatMap(a=>a.flatMap(f=>Object.values(f.sole).filter(s=>s.planted)))
 const result={actualFrames:32,sourceUnchanged:sha(read('compact-walk.spriteforge'))===p.projectHash,physicalPlantedSamples:all.length,visibleOwnedSoleSamples:all.filter(s=>s.visible).length,unknownSamples:all.filter(s=>!s.visible).length,faceMarkerCountsVerified:true,rigidHeadHairEveryWalkFrame:true,rows}
 fs.writeFileSync(new URL('art-contact-proof.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
 console.log({...result,rows:undefined})
}finally{e.store.db.close()}
