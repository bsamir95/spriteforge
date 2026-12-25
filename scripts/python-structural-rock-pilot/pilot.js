// Original authored native rock structure study, not a procedural generator.
// Every art pixel is drawn by existing SpriteForge tools, no raw raster writes.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const repo=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const dir=join(repo,'sample/native-quality/rock')
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=s=>Buffer.from(s,'base64')
const raster=s=>decode(bytes(s))
const palette=JSON.parse(readFileSync(join(dir,'recipe.json'))).palette.map(c=>c.toLowerCase())
const ink={outline:'#342a32',dark:'#51505b',front:'#6b6870',middle:'#8a8580',cap:'#ada49a',light:'#d1c5b0',moss:'#28483d',mosslight:'#3e6548'}
const P=(c,points)=>({kind:'polygon',filled:true,color:ink[c],points})
const R=(c,points)=>points.map(([x,y,length])=>({x,y,length,color:ink[c]}))
// Measured footprint. Long oblique crown and a 3px cut-out shoulder;
// wide, joined upper, front and darker right surfaces. Original contact shadow stays.
export const recipe=[
 {name:'Fracture · long low granite silhouette',strokes:[
  P('outline',[[3,17],[5,12],[9,10],[10,7],[22,5],[26,6],[28,8],[25,10],[29,11],[31,14],[30,20],[27,24],[21,26],[13,26],[8,25],[4,25],[3,22]]),
  P('dark',[[4,17],[6,13],[10,11],[11,8],[22,6],[26,7],[27,8],[24,11],[28,12],[30,14],[29,20],[26,23],[21,25],[13,25],[8,24],[5,24],[4,22]])
 ]},
 {name:'Fracture · broad top plane',strokes:[
  P('cap',[[6,13],[10,11],[11,8],[22,6],[26,7],[27,8],[24,10],[22,12],[15,14],[11,16],[6,16],[5,15]]),
  P('middle',[[6,13],[10,12],[13,10],[17,8],[22,7],[25,8],[22,10],[18,12],[14,13],[10,15],[6,15]]),
  P('cap',[[8,13],[13,10],[17,9],[20,9],[17,11],[14,13],[10,14]])
 ],runs:[...R('light',[[21,6,3],[17,7,4],[13,8,3],[11,9,2]]),...R('light',[[6,15,3],[9,16,3],[12,15,3],[15,14,3],[18,13,3]])]},
 {name:'Fracture · broad forward face and recessed side',strokes:[
  P('front',[[5,16],[11,17],[15,15],[22,13],[22,17],[20,20],[17,24],[13,25],[8,24],[5,24],[4,21]]),
  P('middle',[[5,16],[11,17],[15,15],[21,13],[21,16],[17,18],[14,20],[8,21],[5,20]]),
  P('dark',[[23,12],[25,11],[29,13],[30,14],[29,20],[26,23],[21,25],[17,24],[20,20],[22,17]]),
  P('front',[[23,12],[25,11],[29,13],[29,14],[26,15],[24,18],[21,21],[20,20],[22,17]]),
  P('middle',[[23,12],[25,11],[27,12],[25,13],[24,15],[22,16]]),
  P('dark',[[5,21],[9,20],[11,21],[10,23],[8,24],[5,24]]),
 ],runs:[...R('cap',[[10,18,3],[13,17,3],[16,16,2],[24,12,2]]),...R('dark',[[15,21,2],[14,22,2],[14,23,1]])]},
 {name:'Fracture · adjoining angular chip',strokes:[
  P('outline',[[26,22],[28,18],[34,18],[36,20],[38,23],[35,27],[30,27],[26,25]]),
  P('dark',[[27,22],[29,19],[34,19],[35,20],[37,23],[34,26],[30,26],[27,24]]),
  P('cap',[[27,22],[29,19],[34,19],[35,20],[33,22],[30,23]]),
  P('front',[[27,23],[30,24],[33,23],[35,21],[36,23],[34,25],[30,26],[27,24]])
 ],runs:[...R('light',[[30,19,3]]),...R('middle',[[31,23,2]])]},
 {name:'Fracture · sparse ground moss',strokes:[
  P('moss',[[4,21],[7,22],[9,22],[9,24],[7,25],[5,23]]),
  P('mosslight',[[5,22],[7,23],[8,23],[7,24],[5,23]])
 ],runs:[...R('moss',[[17,24,1],[19,24,1],[19,25,3]]),...R('mosslight',[[18,24,1]])]}
]
const comparable=(a,b)=>{for(const k of ['width','height','anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'])assert.deepEqual(a[k],b[k])}
const crop=(b,x,y,w,h)=>{const c=bitmap(w,h);for(let j=0;j<h;j++)b.data.copy(c.data,j*w*4,((y+j)*b.w+x)*4,((y+j)*b.w+x+w)*4);return c}
const board=(a,b)=>{const c=bitmap(a.w+b.w+8,Math.max(a.h,b.h));blit(c,a,0,0);blit(c,b,a.w+8,0);return c}
export async function runPilot(out){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const sourceFile=join(repo,'sample/scene-editable-closure-pro/evidence/field-selected.spriteforge')
  const sourceBytes=readFileSync(sourceFile)
  assert.equal(sha(sourceBytes),'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7')
  const importProject=async file=>(await app.call('project.import_file',{data:readFileSync(file).toString('base64')})).result.id
  const projectId=await importProject(sourceFile)
  const full=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await full(tool,args)).result
  const render=(assetId,layerId)=>go('render.preview',{assetId,...(layerId?{layerId}:{})}).then(r=>bytes(r.data))
  const restore=async(data)=>{
   const p=await full('editable_asset.preview',{data})
   const r=await go('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
   return r.assetId
  }
  const sceneBeforeOriginal=await go('scene.stage.preview',{assetId:'846cd26d-038'})
  assert.equal(sha(bytes(sceneBeforeOriginal.data)),'aec6d733c3a0b39a4e3e17e173ef44d49f572d84e8654b95f4df0289cc022e60')
  const oldStyle=(await go('style.get')).style
  const contextualPalette=[...oldStyle.palette];for(const c of ['#4e8159','#8a9e57',...palette])if(!contextualPalette.map(x=>x.toLowerCase()).includes(c))contextualPalette.push(c)
  await go('style.update',{patch:{palette:contextualPalette,locked:true}})
  const context=JSON.parse(readFileSync(join(repo,'sample/critic-refinement/context/report.json')))
  const scene=structuredClone(sceneBeforeOriginal.scene)
  const contextIds={}
  for(const c of context.placements){
   const cp=await importProject(join(repo,c.project))
   const asset=(await app.call('workspace.inspect',{projectId:cp})).result.assets.find(a=>a.name===c.candidateName)
   assert.ok(asset)
   const id=await restore((await app.call('editable_asset.export',{projectId:cp,assetId:asset.id})).result.data)
   assert.deepEqual(decode(await render(id)).data,decode(readFileSync(join(repo,c.candidatePng))).data)
   const prop=scene.props.find(p=>p.assetId===c.oldId&&p.x===c.x&&p.y===c.y);assert.ok(prop);prop.assetId=id
   contextIds[c.name]=id
  }
  const prior=await go('scene.stage.preview',{scene})
  assert.equal(sha(bytes(prior.data)),context.afterHash)
  const baseId=await restore(readFileSync(join(dir,'candidate.sfasset.zip')).toString('base64'))
  const original=await render(baseId),a=(await go('asset.inspect',{assetId:baseId})).asset
  assert.deepEqual(original,readFileSync(join(dir,'rock.png')))
  const baseLayers=[]
  for(const l of a.layers)baseLayers.push(await render(baseId,l.id))
  const version=(await full('workspace.inspect')).version
  const steps=[{tool:'asset.duplicate',as:'draft',args:{assetId:baseId,name:'Low fractured granite · structural study'}}]
  for(const l of a.layers.slice(1))steps.push({tool:'layer.update',args:{assetId:'$draft.assetId',layerId:l.id,patch:{visible:false}}})
  for(const [i,l] of recipe.entries()){
    steps.push({tool:'layer.create',as:'plane'+i,args:{assetId:'$draft.assetId',name:l.name}})
    for(const s of l.strokes)steps.push({tool:'draw.stroke',args:{assetId:'$draft.assetId',layerId:'$plane'+i+'.layerId',...s}})
    if(l.runs?.length)steps.push({tool:'draw.pixel_runs',args:{assetId:'$draft.assetId',layerId:'$plane'+i+'.layerId',runs:l.runs}})
  }
  const review=await full('workflow.preview',{steps,expectedVersion:version,importantAliases:['draft']})
  assert.equal(review.version,version);assert.ok(review.result.reviewToken)
  const saved=await go('workflow.batch',{steps,expectedVersion:version,reviewToken:review.result.reviewToken,importantAliases:['draft']})
  const candidateId=saved.assetId,after=await render(candidateId)
  assert.deepEqual(decode(after).data,raster(review.result.data).data)
  assert.deepEqual(await render(baseId),original)
  const b=(await go('asset.inspect',{assetId:candidateId})).asset
  comparable(a,b)
  assert.equal(b.layers.length,a.layers.length+recipe.length)
  assert.deepEqual(await render(candidateId,b.layers[0].id),baseLayers[0])
  for(let i=1;i<a.layers.length;i++)assert.equal(b.layers[i].visible,false)
  // Hidden source art remains in the duplicate; re-enable old and hide new on another copy to prove exact recovery.
  const proofId=(await go('asset.duplicate',{assetId:candidateId,name:'Preserved original recovery control'})).assetId
  for(let i=1;i<a.layers.length;i++)await go('layer.update',{assetId:proofId,layerId:b.layers[i].id,patch:{visible:true}})
  for(let i=a.layers.length;i<b.layers.length;i++)await go('layer.update',{assetId:proofId,layerId:b.layers[i].id,patch:{visible:false}})
  assert.deepEqual(await render(proofId),original)
  for(const [i,l] of a.layers.entries())assert.deepEqual(await render(proofId,l.id),baseLayers[i])
  const archive=(await go('editable_asset.export',{assetId:candidateId})).data,reopened=await restore(archive)
  assert.deepEqual(await render(reopened),after)
  comparable(a,(await go('asset.inspect',{assetId:reopened})).asset)
  const revised=structuredClone(scene),rockPlacement=context.placements.find(c=>c.name==='rock')
  revised.props.find(p=>p.assetId===contextIds.rock).assetId=candidateId
  const afterScene=await full('scene.stage.preview',{scene:revised})
  const revert=structuredClone(revised);revert.props.find(p=>p.assetId===candidateId).assetId=contextIds.rock;assert.deepEqual(revert,scene)
  const worldA=raster(prior.data),worldB=raster(afterScene.result.data);let changed=0
  const px=rockPlacement.x-rockPlacement.anchor[0],py=rockPlacement.y-rockPlacement.anchor[1]
  for(let i=0;i<worldA.w*worldA.h;i++)if(worldA.data.readUInt32BE(i*4)!==worldB.data.readUInt32BE(i*4)){
   const x=i%worldA.w,y=Math.floor(i/worldA.w);assert.ok(x>=px&&x<px+a.width&&y>=py&&y<py+a.height);changed++
  }
  assert.ok(changed>0)
  const sceneSaved=await go('scene.stage.save',{scene:revised,name:'Fractured granite · original scene replacement pilot',expectedVersion:afterScene.version})
  assert.equal((await go('scene.stage.preview',{assetId:sceneSaved.assetId})).data,afterScene.result.data)
  const port=(await go('project.export_file')).data
  const projectReopened=(await app.call('project.import_file',{data:port})).result.id
  assert.equal((await app.call('scene.stage.preview',{projectId:projectReopened,assetId:sceneSaved.assetId})).result.data,afterScene.result.data)
  assert.equal((await go('scene.stage.preview',{assetId:'846cd26d-038'})).data,sceneBeforeOriginal.data)
  const native=decode(after),priorAsset=decode(await render(contextIds.rock)),orig=decode(original)
  const cropA=crop(worldA,px-8,py-10,56,50),cropB=crop(worldB,px-8,py-10,56,50),pair=board(cropA,cropB),origPair=board(orig,native)
  for(const [f,d] of Object.entries({'source-rock.png':original,'before-relief-rock.png':await render(contextIds.rock),'after-rock.png':after,'native-before-after-1x.png':png(origPair),'native-before-after-4x.png':png(resize(origPair,origPair.w*4,origPair.h*4)),'context-before.png':bytes(prior.data),'context-after.png':bytes(afterScene.result.data),'context-before-after-1x.png':png(pair),'context-before-after-4x.png':png(resize(pair,pair.w*4,pair.h*4)),'candidate.sfasset.zip':bytes(archive),'recipe.json':JSON.stringify(recipe,null,2)+'\n'}))writeFileSync(join(out,f),d)
  let alphaAdded=0,alphaRemoved=0,silhouetteDifference=0
  const colors=new Set()
  for(let i=0;i<native.data.length;i+=4){
   if(native.data[i+3]&&!orig.data[i+3])alphaAdded++
   if(orig.data[i+3]&&!native.data[i+3])alphaRemoved++
   if(native.data[i+3]!==orig.data[i+3])silhouetteDifference++
   if(native.data[i+3]===255)colors.add('#'+native.data.subarray(i,i+3).toString('hex'))
  }
  assert.ok(silhouetteDifference>0&&[...colors].every(c=>palette.includes(c)))
  const report={scope:'One reviewed native structural recipe, not procedural generator; new geometry changes alpha by design',sourcePngSha256:sha(original),priorReliefPngSha256:sha(await render(contextIds.rock)),candidatePngSha256:sha(after),sceneBeforeSha256:sha(bytes(prior.data)),sceneAfterSha256:sha(bytes(afterScene.result.data)),sceneChangedPixels:changed,alphaAdded,alphaRemoved,silhouetteDifference,sourcePaletteOnly:true,colors:[...colors].sort(),sourceExact:true,hiddenOriginalLayersRecoverExact:true,originalShadowExact:true,metadataExact:true,editableReopenExact:true,sceneReopenExact:true,otherScenePixelsExact:true,scopeNote:'Actual SDK scene preview; no Godot/Phaser runtime rendering claim.',artisticScore:null,reward:null,productionChanged:false}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(await runPilot(resolve(process.argv[2]??'sample/python-structural-rock-pilot')))
