import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {createHash} from 'node:crypto'
import {bitmap,blit,decode,png} from '../../../core/raster.js'
const baseline=resolve(process.argv[2]??'output/pilot11-scene'),out=resolve(process.argv[3]??'output/pilot12-woodland')
const art=resolve(process.argv[4]??'sample/asset-production-pro/pilot12-undergrowth')
await mkdir(out,{recursive:true});const app=studio({database:':memory:'})
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
try{
 const proof=JSON.parse(await readFile(join(baseline,'scene-proof.json'),'utf8'))
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(baseline,'alder-glade.spriteforge'))).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const original=await go('scene.stage.preview',{assetId:proof.sceneId});assert.equal(sha(bytes(original.data)),proof.renderHash)
 const members={}
 for(const [name,anchor] of [['woodland-fern',[12,18]],['meadow-tuft',[10,14]],['woodland-wildflower',[10,18]],['woodland-bush',[15,20]]]){
  const data=(await readFile(join(art,name+'.sfasset.zip'))).toString('base64'),pre=await run('editable_asset.preview',{data})
  assert.deepEqual(bytes(pre.result.data),await readFile(join(art,name+'.png')))
  const a=await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
  members[name]={assetId:a.assetId,anchor,...(name==='woodland-bush'?{collisionFootprints:[{dx:0,dy:0,width:12,height:6}]}:{})}
 }
 const prep=await go('scene.stage.preview',{assetId:proof.sceneId});assert.equal(prep.data,original.data)
 const strokes=[
  {family:['woodland-fern','meadow-tuft'],points:[[78,142],[122,120]],radius:18,count:3,seed:31},
  {family:['woodland-wildflower','meadow-tuft'],points:[[275,143],[289,132]],radius:11,count:2,seed:73},
  {family:['woodland-bush'],points:[[401,240]],radius:13,count:1,seed:28},
  {family:['woodland-fern','meadow-tuft'],points:[[156,397],[177,385]],radius:16,count:2,seed:44},
  {family:['woodland-wildflower'],points:[[426,388]],radius:18,count:1,seed:91},
 ]
 let draft=original.scene;const records=[];const version=(await run('workspace.inspect')).version
 for(const st of strokes){
  const args={scene:draft,members:st.family.map(n=>members[n]),points:st.points,radius:st.radius,requestedCount:st.count,minSpacing:16,seed:st.seed,maxNeighborDistance:90,allowedTerrain:['0'],avoidPathOverlay:true}
  const res=await run('scene.prop_brush.preview',args);assert.equal(res.version,version);assert.ok(res.result.placed>0)
  assert.deepEqual(res.result.scene.props.slice(0,draft.props.length),draft.props)
  records.push({requested:st.count,placed:res.result.placed,attempts:res.result.attempts,rejected:res.result.rejected,memberRejected:res.result.memberRejected,added:res.result.added})
  draft=res.result.scene
 }
 assert.deepEqual(draft.pathOverlay,original.scene.pathOverlay);assert.deepEqual(draft.blocked,original.scene.blocked);assert.deepEqual(draft.spawn,original.scene.spawn)
 const rendered=await run('scene.stage.preview',{scene:draft});assert.equal(rendered.version,version)
 const {assetId}=await go('scene.stage.save',{scene:draft,name:'Alder Glade · understory details',expectedVersion:version})
 const now=await go('scene.stage.preview',{assetId});assert.equal(now.data,rendered.result.data)
 const sourceAgain=await go('scene.stage.preview',{assetId:proof.sceneId});assert.equal(sourceAgain.data,original.data)
 const old=decode(bytes(original.data)),fresh=decode(bytes(now.data)),board=bitmap(old.w*2+8,old.h)
 blit(board,old,0,0);blit(board,fresh,old.w+8,0)
 await writeFile(join(out,'original.png'),bytes(original.data));await writeFile(join(out,'undergrowth-scene.png'),bytes(now.data));await writeFile(join(out,'before-after.png'),png(board))
 const portable=await go('project.export_file');await writeFile(join(out,'woodland-undergrowth-scene.spriteforge'),bytes(portable.data))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId})).result.data,now.data)
 for(const target of ['godot','phaser'])await writeFile(join(out,target+'.zip'),bytes((await go('scene.stage.export',{assetId,target})).data))
 const report={assetId,baselineId:proof.sceneId,propCount:draft.props.length,added:draft.props.length-original.scene.props.length,records,sourceUnchanged:true,portableExact:true,renderHash:sha(bytes(now.data))}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({propCount:report.propCount,added:report.added,placed:records.map(v=>v.placed),renderHash:report.renderHash}))
}finally{app.close()}
