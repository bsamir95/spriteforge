import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const [repoArg,zipArg,outArg]=process.argv.slice(2),repo=resolve(repoArg),sourcePath=resolve(zipArg),out=resolve(outArg)
mkdirSync(out,{recursive:true})
const put=(n,b)=>writeFileSync(join(out,n),b),bytes=x=>Buffer.from(x.data,'base64')
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {decode,region,bounds}=await import(pathToFileURL(join(repo,'core/raster.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const app=studio({database:':memory:'})
const source=readFileSync(sourcePath),packageFiles=unzipSync(source),sheet=decode(Buffer.from(packageFiles['sheet.png'])),meta=JSON.parse(Buffer.from(packageFiles['animations.json']))
const tags=[...new Set(meta.clips.map(c=>c.tag))]
try{
 const basePath=join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge'),base=readFileSync(basePath)
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const go=async(t,o={})=>{const r=await app.call(t,{...o,projectId});assert.ok(r.ok,r.error?.message);return r.result}
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const beforeGround=(await go('render.preview',{assetId:scene.mapId})).data
 const style=(await go('style_profile.export')).profile
 const props=await Promise.all(scene.props.map(async p=>[p.assetId,(await go('render.preview',{assetId:p.assetId})).data]))
 const character=await go('character.import_direction_set',{data:source.toString('base64'),name:'Original custom character · flattened QA playback'})
 const player={assetId:character.directionSet.members.down,...(process.env.SF_PLAYER_WALK_SPEED?{walkSpeed:Number(process.env.SF_PLAYER_WALK_SPEED)}:{}),...(process.env.SF_PLAYER_RUN_SPEED?{runSpeed:Number(process.env.SF_PLAYER_RUN_SPEED)}:{}),...(process.env.SF_PLAYER_WALK_PROJECTION_Y?{walkProjectionY:Number(process.env.SF_PLAYER_WALK_PROJECTION_Y)}:{}),...(process.env.SF_PLAYER_DIRECTION_MODE?{directionMode:process.env.SF_PLAYER_DIRECTION_MODE}:{}),...(process.env.SF_PLAYER_AUTHORED_ANCHOR?{anchorMode:'authored'}:{})}
 assert.ok([4,8].includes(Object.keys(character.directionSet.members).length))
 const reexport=await go('character.export_direction_set',{assetId:player.assetId,tags,columns:meta.columns})
 const reopened=unzipSync(bytes(reexport)),newMeta=JSON.parse(Buffer.from(reopened['animations.json']))
 assert.deepEqual(decode(Buffer.from(reopened['sheet.png'])),sheet)
 const portableFrames=m=>m.frames.map(({assetId,index,...f})=>f)
 assert.deepEqual(portableFrames(newMeta),portableFrames(meta))
 assert.deepEqual(newMeta.clips,meta.clips)
 const manifestScene={...scene,player}
 const saved=await go('scene.stage.save',{scene:manifestScene,name:'Willow Market · original character native scene'})
 const preview=await go('scene.stage.preview',{assetId:saved.assetId})
 put('scene-native-preview.png',bytes(preview))
 for(const target of ['godot','phaser'])put(target+'.zip',bytes(await go('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(join(out,'godot.zip'))),p=unzipSync(readFileSync(join(out,'phaser.zip'))),m=JSON.parse(Buffer.from(g['scene.json']))
 assert.deepEqual(Buffer.from(g['scene.json']),Buffer.from(p['assets/scene.json']))
 const pl=m.player,frameRecords=[]
 assert.ok(pl.views);assert.deepEqual(Object.keys(pl.views).sort(),(process.env.SF_PLAYER_DIRECTION_MODE==='eight'?['down','down-left','down-right','left','right','up','up-left','up-right']:['down','left','right','up']).sort())
 assert.deepEqual([pl.width,pl.height],meta.cell)
 for(const [direction,view] of Object.entries(pl.views)){
  for(const [tag,list] of Object.entries(view)){
   const sourceClip=meta.clips.find(c=>c.direction===direction&&c.tag.toLowerCase()===tag)
   assert.ok(sourceClip);assert.equal(sourceClip.frames.length,list.length)
   for(let i=0;i<list.length;i++){
    const f=meta.frames[sourceClip.frames[i]],entry=list[i]
    assert.equal(f.duration,entry.duration);assert.equal(f.event||null,entry.event||null);assert.equal(entry.sound,undefined)
    const original=region(sheet,...f.rect)
    assert.deepEqual(decode(Buffer.from(g[entry.image])),original)
    assert.deepEqual(Buffer.from(g[entry.image]),Buffer.from(p['assets/'+entry.image]))
    frameRecords.push({direction,tag,position:i,image:entry.image,originalIndex:f.index,duration:entry.duration,event:entry.event||null})
   }
  }
 }
 for(const name of ['map.json','tileset.json','atlas.png',...m.props.map(p=>p.image)])assert.deepEqual(Buffer.from(g[name]),Buffer.from(p['assets/'+name]))
 const first=meta.frames[meta.clips.find(c=>c.direction==='down'&&c.tag.toLowerCase()==='idle').frames[0]]
 const ground=bounds(region(sheet,...first.rect)),expectedAnchor=[Math.floor(pl.width/2),ground.y+ground.h]
 assert.deepEqual(pl.anchor,process.env.SF_PLAYER_AUTHORED_ANCHOR?first.anchor.map((n,i)=>Math.round(n*meta.cell[i])):expectedAnchor)
 const authoredAnchors=Object.fromEntries(meta.directions.map(d=>[d,meta.frames.find(f=>f.direction===d).anchor]))
 const authoredPivots=Object.fromEntries(meta.directions.map(d=>[d,meta.frames.find(f=>f.direction===d).pivot]))
 const portable=await go('project.export_file'),opened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:opened,assetId:saved.assetId})).result.data,preview.data)
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround);assert.deepEqual((await go('style_profile.export')).profile,style)
 for(const [assetId,data] of props)assert.equal((await go('render.preview',{assetId})).data,data)
 assert.deepEqual(readFileSync(basePath),base);assert.deepEqual(readFileSync(sourcePath),source)
 const generic={}
 for(const target of ['godot','phaser']){
  const pack=await go('export.engine',{engine:target,ids:Object.values(character.directionSet.members)})
  put('animation-'+target+'.zip',bytes(pack))
  generic[target]=unzipSync(bytes(pack))
 }
 const animationMeta=JSON.parse(Buffer.from(generic.godot['animations.json'])),atlas=decode(Buffer.from(generic.godot['atlas.png']))
 assert.deepEqual(Buffer.from(generic.godot['animations.json']),Buffer.from(generic.phaser['animations.json']))
 assert.deepEqual(Buffer.from(generic.godot['atlas.png']),Buffer.from(generic.phaser['atlas.png']))
 const genericProof=[]
 for(const originalClip of meta.clips){
  const c=animationMeta.find(c=>c.assetId===character.directionSet.members[originalClip.direction]&&c.tag===originalClip.tag)
  assert.ok(c);assert.equal(c.loop,originalClip.loop);assert.equal(c.frames.length,originalClip.frames.length)
  const frames=[]
  for(let i=0;i<c.frames.length;i++){
   const actual=c.frames[i],f=meta.frames[originalClip.frames[i]],original=region(sheet,...f.rect)
   assert.equal(actual.ms,f.duration);assert.equal(actual.event??null,f.event??null)
   assert.deepEqual(actual.anchor,f.anchor);assert.deepEqual(actual.pivot,f.pivot)
   assert.deepEqual(region(atlas,...actual.rect),original)
   frames.push({ms:f.duration,event:f.event??null,rgba:original.data.toString('hex')})
  }
  genericProof.push({name:c.name,direction:originalClip.direction,tag:c.tag,loop:c.loop,frames})
 }
 put('generic-proof.json',JSON.stringify(genericProof))
 const unsupported=meta.clips.filter(c=>!Object.hasOwn(pl.views[c.direction]??{},c.tag.toLowerCase())).map(({direction,tag,frames,loop})=>({direction,tag,frames:frames.length,loop}))
 const proof={sourceZIPUnchanged:true,originalWillowUnchanged:true,originalPropsAndStyleExact:true,portableReopen:true,flattenedImportedPlaybackOnly:true,tags,frameRecords,frameCount:frameRecords.length,genericAnimationClips:genericProof.length,genericAnimationFrames:genericProof.reduce((a,c)=>a+c.frames.length,0),unsupportedSceneClips:unsupported,sourceAnchor:authoredAnchors,sourcePivot:authoredPivots,sceneAnchor:pl.anchor,sourceAnchorRestoredExact:true,sourcePivotRestoredExact:true,sceneAnchorPolicy:process.env.SF_PLAYER_AUTHORED_ANCHOR?'explicit authored anchor opt-in':'first down idle visible bottom and horizontal canvas midpoint',legacyVisibleAnchor:expectedAnchor,world:[m.width,m.height],tiles:JSON.parse(Buffer.from(g['map.json'])).cells.length,props:m.props.length}
 put('proof.json',JSON.stringify(proof,null,2));console.log('PASS',JSON.stringify({...proof,frameRecords:undefined}))
}finally{app.close()}
