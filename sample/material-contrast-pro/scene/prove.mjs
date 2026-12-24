import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const [repoArg,manifestArg,outArg]=process.argv.slice(2),repo=resolve(repoArg),cfg=JSON.parse(readFileSync(manifestArg)),root=resolve(outArg)
mkdirSync(root,{recursive:true})
const put=(n,b)=>writeFileSync(join(root,n),b),bytes=x=>Buffer.from(x.data,'base64')
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {bitmap,decode,png,blit,resize,bounds}=await import(pathToFileURL(join(repo,'core/raster.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const app=studio({database:':memory:'})
try{
 const basePath=join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge'),base=readFileSync(basePath)
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const go=async(t,o={})=>{const r=await app.call(t,{...o,projectId});assert.ok(r.ok,r.error?.message);return r.result}
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const beforeGround=(await go('render.preview',{assetId:scene.mapId})).data
 const style=(await go('style_profile.export')).profile
 const allProps=await Promise.all(scene.props.map(async p=>[p.assetId,(await go('render.preview',{assetId:p.assetId})).data]))
 const originals=cfg.map(c=>({old:readFileSync(resolve(dirname(manifestArg),c.before)),next:readFileSync(resolve(dirname(manifestArg),c.after))}))
 const originalPlayer=scene.player,player=originalPlayer??{assetId:(await go('generator.create_character',{name:'Native QA scale actor (same as prior Willow scene proof)',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})).assetId}
 const actorBefore=(await go('render.preview',{assetId:player.assetId})).data
 const pairs=[],records=[]
 for(let i=0;i<cfg.length;i++){
  const c=cfg[i],both=[]
  for(const [tag,src] of [['before',originals[i].old],['after',originals[i].next]]){
   const native=decode(src),{assetId}=await go('image.import',{name:c.name+' · '+tag+' QA only',png:src.toString('base64')})
   await go('asset.update',{assetId,patch:{pivot:c.anchor.map((x,k)=>x/[native.w,native.h][k]),pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
   assert.deepEqual(decode(bytes(await go('render.preview',{assetId}))),native)
   both.push({assetId,x:c.position[0],y:c.position[1],anchor:c.anchor,collisionFootprints:[c.footprint]})
  }
  const a=decode(originals[i].old),b=decode(originals[i].next);assert.equal(a.w,b.w);assert.equal(a.h,b.h)
  const record={name:c.name,size:[b.w,b.h],bounds:bounds(b),position:c.position,anchor:c.anchor,footprint:c.footprint,changed:0,alphaChanged:0}
  for(let k=0;k<a.data.length;k+=4){if(!a.data.subarray(k,k+4).equals(b.data.subarray(k,k+4)))record.changed++;if(a.data[k+3]!==b.data[k+3])record.alphaChanged++}
  assert.ok(record.changed)
  records.push(record);pairs.push(both)
 }
 // Preserve original prop order and original terrain. Both comparison scenes contain the
 // exact same library actor and metadata; only the imported QA candidate images differ.
 const common={mapId:scene.mapId,spawn:scene.spawn,blocked:scene.blocked,props:scene.props,player}
 const make=side=>({...common,props:[...scene.props,...pairs.map(b=>b[side])]})
 const prev=await go('scene.stage.preview',{scene:make(0)}),next=await go('scene.stage.preview',{scene:make(1)})
 const a=decode(bytes(prev)),b=decode(bytes(next))
 put('before-native.png',bytes(prev));put('after-native.png',bytes(next));const board=bitmap(a.w*2+8,a.h);blit(board,a,0,0);blit(board,b,a.w+8,0);put('ab-native.png',png(board));put('ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 const saved=await go('scene.stage.save',{scene:make(1),name:'Willow Market · material QA candidates (not production)'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,next.data)
 for(const target of ['godot','phaser'])put(target+'.zip',bytes(await go('scene.stage.export',{target,assetId:saved.assetId})))
 const g=unzipSync(readFileSync(join(root,'godot.zip'))),p=unzipSync(readFileSync(join(root,'phaser.zip'))),m=JSON.parse(Buffer.from(g['scene.json']))
 for(let i=0;i<cfg.length;i++){
  const index=scene.props.length+i,entry=m.props[index]
  assert.deepEqual(entry.anchor,cfg[i].anchor);assert.deepEqual(entry.collisionFootprints,[cfg[i].footprint])
  assert.deepEqual(decode(Buffer.from(g[entry.image])),decode(originals[i].next))
  assert.deepEqual(Buffer.from(g[entry.image]),Buffer.from(p['assets/'+entry.image]))
  records[i].propIndex=index
 }
 const portable=await go('project.export_file')
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,next.data)
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 assert.equal((await go('render.preview',{assetId:player.assetId})).data,actorBefore)
 for(const [id,data] of allProps)assert.equal((await go('render.preview',{assetId:id})).data,data)
 assert.deepEqual(readFileSync(basePath),base)
 put('proof.json',JSON.stringify({records,originalMapStylePropsExact:true,originalActorWasAssigned:!!originalPlayer,actorIdenticalAB:true,originalProjectFileUnchanged:true,manualMetadata:true,enginePNGExact:true,portableReopen:true,sceneSize:[a.w,a.h],tileCount:JSON.parse(Buffer.from(g['map.json'])).cells.length,propCount:m.props.length},null,2))
 console.log('PASS',records)
}finally{app.close()}
