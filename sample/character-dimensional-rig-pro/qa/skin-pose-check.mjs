// Independent direct Engine check: projected elbow cel did not redraw the head.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
const read=n=>fs.readFileSync(new URL('../native-skin/'+n,import.meta.url)),p=JSON.parse(read('elbow-proof.json')),src=read('elbow-skin-demo.spriteforge'),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,r.error?.message);return r.result}
try{
 assert.equal(sha(src),p.projectHash);assert.equal(sha(read('canonical-skin.spriteforge')),p.sourceHash)
 const projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args={})=>call(t,{projectId,assetId:p.assetId,...args}),a=go('asset.inspect').asset;
 const render=(frame,layerId)=>Buffer.from(go('render.preview',{frame,...(layerId?{layerId}:{})}).data,'base64')
 assert.equal(sha(render(0)),p.neutralHash);assert.equal(sha(render(1)),p.posedHash)
 const before=go('skeleton.inspect_pose',{index:0}).joints,after=go('skeleton.inspect_pose',{index:1}).joints,coords=j=>[j.x,j.y]
 for(const b of before){const j=after.find(x=>x.boneId===b.boneId);if(b.boneId===p.nativeAlias){assert.deepEqual(coords(b),p.handBefore);assert.deepEqual(coords(j),p.actualHand)}else assert.deepEqual(coords(b),coords(j))}
 const layers=['Head','Hair','Neck'];for(const name of layers){const l=a.layers.find(l=>l.name===name);assert.deepEqual(render(0,l.id),render(1,l.id),name+' changed')}
 const changed=a.layers.filter(l=>sha(render(0,l.id))!==sha(render(1,l.id))).map(l=>l.name)
 assert.ok(changed.includes('Near hand')&&changed.includes('Near forearm'))
 assert.deepEqual(read('elbow-skin-demo.spriteforge'),src)
 const report={direction:p.direction,pose:p.physicalPose,headHairNeckUnchanged:true,allOtherJointsExact:true,handBefore:p.handBefore,handAfter:p.actualHand,frame0PNGExact:true,frame1PNGExact:true,actualChangedRenderedLayers:changed,sourceUnchanged:true}
 fs.writeFileSync(new URL('skin-pose-independent-proof.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{e.store.db.close()}
