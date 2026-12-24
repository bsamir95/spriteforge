import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const [repo,source,out]=process.argv.slice(2).map(v=>resolve(v))
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const bytes=readFileSync(source),app=studio({database:':memory:'})
mkdirSync(out,{recursive:true})
try{
 const base=readFileSync(join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge'))
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const go=async(t,a={})=>(await app.call(t,{...a,projectId})).result
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const group=await go('character.import_direction_set',{data:bytes.toString('base64'),name:'Temporary hold QA only'})
 const records=[]
 // Alter only a temporary flattened import's right-facing walk. First/third
 // playback entries repeat one existing drawing; every original drawing remains.
 const assetId=group.directionSet.members.right,asset=(await go('asset.inspect',{assetId})).asset
 const clip=asset.clips.find(c=>c.tag==='walk'),order=clip.order??asset.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[])
 const held=[order[0],order[1],order[0],...order.slice(2)]
 await go('timeline.clip',{assetId,tag:'walk',direction:'right',loop:true,order:held})
 const stage={...scene,player:{assetId:group.directionSet.members.down,walkSpeed:24,anchorMode:'authored'}}
 for(const target of ['godot','phaser']){
  const zip=Buffer.from((await go('scene.stage.export',{scene:stage,target})).data,'base64')
  writeFileSync(join(out,target+'.zip'),zip)
  const files=unzipSync(zip),meta=JSON.parse(Buffer.from(files[target==='phaser'?'assets/scene.json':'scene.json']))
  const list=meta.player.views.right.walk
  assert.equal(list.length,9);assert.equal(list[0].image,list[2].image);assert.notEqual(list[0].image,list[1].image)
  assert.deepEqual(list.map(f=>f.duration),held.map(i=>asset.frames[i].duration))
  records.push({target,frames:list,anchor:meta.player.anchor,speed:meta.player.walkSpeed})
 }
 assert.deepEqual(readFileSync(source),bytes)
 writeFileSync(join(out,'held-order-proof.json'),JSON.stringify({sourceZIPUnchanged:true,temporaryOnly:true,originalOrder:order,heldOrder:held,records},null,2))
 console.log('PASS temporary held order',held)
}finally{app.close()}
