// Compatible-rig pack transfer using an actual custom quadruped. No copied
// donor pixels: target coat is independently changed before motion is appended.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize,region} from '../../core/raster.js'
import {unzipSync} from 'fflate'

const input=process.argv[2]??'output/manual-animation-animal/final/gazelle-run-editable.spriteforge'
const out=resolve(process.argv[3]??'output/manual-animation-animal/pack-transfer')
mkdirSync(out,{recursive:true})
const bytes=readFileSync(input),archive=JSON.parse(bytes),source=Object.values(archive.project.assets).find(a=>a.name==='Gazelle · editable running study')
assert.ok(source)
const sha=b=>createHash('sha256').update(b).digest('hex')
const db=join(out,'probe.sqlite');assert.ok(!existsSync(db),'Use a fresh output folder')
const app=studio({database:db})
const call=async(tool,args={})=>(await app.call(tool,args)).result
const projectId=(await call('project.import_file',{data:bytes.toString('base64')})).id
const go=(tool,args={})=>call(tool,{projectId,...args})
const asset=async assetId=>(await go('asset.inspect',{assetId})).asset
const render=async(assetId,frame=0)=>decode(Buffer.from((await go('render.preview',{assetId,frame})).data,'base64'))
const alphaEqual=(a,b)=>{assert.equal(a.data.length,b.data.length);for(let i=3;i<a.data.length;i+=4)assert.equal(a.data[i],b.data[i])}
const changed=(a,b)=>{let n=0;for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32LE(i)!==b.data.readUInt32LE(i))n++;return n}
try{
 const donor=await asset(source.id), donorFrames=[]
 for(let i=0;i<donor.frames.length;i++)donorFrames.push(await render(donor.id,i))
 const {assetId}=await go('asset.duplicate',{assetId:donor.id,name:'Gazelle · independent darker coat / neutral drawing'})
 for(let index=donor.frames.length-1;index>=1;index--)await go('timeline.frame',{assetId,index,action:'delete'})
 const base=await asset(assetId)
 assert.equal(base.frames.length,1);assert.deepEqual(base.clips,[{tag:'Neutral',direction:'right',loop:false,order:[0]}])
 // Explicit color choices from the original native palette. Reuse darker
 // existing shades for the coat, without changing silhouettes or joints.
 const mapping=[{from:'#d9a36a',to:'#b47b52'},{from:'#b47b52',to:'#896047'},{from:'#eac58a',to:'#d9a36a'},{from:'#896047',to:'#694936'}]
 await go('palette.map_layers',{assetId,layerIds:base.layers.filter(l=>l.name!=='Shadow').map(l=>l.id),mapping})
 const local=await render(assetId),targetBefore=await asset(assetId)
 alphaEqual(local,donorFrames[0]);assert.ok(changed(local,donorFrames[0])>100)
 const args={assetId,sourceAssetId:donor.id,tags:['Run'],targetFrame:0}
 const reviewResponse=await app.call('timeline.preview_motion_pack',{projectId,...args})
 const review=reviewResponse.result
 assert.equal(review.donorArtworkTransferred,false);assert.equal(review.frameCount,8)
 assert.equal(review.rows[0].rasterDependent,false);assert.equal(review.rows[0].distinctRenders,8)
 assert.deepEqual(await asset(assetId),targetBefore);assert.deepEqual(await asset(donor.id),donor)
 assert.equal(review.reviewedVersion,reviewResponse.version)
 writeFileSync(join(out,'preview.png'),Buffer.from(review.data,'base64'))
 const applied=await go('timeline.apply_motion_pack',{...args,expectedVersion:review.reviewedVersion,reviewToken:review.reviewToken})
 assert.equal(applied.reviewToken,review.reviewToken)
 const target=await asset(assetId)
 assert.deepEqual(target.layers,targetBefore.layers);assert.deepEqual(target.skeleton,targetBefore.skeleton);assert.deepEqual(target.frames[0],targetBefore.frames[0])
 assert.deepEqual(target.clips[0],targetBefore.clips[0])
 assert.deepEqual((await render(assetId)).data,local.data)
 const donorClip=donor.clips.find(c=>c.tag==='Run'),targetClip=target.clips.find(c=>c.tag==='Run')
 assert.deepEqual(targetClip,donorClip)
 const body=bitmap(donor.width*8,donor.height*2),proof=[]
 for(const [i,df] of donorClip.order.entries()){
  const index=targetClip.order[i],frame=target.frames[index],src=donor.frames[df],result=await render(assetId,index)
  assert.deepEqual(frame.bonePose,src.bonePose);assert.equal(frame.duration,src.duration);assert.equal(frame.event,src.event)
  assert.deepEqual(frame.overrides,targetBefore.frames[0].overrides)
  assert.equal(sha(result.data),review.rows[0].frames[i].rgbaSha256)
  alphaEqual(result,donorFrames[df]);assert.ok(changed(result,donorFrames[df])>100)
  blit(body,donorFrames[df],i*donor.width,0);blit(body,result,i*donor.width,donor.height)
  proof.push({index,donorIndex:df,rgbaSha256:sha(result.data),differentDonorRgbPixels:changed(result,donorFrames[df]),sameAlpha:true,duration:frame.duration,event:frame.event||null})
 }
 writeFileSync(join(out,'donor-target-1x.png'),png(body));writeFileSync(join(out,'donor-target-4x.png'),png(resize(body,body.w*4,body.h*4)))
 const exported=Buffer.from((await go('project.export_file')).data,'base64')
 writeFileSync(join(out,'quadruped-motion-pack-editable.spriteforge'),exported)
 const reopenedId=(await call('project.import_file',{data:exported.toString('base64')})).id
 for(const p of proof){const r=await call('render.preview',{projectId:reopenedId,assetId,frame:p.index});assert.equal(sha(decode(Buffer.from(r.data,'base64')).data),p.rgbaSha256)}
 const engines={}
 for(const engine of ['godot','phaser']){
  const z=Buffer.from((await go('export.engine',{ids:[assetId],engine})).data,'base64'),pack=unzipSync(z)
  const clip=JSON.parse(Buffer.from(pack['animations.json']).toString()).find(c=>c.tag==='Run'),atlas=decode(Buffer.from(pack['atlas.png']))
  assert.equal(clip.direction,'right');assert.equal(clip.loop,true)
  assert.deepEqual(clip.frames.map(x=>[x.index,x.ms,x.event||null]),proof.map(p=>[p.index,p.duration,p.event]))
  for(const [i,f] of clip.frames.entries())assert.equal(sha(region(atlas,...f.rect).data),proof[i].rgbaSha256)
  writeFileSync(join(out,engine+'.zip'),z);engines[engine]={atlasExact:true,sha256:sha(z)}
 }
 assert.deepEqual(await asset(donor.id),donor);for(let i=0;i<donorFrames.length;i++)assert.deepEqual((await render(donor.id,i)).data,donorFrames[i].data)
 assert.deepEqual(readFileSync(input),bytes)
 const summary={scope:'Compatible declared quadruped rig motion transfer. Same geometry and facing only; no arbitrary animal recognition, no donor artwork or animation generation.',sourceUnchanged:true,donorArtworkTransferred:false,targetNeutralPreserved:true,previewExact:true,portableReopenExact:true,assetId,donorId:donor.id,bodyPlan:'19-bone quadruped',targetArtDiffPixels:changed(local,donorFrames[0]),frames:proof,engines}
 writeFileSync(join(out,'proof.json'),JSON.stringify(summary,null,2)+'\n')
 console.log(JSON.stringify(summary,null,2))
}finally{app.close()}
