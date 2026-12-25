import assert from 'node:assert/strict'
import {Engine} from '../../core/index.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {png,bitmap,blit,bounds,decode,region} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const e=new Engine(':memory:'),hash=x=>createHash('sha256').update(x).digest('hex')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const input=process.argv[2]??'output/retarget-pro/input/gazelle-right/editable.spriteforge',out=process.argv[3]??'output/retarget-pro/gazelle'
mkdirSync(out,{recursive:true})
try{
 const projectId=call('project.import_file',{data:readFileSync(input).toString('base64')}).id
 const go=(tool,args)=>call(tool,{projectId,...args}),d='53eac938-01d',get=id=>e.store.load(projectId).p.assets[id],donor=structuredClone(get(d))
 const target=go('skeleton.reuse',{assetId:d,templateId:d,name:'Gazelle with revised hindleg',tags:['Neutral']}).assetId
 // Two authored rest-length changes, retaining native artwork and binding.
 go('skeleton.rest_pose',{assetId:target,boneId:'near-hind-hock',offset:[-2,4]})
 go('skeleton.rest_pose',{assetId:target,boneId:'tail-tip',offset:[-3,0]})
 go('skeleton.rename_bone',{assetId:target,boneId:'near-hind-hock',newBoneId:'custom-hock'})
 const before=structuredClone(get(target))
 const args={assetId:target,sourceAssetId:d,tags:['Run'],targetFrame:0,retarget:{boneMap:donor.skeleton.bones.map(b=>({sourceBoneId:b.id,targetBoneId:b.id==='near-hind-hock'?'custom-hock':b.id})),rootScale:1}}
 const p=go('timeline.preview_motion_pack',args)
 assert.deepEqual(get(target),before);assert.deepEqual(get(d),donor)
 const result=go('timeline.apply_motion_pack',{...args,reviewToken:p.reviewToken,expectedVersion:p.reviewedVersion})
 assert.deepEqual(result.rows,p.rows);const a=get(target);assert.deepEqual(a.frames[0],before.frames[0]);assert.deepEqual(a.layers,before.layers);assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(get(d),donor)
 const strip=bitmap(48*9,96);let edges=0
 for(let i=0;i<9;i++){const im=e.store.render(a,i),bb=bounds(im);assert.ok(bb);if(!bb.x||!bb.y||bb.x+bb.w===48||bb.y+bb.h===48)edges++;if(i)assert.equal(hash(im.data),result.rows[0].frames[i-1].rgbaSha256);blit(strip,e.store.render(donor,i),i*48,0);blit(strip,im,i*48,48)}
 const portable=go('project.export_file',{assetIds:[target]});writeFileSync(join(out,'gazelle-editable.spriteforge'),Buffer.from(portable.data,'base64'))
 const reopened=call('project.import_file',{data:portable.data}).id
 const round=e.store.load(reopened).p.assets[target];assert.deepEqual(round.frames,a.frames);assert.deepEqual(round.skeleton,a.skeleton);assert.deepEqual(round.clips,a.clips)
 const engines={}
 for(const engine of ['godot','phaser']){
  const zip=Buffer.from(go('export.engine',{ids:[target],engine}).data,'base64');writeFileSync(join(out,engine+'.zip'),zip)
  const f=unzipSync(zip),atlas=decode(Buffer.from(f['atlas.png'])),clips=JSON.parse(Buffer.from(f['animations.json']))
  for(const c of clips)for(const frame of c.frames)assert.deepEqual(region(atlas,...frame.rect),e.store.render(a,frame.index))
  engines[engine]={clips:clips.length,occurrences:clips.reduce((sum,c)=>sum+c.frames.length,0)}
 }
 writeFileSync(join(out,'donor-target-native.png'),png(strip))
 const proof={scope:'Native gazelle with authored hind-hock and tail-tip rest length changes; no automatic cross-species retarget.',sourceUnchanged:true,baseUnchanged:true,portableExact:true,edges,unique:result.frameCount,distinct:result.rows[0].distinctRenders,engines,retarget:result.retarget}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
}finally{e.store.db.close()}
