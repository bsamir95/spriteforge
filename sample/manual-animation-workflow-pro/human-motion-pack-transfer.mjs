// Real compatible one-frame target + all eight authored action/phase tags.
// The native master is the donor; no new generator. The target outfit remains
// its own artwork and warnings preserve the distinction from donor raster cels.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {unzipSync} from 'fflate'
import {decode,region} from '../../core/raster.js'
import {clipOrder} from '../../core/clips.js'
const base='output/manual-animation-workflow/human-master-fitted'
const source=readFileSync(base+'/manual-human-master.spriteforge'),donorId=JSON.parse(readFileSync(base+'/proof.json')).assetId
const out=process.argv[2]??'output/manual-animation-workflow-pro/human-transfer'
mkdirSync(out,{recursive:true})
const hash=x=>createHash('sha256').update(x).digest('hex')
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:source.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId:pid,...args})
 const get=id=>e.store.load(pid).p.assets[id]
 const donor=structuredClone(get(donorId)),{assetId}=go('asset.duplicate',{assetId:donorId,name:'Independent outfit, reusable motion pack'})
 go('timeline.selection',{assetId,operation:'delete',indices:donor.frames.slice(1).map((_,i)=>i+1)})
 const torso=get(assetId).layers.find(l=>l.name==='Torso');assert.ok(torso)
 const layer=e.store.render(get(assetId),0,torso.id),colors=new Map()
 for(let i=0;i<layer.data.length;i+=4)if(layer.data[i+3]){const c='#'+layer.data.subarray(i,i+3).toString('hex');colors.set(c,(colors.get(c)??0)+1)}
 const from=[...colors].sort((a,b)=>b[1]-a[1])[0][0]
 const to=e.store.load(pid).p.style.palette.find(c=>c.toLowerCase()!==from&&!colors.has(c.toLowerCase()))??'#bd7856'
 go('palette.map_layers',{assetId,layerIds:[torso.id],mapping:[{from,to}]})
 const before=structuredClone(get(assetId));assert.equal(before.frames.length,1)
 assert.notDeepEqual(e.store.render(before,0),e.store.render(donor,0))
 const tags=['run','jump','floor-pickup','fish-cast','fish-wait','fish-reel','attack','death']
 const args={assetId,sourceAssetId:donorId,tags,targetFrame:0}
 const prev=go('timeline.preview_motion_pack',args)
 assert.deepEqual(get(assetId),before);assert.deepEqual(get(donorId),donor)
 writeFileSync(join(out,'preview.png'),Buffer.from(prev.data,'base64'))
 const result=go('timeline.apply_motion_pack',{...args,reviewToken:prev.reviewToken,expectedVersion:prev.reviewedVersion})
 assert.deepEqual(result.rows,prev.rows)
 const target=get(assetId);assert.deepEqual(target.frames[0],before.frames[0]);assert.deepEqual(target.layers,before.layers);assert.deepEqual(target.skeleton,before.skeleton);assert.deepEqual(get(donorId),donor)
 for(const row of result.rows){
  assert.deepEqual(row.destinationOrder,clipOrder(target,row.tag))
  assert.deepEqual(row.sourceOrder,clipOrder(donor,row.tag))
  for(const f of row.frames)assert.equal(hash(e.store.render(target,f.index).data),f.rgbaSha256)
 }
 const portable=go('project.export_file',{assetIds:[assetId]})
 writeFileSync(join(out,'pose-transfer-diagnostic.spriteforge'),Buffer.from(portable.data,'base64'))
 const reopen=call('project.import_file',{data:portable.data}).id
 const moved=e.store.load(reopen).p.assets[assetId]
 assert.deepEqual(moved.frames,target.frames);assert.deepEqual(moved.clips,target.clips);assert.deepEqual(moved.skeleton,target.skeleton)
 const engine=unzipSync(Buffer.from(go('export.engine',{ids:[assetId],engine:'phaser'}).data,'base64'))
 const clips=JSON.parse(Buffer.from(engine['animations.json'])),atlas=decode(Buffer.from(engine['atlas.png']))
 for(const c of clips){assert.deepEqual(c.frames.map(f=>f.index),clipOrder(target,c.tag));for(const f of c.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(target,f.index))}
 const report={scope:'pose-only transfer onto changed target native artwork; source cels and equipment not copied',donorId,assetId,donorUnchanged:true,targetBaseUnchanged:true,oldLayersExact:true,portableReopenExact:true,exportExact:true,frameCount:target.frames.length-1,rows:result.rows.map(r=>({tag:r.tag,uniqueFrames:r.frames.length,occurrences:r.destinationOrder.length,distinctRenders:r.distinctRenders,rasterDependent:r.rasterDependent,warnings:r.warnings,omittedChannels:r.omittedChannels}))}
 writeFileSync(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({frameCount:report.frameCount,rows:report.rows},null,2))
}finally{e.store.db.close()}
