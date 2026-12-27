// Native game-scale placement of reference-derived static assets on existing
// Willow Market terrain. All new placement anchors/collisions are manually
// chosen, not inferred from an image. Original scene & terrain remain intact.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {bounds,decode,png,resize} from '../core/raster.js'
const root='sample/pro-reference-environment-fit',manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'))
const sourceFile='sample/asset-production-pro/pilot2/willow-market.spriteforge'
const bytes=readFileSync(sourceFile),sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const images={}
try{
 const projectId=call('project.import_file',{data:bytes.toString('base64')}).id
 const original=e.store.load(projectId).p,saved=original.assets['c1ae9762-a05'],style=structuredClone(original.style),sceneOriginal=structuredClone(saved)
 const stage=structuredClone(saved.sceneStage)
 const baseline=decode(Buffer.from(call('scene.stage.preview',{projectId,scene:stage}).data,'base64'))
 const originalAssets=structuredClone(original.assets)
 const imported={}
 for(const spec of manifest.assets){
  const source=join(root,spec.key+'-shared-palette.png'),bytes=readFileSync(source),image=decode(bytes),b=bounds(image)
  const {assetId}=call('image.import',{projectId,name:spec.name,png:bytes.toString('base64'),provenance:JSON.stringify({kind:'GPT generated source-derived native static reference; not native vector/component reconstruction',source:spec.source,sourceSha256:sha(readFileSync(join(root,spec.source))),preparedSha256:sha(bytes),method:'Explicit cutout, nearest fit, reviewed separate shared reference palette'})})
  // For buildings, center front ground footprint and not total roof/bounding
  // box. For trees, inspect corresponding trunk alignment at reference scale.
  const offsets={cottage:[-8,-2],barn:[-6,-2],forge:[-8,-2],oak:[-1,0],birch:[-1,0],pine:[-10,0],apple:[-1,0]}[spec.key]
  const anchor=[Math.floor(b.x+b.w/2)+offsets[0],b.y+b.h-1+offsets[1]]
  const collision={cottage:[64,24],barn:[86,24],forge:[80,24],oak:[9,7],birch:[5,6],pine:[7,6],apple:[8,7]}[spec.key]
  call('asset.update',{projectId,assetId,patch:{pixelScale:1,tileSize:32,worldScale:32,perspective:'Reference-derived approximate three-quarter; camera not calibrated',anchor:[anchor[0]/image.w,anchor[1]/image.h]}})
  assert.deepEqual(e.store.render(e.store.load(projectId).p.assets[assetId]).data,image.data)
  imported[spec.key]={assetId,anchor,...(collision[0]>64?{collisionFootprints:[{dx:-Math.ceil(collision[0]/4),dy:0,width:Math.ceil(collision[0]/2),height:collision[1]},{dx:Math.floor(collision[0]/4),dy:0,width:Math.ceil(collision[0]/2),height:collision[1]}]}:{collision:{width:collision[0],height:collision[1]}})}
  images[assetId]={key:spec.key,image,source,sha256:sha(bytes),bounds:b}
 }
 const charPath='sample/pro-reference-character-fit/compact-24x32/down-prepared.png'
 const nativeCharPath='sample/night-character-variations/proof/tall-down-idle.png'
 for(const [key,path,name,anchor] of [['character',charPath,'AI compact reference human',[12,30]],['nativeCharacter',nativeCharPath,'Existing native human',[16,29]]]){
   const b=readFileSync(path),image=decode(b)
   const {assetId}=call('image.import',{projectId,name,png:b.toString('base64'),provenance:JSON.stringify({kind:key,path,sha256:sha(b)})})
   imported[key]={assetId,anchor}
   images[assetId]={key,image,source:path,sha256:sha(b),bounds:bounds(image)}
 }
 const place=(key,x,y)=>({...imported[key],x,y})
 // Scene A tests all seven candidate shapes with existing well, arch and rock,
 // and two human scales. Scene B places original cottage/tree beside candidates.
 const a={...stage,props:[place('cottage',50,111),place('barn',183,122),place('forge',309,127),stage.props[3],stage.props[10],{...stage.props[6],x:27,y:292},place('oak',43,231),place('birch',102,305),place('pine',345,305),place('apple',226,299),place('nativeCharacter',81,164),place('character',208,179)]}
 const b={...stage,props:[stage.props[0],place('cottage',190,123),place('forge',311,132),stage.props[3],stage.props[4],stage.props[10],{...stage.props[6],x:27,y:292},place('pine',345,305),place('birch',93,305),place('apple',225,299),place('nativeCharacter',81,164),place('character',208,179)]}
 const proof={baseFile:sourceFile,baseSha256:sha(bytes),nativeSize:[baseline.w,baseline.h],scale:1,tileSize:32,scenes:[]}
 for(const [key,scene] of [['all-seven',a],['native-comparison',b]]){
  for(const prop of scene.props){
   if(!images[prop.assetId])continue
   const b=images[prop.assetId].bounds, x=prop.x-prop.anchor[0]+b.x,y=prop.y-prop.anchor[1]+b.y
   assert.ok(x>=0&&y>=0&&x+b.w<=baseline.w&&y+b.h<=baseline.h,'Imported visible raster clipped: '+images[prop.assetId].key)
  }
  const preview=call('scene.stage.preview',{projectId,scene}),render=decode(Buffer.from(preview.data,'base64'))
  assert.equal(render.w,baseline.w);assert.equal(render.h,baseline.h)
  const {assetId}=call('scene.stage.save',{projectId,scene,name:'Reference environment · '+key})
  assert.deepEqual(e.store.render(e.store.load(projectId).p.assets[assetId]).data,render.data)
  writeFileSync(join(root,key+'-native.png'),png(render));writeFileSync(join(root,key+'-2x.png'),png(resize(render,render.w*2,render.h*2)))
  const godot=unzipSync(Buffer.from(call('scene.stage.export',{projectId,assetId,target:'godot'}).data,'base64'))
  const phaser=unzipSync(Buffer.from(call('scene.stage.export',{projectId,assetId,target:'phaser'}).data,'base64'))
  const meta=JSON.parse(Buffer.from(godot['scene.json']))
  assert.deepEqual(Buffer.from(godot['scene.json']),Buffer.from(phaser['assets/scene.json']))
  assert.deepEqual(Buffer.from(godot['preview.png']),png(render))
  assert.equal(meta.props.length,scene.props.length)
  let exactProps=0,exactImported=0
  for(const [i,p] of meta.props.entries()){
   const raw=Buffer.from(godot[p.image]);assert.equal(sha(raw),p.sha256)
   assert.deepEqual(raw,Buffer.from(phaser['assets/'+p.image]))
   const actual=decode(raw),expected=e.store.render(e.store.load(projectId).p.assets[scene.props[i].assetId])
   assert.deepEqual(actual.data,expected.data);exactProps++
   if(images[scene.props[i].assetId]){assert.deepEqual(actual.data,images[scene.props[i].assetId].image.data);exactImported++}
  }
  assert.deepEqual(Buffer.from(godot['terrain.png']),png(e.store.render(e.store.load(projectId).p.assets[stage.mapId])))
  proof.scenes.push({key,assetId,exactNativeExportProps:exactProps,exactImportedProps:exactImported,terrainExact:true,previewSha256:sha(png(render)),propPlacements:scene.props})
 }
 const portable=call('project.export_file',{projectId,assetIds:proof.scenes.map(v=>v.assetId)}).data
 writeFileSync(join(root,'environment-context.spriteforge'),Buffer.from(portable,'base64'))
 const reopened=call('project.import_file',{data:portable}).id
 for(const s of proof.scenes)assert.equal(sha(png(e.store.render(e.store.load(reopened).p.assets[s.assetId]))),s.previewSha256)
 const current=e.store.load(projectId).p
 assert.deepEqual(current.style,style);assert.deepEqual(current.assets[saved.id],sceneOriginal)
 for(const [id,source] of Object.entries(originalAssets))assert.deepEqual(current.assets[id],source)
 assert.equal(sha(readFileSync(sourceFile)),sha(bytes))
 proof.originalSceneStyleAndAssetsUnchanged=true;proof.exactReopenedScenes=proof.scenes.length
 writeFileSync(join(root,'scene-proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof,null,2))
}finally{e.store.db.close()}
