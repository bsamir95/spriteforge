import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
const [file,out]=process.argv.slice(2);assert.ok(file&&out)
const bytes=readFileSync(file),archive=JSON.parse(bytes),saved=Object.values(archive.project.assets).find(a=>a.sceneStage?.player?.field)
assert.ok(saved)
const e=new Engine(':memory:')
const importArchive=a=>e.call('project.import_file',{data:Buffer.from(JSON.stringify(a)).toString('base64')})
try{
 const good=importArchive(archive);assert.ok(good.ok,good.error?.message)
 const pid=good.result.id,go=(tool,args)=>e.call(tool,{projectId:pid,...args})
 const before=go('workspace.inspect',{}).version
 const preview=go('scene.stage.preview',{assetId:saved.id});assert.ok(preview.ok,preview.error?.message)
 const original=go('project.export_file',{});assert.ok(original.ok,original.error?.message)
 const reopened=importArchive(JSON.parse(Buffer.from(original.result.data,'base64')));assert.ok(reopened.ok,reopened.error?.message)
 const again=e.call('scene.stage.preview',{projectId:reopened.result.id,assetId:saved.id});assert.ok(again.ok,again.error?.message);assert.deepEqual(again.result,preview.result)
 const errors=[]
 const cases=[
 ['missing overlay reference',(a,s,f)=>s.references=s.references.filter(id=>id!==f.dugAssetId)],
 ['wrong soil terrain',(a,s,f)=>f.cells=[[0,0]]],
 ['duplicate field target',(a,s,f)=>f.cells.push(f.cells[0])],
 ['wrong dimensions',(a,s,f)=>f.wetAssetId=s.sceneStage.mapId],
 ['invalid actor mode',(a,s,f)=>delete s.sceneStage.player.anchorMode],
 ['same state asset',(a,s,f)=>f.wetAssetId=f.dugAssetId],
 ['blocked field cell',(a,s,f)=>s.sceneStage.blocked.push(f.cells[0])],
 ['missing event',(a,s,f)=>{const group=a.project.assets[s.sceneStage.player.assetId],view=a.project.assets[group.directionSet.members.down],clip=view.clips.find(c=>c.tag==='dig');for(const i of clip.order)delete view.frames[i].event}]
 ]
 for(const [name,mutate] of cases){
  const a=structuredClone(archive),s=a.project.assets[saved.id];mutate(a,s,s.sceneStage.player.field)
  const r=importArchive(a);assert.ok(!r.ok,name+' unexpectedly imported');errors.push({name,error:r.error.message})
 }
 assert.equal(go('workspace.inspect',{}).version,before)
 assert.deepEqual(readFileSync(file),bytes)
 writeFileSync(out,JSON.stringify({sourceHash:createHash('sha256').update(bytes).digest('hex'),portableReopenExact:true,sourceUnchanged:true,rejected:errors},null,2)+'\n')
 console.log('PASS field portable reopen + '+errors.length+' invalid archives')
}finally{e.store.db.close()}
