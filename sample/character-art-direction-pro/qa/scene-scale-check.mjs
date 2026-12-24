// Actual SpriteForge static scene preview at 1:1 scale. No locomotion claim.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,resize,png} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const sourceDir=resolve(process.argv[2]||'sample/character-art-direction-pro'),out=resolve(process.argv[3]||'/tmp/sf-herbalist-scale')
mkdirSync(out,{recursive:true})
const read=n=>readFileSync(join(sourceDir,n)),proof=JSON.parse(read('proof.json')),src=read('herbalist.spriteforge'),base=readFileSync(new URL('../asset-production-pro/pilot2/willow-market.spriteforge',new URL('../',import.meta.url))),basePath=new URL('../asset-production-pro/pilot2/willow-market.spriteforge',new URL('../',import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex')
const app=studio({database:':memory:'}),call=async(t,args={})=>{const r=await app.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r.result}
try{
 const pid=(await call('project.import_file',{data:src.toString('base64')})).id,id=proof.linked.down
 const a=(await call('asset.inspect',{projectId:pid,assetId:id})).asset
 const exported=await call('character.export_direction_set',{projectId:pid,assetId:id,tags:[a.frames[0].tag||'Idle'],columns:1})
 const world=(await call('project.import_file',{data:base.toString('base64')})).id,go=(t,args={})=>call(t,{projectId:world,...args})
 const stage=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene'),scene=(await go('asset.inspect',{assetId:stage.id})).asset.sceneStage
 const terrain=(await go('render.preview',{assetId:scene.mapId})).data,style=(await go('style_profile.export')).profile
 const props=await Promise.all(scene.props.map(async p=>[p.assetId,(await go('render.preview',{assetId:p.assetId})).data]))
 const player=await go('character.import_direction_set',{data:exported.data,name:'Herbalist native neutral preview'})
 const stageNew=await go('scene.stage.save',{scene:{...scene,props:[...scene.props,{assetId:player.directionSet.members.down,x:244,y:170,anchor:[16,29]}]},name:'Willow Market · Herbalist neutral static prop scale only'})
 const preview=await go('scene.stage.preview',{assetId:stageNew.assetId}),buf=Buffer.from(preview.data,'base64'),im=decode(buf)
 writeFileSync(join(out,'scene-native.png'),buf)
 writeFileSync(join(out,'scene-2x.png'),png(resize(im,im.w*2,im.h*2)))
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,terrain)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 for(const [assetId,data] of props)assert.equal((await go('render.preview',{assetId})).data,data)
 assert.deepEqual(read('herbalist.spriteforge'),src);assert.deepEqual(readFileSync(basePath),base)
 const result={staticSceneOnly:true,placedAsStaticPropNotPlayer:true,sceneCanvas:[im.w,im.h],characterCanvas:[32,32],mapAndPropsUnchanged:true,sourceUnchanged:true,previewSHA:sha(buf)}
 writeFileSync(join(out,'proof.json'),JSON.stringify(result,null,2)+'\n')
 console.log(result)
}finally{app.close()}
