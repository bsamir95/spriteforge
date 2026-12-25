// Native scene comparison: replace one occurrence per candidate, never the original asset or terrain.
// Source scene includes actual authored eight-direction player, field interaction, original props and map.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,png} from '../../core/raster.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=s=>Buffer.from(s,'base64')
const out=resolve(process.argv[2]??'output/native-quality-scene')
const baseDescriptors=[
 {name:'tree',archive:'old-oak.sfasset.zip',oldId:'73efa1a1-22c',x:46,y:235,width:64,height:80,anchor:[32,70]},
 {name:'rock',oldId:'0ea42091-ebe',x:352,y:286,width:40,height:32,anchor:[20,25]}
]
const descriptors=process.argv[3]?JSON.parse(await readFile(resolve(process.argv[3]),'utf8')):baseDescriptors
assert.ok(Array.isArray(descriptors)&&descriptors.length>0&&descriptors.length<=8)
for(const d of descriptors){
 assert.match(d.name,/^[a-z][a-z0-9-]{0,31}$/)
 assert.ok(d.directory===undefined||/^[a-z][a-z0-9-]{0,31}$/.test(d.directory))
 assert.ok(d.archive===undefined||/^[a-zA-Z0-9_.-]+[.]sfasset[.]zip$/.test(d.archive))
 assert.ok(typeof d.oldId==='string'&&d.oldId.length<=40)
 assert.ok([d.x,d.y,d.width,d.height,...d.anchor].every(Number.isInteger))
 assert.ok(d.width>0&&d.height>0&&d.anchor.length===2)
}
const source='sample/scene-editable-closure-pro/evidence/field-selected.spriteforge'
const sourceBytes=await readFile(source)
assert.equal(sha(sourceBytes),'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args})
 const go=async(tool,args={})=>(await run(tool,args)).result
 const sceneId='846cd26d-038'
 const before=await go('scene.stage.preview',{assetId:sceneId})
 assert.equal(sha(bytes(before.data)),'aec6d733c3a0b39a4e3e17e173ef44d49f572d84e8654b95f4df0289cc022e60')
 const draft=structuredClone(before.scene), placements=[],originalData=new Map()
 for(const d of descriptors){
   const pathname='sample/native-quality/'+(d.directory??d.name)+'/'+(d.archive??'candidate.sfasset.zip')
   const candidate=await readFile(pathname), data=candidate.toString('base64')
   const old=(await go('asset.inspect',{assetId:d.oldId})).asset
   assert.equal(old.width,d.width);assert.equal(old.height,d.height)
   const oldData=(await go('render.preview',{assetId:d.oldId})).data
   originalData.set(d.oldId,oldData)
   const preview=await run('editable_asset.preview',{data})
   const restored=await go('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
   const next=(await go('asset.inspect',{assetId:restored.assetId})).asset
   assert.equal(next.width,d.width);assert.equal(next.height,d.height)
   assert.equal(next.pixelScale,1)
   assert.deepEqual(next.pivot.map((n,i)=>Math.round(n*(i?next.height:next.width))),d.anchor)
   assert.ok(next.layers.length>=3,'editable components required')
   const nextData=(await go('render.preview',{assetId:next.id})).data
   assert.notEqual(nextData,oldData);assert.equal(nextData,preview.result.data)
   const prop=draft.props.find(p=>p.assetId===d.oldId&&p.x===d.x&&p.y===d.y)
   assert.ok(prop);assert.deepEqual(prop.anchor,d.anchor);assert.notEqual(next.id,d.oldId)
   prop.assetId=next.id
   placements.push({...d,newId:next.id,candidateSha256:sha(candidate),pngSha256:sha(bytes(nextData)),originalPngSha256:sha(bytes(oldData)),layers:next.layers.length})
 }
 const revert=structuredClone(draft)
 for(const d of placements)revert.props.find(p=>p.assetId===d.newId).assetId=d.oldId
 assert.deepEqual(revert,before.scene,'only placement asset IDs may change')
 const after=await run('scene.stage.preview',{scene:draft})
 const native=decode(bytes(after.result.data)),baseline=decode(bytes(before.data))
 assert.equal(native.w,baseline.w);assert.equal(native.h,baseline.h)
 let changedPixels=0
 const changes=placements.map(()=>0)
 for(let y=0;y<native.h;y++)for(let x=0;x<native.w;x++){
   const pos=(y*native.w+x)*4
   if(native.data.readUInt32BE(pos)===baseline.data.readUInt32BE(pos))continue
   const index=placements.findIndex(d=>x>=d.x-d.anchor[0]&&x<d.x-d.anchor[0]+d.width&&y>=d.y-d.anchor[1]&&y<d.y-d.anchor[1]+d.height)
   assert.ok(index>=0,'unexpected pixel change outside native candidate bounds')
   changes[index]++;changedPixels++
 }
 assert.ok(changes.every(n=>n>0))
 const saved=await go('scene.stage.save',{scene:draft,name:'Native Asset Quality · original placement comparison',expectedVersion:after.version})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after.result.data)
 assert.equal((await go('scene.stage.preview',{assetId:sceneId})).data,before.data)
 for(const [id,image] of originalData)assert.equal((await go('render.preview',{assetId:id})).data,image)
 const portable=await go('project.export_file')
 await writeFile(join(out,'native-comparison.spriteforge'),bytes(portable.data))
 const re=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:re,assetId:saved.assetId})).result.data,after.result.data)
 await writeFile(join(out,'before.png'),bytes(before.data))
 await writeFile(join(out,'after.png'),bytes(after.result.data))
 const board=bitmap(baseline.w*2+8,baseline.h);blit(board,baseline,0,0);blit(board,native,baseline.w+8,0)
 await writeFile(join(out,'comparison.png'),png(board))
 const report={source,sourceSha256:sha(sourceBytes),beforeHash:sha(bytes(before.data)),afterHash:sha(bytes(after.result.data)),placements:placements.map((p,i)=>({...p,changedPixels:changes[i]})),changedPixels,unchangedTerrainPlayerAndCollision:true,sourceUnchanged:true,portableExact:true,engineExport:{}}
 for(const target of ['godot','phaser']){
   const baselinePack=await go('scene.stage.export',{assetId:sceneId,target})
   await writeFile(join(out,'before-'+target+'.zip'),bytes(baselinePack.data))
   const pack=await go('scene.stage.export',{assetId:saved.assetId,target})
   const buf=bytes(pack.data)
   await writeFile(join(out,target+'.zip'),buf)
   report.engineExport[target]={sha256:sha(buf),bytes:buf.length,runtimeExecuted:false}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
}finally{app.close()}
