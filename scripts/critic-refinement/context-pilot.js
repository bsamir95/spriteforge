// Compare the two actual material alternatives at native game scale in a disposable scene copy.
// The expanded hue palette is explicitly a research preview, never applied to the original project.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,png} from '../../core/raster.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=x=>Buffer.from(x,'base64')
const source='sample/scene-editable-closure-pro/evidence/field-selected.spriteforge'
const candidates=[
 {name:'tree',oldId:'73efa1a1-22c',x:46,y:235,width:64,height:80,anchor:[32,70],baseline:'sample/native-quality/tree/old-oak.sfasset.zip',
  project:'sample/critic-refinement/material-hue/tree-preview.spriteforge',candidateName:'Oak · authored hue alternatives',
  candidatePng:'sample/critic-refinement/material-hue/tree-expanded-preview.png'},
 {name:'rock',oldId:'0ea42091-ebe',x:352,y:286,width:40,height:32,anchor:[20,25],baseline:'sample/native-quality/rock/candidate.sfasset.zip',
  project:'sample/critic-refinement/height-normal/height-study.spriteforge',candidateName:'Optional authored height relief',
  candidatePng:'sample/critic-refinement/height-normal/rock-relief.png'}
]
const newSwatches=['#4e8159','#8a9e57']
export async function contextPilot(out){
 mkdirSync(out,{recursive:true})
 const sourceBytes=readFileSync(source);assert.equal(sha(sourceBytes),'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7')
 const app=studio({database:':memory:'})
 try{
  const importProject=async b=>(await app.call('project.import_file',{data:b.toString('base64')})).result.id
  const original=await importProject(sourceBytes),draft=await importProject(sourceBytes)
  const run=(tool,args={})=>app.call(tool,{projectId:draft,...args}),go=async(t,args={})=>(await run(t,args)).result
  const originalRun=(tool,args={})=>app.call(tool,{projectId:original,...args}).then(r=>r.result)
  const originalScene=await originalRun('scene.stage.preview',{assetId:'846cd26d-038'})
  assert.equal(sha(bytes(originalScene.data)),'aec6d733c3a0b39a4e3e17e173ef44d49f572d84e8654b95f4df0289cc022e60')
  const originalStyle=(await originalRun('style.get')).style
  const draftStyle=(await go('style.get')).style
  assert.deepEqual(draftStyle,originalStyle)
  const expanded=[...draftStyle.palette];for(const swatch of newSwatches)if(!expanded.map(x=>x.toLowerCase()).includes(swatch))expanded.push(swatch)
  await go('style.update',{patch:{palette:expanded}})
  assert.equal((await go('scene.stage.preview',{assetId:'846cd26d-038'})).data,originalScene.data)
  const scene=structuredClone(originalScene.scene),placements=[]
  async function restore(data){
    const pre=await run('editable_asset.preview',{data}),r=await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
    return {id:r.assetId,png:bytes(pre.result.data),asset:(await go('asset.inspect',{assetId:r.assetId})).asset}
  }
  for(const c of candidates){
   const current=await restore(readFileSync(c.baseline).toString('base64'))
   const cp=await importProject(readFileSync(c.project))
   const asset=(await app.call('workspace.inspect',{projectId:cp})).result.assets.find(a=>a.name===c.candidateName)
   assert.ok(asset)
   const exportData=(await app.call('editable_asset.export',{projectId:cp,assetId:asset.id})).result.data
   const next=await restore(exportData)
   assert.deepEqual(decode(next.png).data,decode(readFileSync(c.candidatePng)).data)
   for(const a of [current.asset,next.asset]){
    assert.deepEqual([a.width,a.height],[c.width,c.height]);assert.deepEqual(a.pivot.map((v,i)=>Math.round(v*(i?a.height:a.width))),c.anchor);assert.equal(a.pixelScale,1)
   }
   assert.deepEqual(current.asset.collision,next.asset.collision)
   const prop=scene.props.find(p=>p.assetId===c.oldId&&p.x===c.x&&p.y===c.y);assert.ok(prop);prop.assetId=current.id
   placements.push({...c,beforeId:current.id,afterId:next.id,basePng:sha(current.png),candidatePngSha256:sha(next.png)})
  }
  const before=await go('scene.stage.preview',{scene})
  assert.equal(sha(bytes(before.data)),'8d4ca4e79f2a09bcfb8936f978a1b7efac647be1a989bb8bcb6801a3cc48045a','must isolate from the previous native two-placement baseline')
  const revised=structuredClone(scene)
  for(const p of placements)revised.props.find(v=>v.assetId===p.beforeId).assetId=p.afterId
  const after=await run('scene.stage.preview',{scene:revised})
  const a=decode(bytes(before.data)),b=decode(bytes(after.result.data)),counts=[0,0]
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
   const i=(y*a.w+x)*4;if(a.data.readUInt32BE(i)===b.data.readUInt32BE(i))continue
   const p=placements.findIndex(p=>x>=p.x-p.anchor[0]&&x<p.x-p.anchor[0]+p.width&&y>=p.y-p.anchor[1]&&y<p.y-p.anchor[1]+p.height)
   assert.ok(p>=0,'unexpected scene change outside candidate bounds');counts[p]++
  }
  assert.deepEqual(counts,[700,63])
  const saved=await go('scene.stage.save',{scene:revised,name:'Optional critic material alternatives · expanded palette preview',expectedVersion:after.version})
  assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after.result.data)
  const re=await importProject(bytes((await go('project.export_file')).data))
  assert.equal((await app.call('scene.stage.preview',{projectId:re,assetId:saved.assetId})).result.data,after.result.data)
  assert.deepEqual((await originalRun('style.get')).style,originalStyle)
  assert.equal((await originalRun('scene.stage.preview',{assetId:'846cd26d-038'})).data,originalScene.data)
  const board=bitmap(a.w*2+8,a.h);blit(board,a,0,0);blit(board,b,a.w+8,0)
  for(const [n,v] of [['before.png',bytes(before.data)],['after.png',bytes(after.result.data)],['comparison.png',png(board)]])writeFileSync(join(out,n),v)
  const report={scope:'Actual game-size optional material alternatives in cloned scene; explicitly expanded two palette swatches, original style unchanged; no production apply or automatic quality score.',
   beforeHash:sha(bytes(before.data)),afterHash:sha(bytes(after.result.data)),changedPixels:counts.reduce((a,b)=>a+b,0),placements:placements.map(({beforeId,afterId,...p},i)=>({...p,changedPixels:counts[i]})),newSwatches,originalUnchanged:true,collisionAndTerrainUnchanged:true,portableExact:true}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await contextPilot(resolve(process.argv[2]??'sample/critic-refinement/context'))
