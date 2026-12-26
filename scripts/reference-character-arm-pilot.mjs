// Manually chosen visible front-arm partition for this one reviewed source.
// No body segmentation model, hidden-side reconstruction or automatic full rig.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {bitmap,blit,bounds,png,resize,decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'
const [input,out]=process.argv.slice(2);assert.ok(input&&out)
mkdirSync(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex')
const sourceBytes=readFileSync(input),e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
const components=b=>{
 const visited=new Uint8Array(b.w*b.h),all=[]
 for(let i=0;i<visited.length;i++){if(visited[i]||!b.data[i*4+3])continue;visited[i]=1;const q=[i];for(let j=0;j<q.length;j++){const k=q[j],x=k%b.w,y=Math.floor(k/b.w);for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){const r=ny*b.w+nx;if(nx>=0&&ny>=0&&nx<b.w&&ny<b.h&&!visited[r]&&b.data[r*4+3]){visited[r]=1;q.push(r)}}}all.push(q.length)}
 return all.sort((a,b)=>b-a)
}
try{
 const projectId=call('project.import_file',{data:sourceBytes.toString('base64')}).id
 const p=e.store.load(projectId).p,source=Object.values(p.assets).find(a=>a.name==='AI reference · down')
 assert.ok(source&&source.width===24&&source.height===32&&source.frames.length===1&&source.layers.length===1)
 const original=e.store.render(source),originalHash=sha(original.data),sourceState=structuredClone(source)
 // This selection was reviewed against the exact source-view pixels, not inferred.
 const {assetId}=call('asset.duplicate',{projectId,assetId:source.id,name:'Manual visible arm articulation pilot'})
 const state=()=>e.store.load(projectId).p.assets[assetId]
 const bodyLayer=state().layers[0].id,rect={x:15,y:13,width:3,height:9}
 call('selection.create_mask',{projectId,assetId,mode:'rectangle',...rect})
 const {layerId:armLayer}=call('layer.split_selection',{projectId,assetId,layerId:bodyLayer,name:'Manually separated visible arm'})
 call('selection.create_mask',{projectId,assetId,mode:'clear'})
 assert.deepEqual(e.store.render(state()).data,original.data)
 const arm=e.store.render(state(),0,armLayer),body=e.store.render(state(),0,bodyLayer)
 writeFileSync(join(out,'arm-layer.png'),png(arm));writeFileSync(join(out,'body-layer.png'),png(body))
 // Pivots are artist-declared visible landmarks, not extracted by a detector.
 call('skeleton.add_bone',{projectId,assetId,boneId:'root',offset:[12,29]})
 call('skeleton.add_bone',{projectId,assetId,boneId:'visible-arm',parentId:'root',offset:[3,-15]})
 call('skeleton.bind_layer',{projectId,assetId,layerId:bodyLayer,boneId:'root',pivot:[12,29]})
 call('skeleton.bind_layer',{projectId,assetId,layerId:armLayer,boneId:'visible-arm',pivot:[15,14]})
 assert.deepEqual(e.store.render(state()).data,original.data)
 const angles=[0,-10,-18,-10,0]
 for(let i=1;i<angles.length;i++)call('timeline.frame',{projectId,assetId,index:i-1,action:'duplicate'})
 for(let i=0;i<angles.length;i++){
  call('timeline.frame',{projectId,assetId,index:i,action:'update',tag:'Visible arm gesture',duration:100})
  call('skeleton.pose',{projectId,assetId,index:i,boneId:'visible-arm',degrees:angles[i]})
 }
 call('timeline.clip',{projectId,assetId,tag:'Visible arm gesture',direction:'down',loop:true})
 const result=state(),records=[],board=bitmap(24*angles.length,32)
 for(let i=0;i<angles.length;i++){
  const image=e.store.render(result,i),armFrame=e.store.render(result,i,armLayer),bodyFrame=e.store.render(result,i,bodyLayer)
  assert.deepEqual(bodyFrame.data,body.data)
  const box=bounds(image),parts=components(image)
  writeFileSync(join(out,'frame-'+i+'.png'),png(image));blit(board,image,24*i,0)
  records.push({frame:i,degrees:angles[i],bounds:box,sha256:sha(image.data),visibleComponents4:parts,armComponents4:components(armFrame)})
 }
 assert.equal(records[0].sha256,originalHash);assert.equal(records.at(-1).sha256,originalHash)
 writeFileSync(join(out,'gesture-native.png'),png(board))
 writeFileSync(join(out,'gesture-5x.png'),png(resize(board,board.w*5,board.h*5)))
 assert.deepEqual(e.store.load(projectId).p.assets[source.id],sourceState)
 const portable=call('project.export_file',{projectId,assetIds:[assetId]}).data
 writeFileSync(join(out,'visible-arm-pilot.spriteforge'),Buffer.from(portable,'base64'))
 const reopened=call('project.import_file',{data:portable}).id
 for(let i=0;i<angles.length;i++)assert.equal(sha(e.store.render(e.store.load(reopened).p.assets[assetId],i).data),records[i].sha256)
 const engineProof=[]
 for(const target of ['godot','phaser']){
  const r=call('export.engine',{projectId,ids:[assetId],engine:target}),zip=unzipSync(Buffer.from(r.data,'base64')),atlas=decode(Buffer.from(zip['atlas.png']))
  const clip=JSON.parse(Buffer.from(zip['animations.json'])).find(v=>v.assetId===assetId&&v.tag==='Visible arm gesture')
  assert.equal(clip.frames.length,angles.length)
  for(const f of clip.frames){
   const [x,y,w,h]=f.rect,b=region(atlas,x,y,w,h)
   assert.equal(sha(b.data),records[f.index].sha256);assert.equal(f.ms,100)
  }
  engineProof.push({target,exactFrames:clip.frames.length})
 }
 assert.equal(sha(readFileSync(input)),sha(sourceBytes))
 writeFileSync(join(out,'proof.json'),JSON.stringify({scope:'Manual visible arm split and limited front gesture only. Hidden geometry not reconstructed; not full rig, walk cycle or artistic acceptance.',sourceArchiveSha256:sha(sourceBytes),originalNativeSha256:originalHash,sourceAssetId:source.id,pilotAssetId:assetId,sourceUnchanged:true,selection:rect,shoulder:[15,14],root:[12,29],exactNeutralAfterSplit:true,exactNeutralAfterBind:true,records,engineProof,portableReopenExact:angles.length},null,2)+'\n')
 console.log(records)
}finally{e.store.db.close()}
