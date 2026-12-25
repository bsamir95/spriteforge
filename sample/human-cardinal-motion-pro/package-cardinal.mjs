// Combine independently authored, same-source native view archives by exact
// identity (no overwrite), then use the existing direction-set API. This is a
// source-only proof script, not a general project-merger or a new generator.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual as equal} from 'node:util'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {exportProjectFile} from '../../core/project-file.js'
import {decode,region,png,bitmap,blit} from '../../core/raster.js'
import {clipOrder,clipSettings} from '../../core/clips.js'
import {unzipSync} from 'fflate'
const config=JSON.parse(readFileSync(process.argv[2],'utf8')),out=process.argv[3]??'output/human-cardinal-pack'
mkdirSync(out,{recursive:true})
const dirs=['down','left','right','up'],hash=x=>createHash('sha256').update(x).digest('hex')
const read=path=>{const bytes=readFileSync(path),a=JSON.parse(bytes.toString());assert.equal(a.format,'spriteforge-project');assert.equal(a.version,1,'Pilot only accepts v1 archives from this verified native family');return {a,sha256:hash(bytes)}}
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const base=read(config.base).a,root=base.project.id,assetMap=structuredClone(base.project.assets),blobs={...base.blobs},sources={}
 // Import the base through the bounded public importer, populating verified content digests.
 call('project.import_file',{data:readFileSync(config.base).toString('base64')})
 const normalize=({projectId,...rest})=>rest
 for(const dir of dirs){
   const spec=config.views[dir],{a,sha256}=read(spec.file)
   assert.equal(equal(a.project.style,base.project.style),true,'Project style mismatch: '+dir)
   // Validate each archive independently using the public importer first.
   const pid=call('project.import_file',{data:readFileSync(spec.file).toString('base64')}).id
   const chosen=e.store.load(pid).p.assets[spec.id];assert.ok(chosen?.skeleton&&chosen.width===32&&chosen.height===32)
   assert.ok(chosen.clips.every(c=>c.direction===dir),dir+' selected clips direction mismatch')
   sources[dir]={...spec,sha256,pid,selected:structuredClone(chosen)}
   for(const [id,value] of Object.entries(a.project.assets)){
     if(assetMap[id])assert.ok(equal(normalize(assetMap[id]),normalize(value)),'Refuse conflicting asset '+id+' from '+dir)
     else assetMap[id]={...structuredClone(value),projectId:root}
   }
   for(const [key,data] of Object.entries(a.blobs)){
     if(Object.hasOwn(blobs,key))assert.equal(blobs[key],data,'Blob identity conflict')
     else blobs[key]=data
   }
   base.project.categories=[...new Set([...base.project.categories,...a.project.categories])]
 }
 base.project.assets=assetMap;base.blobs=blobs;base.project.name='Human cardinal editable action pack'
 // The existing portable exporter emits v2 when the merged legacy v1 envelope exceeds its budget.
 // All source data has already passed import validation; no limit is weakened.
 const combined=exportProjectFile(base.project,e.store.db), combinedBytes=Buffer.from(combined.data,'base64'), combinedVersion=JSON.parse(combinedBytes).version
 const pid=call('project.import_file',{data:combined.data}).id
 const go=(tool,args={})=>call(tool,{projectId:pid,...args});let snapshot=e.store.load(pid).p;const get=id=>snapshot.assets[id]
 for(const dir of dirs)assert.deepEqual(normalize(get(sources[dir].id)),normalize(sources[dir].selected))
 const views=Object.fromEntries(dirs.map(dir=>[dir,{kind:'asset',assetId:sources[dir].id}]))
 const linked=go('character.create_direction_set',{name:'Native Herbalist • cardinal actions',views,directionCount:4,width:32,height:32})
 snapshot=e.store.load(pid).p;const ids=dirs.map(dir=>linked.directionSet.members[dir])
 let verifiedFrames=0
 for(const [i,dir] of dirs.entries()){
   const src=sources[dir].selected,dest=get(ids[i]);assert.deepEqual(dest.layers,src.layers);assert.deepEqual(dest.skeleton,src.skeleton);assert.deepEqual(dest.frames,src.frames);assert.deepEqual(dest.clips,src.clips)
   for(let f=0;f<src.frames.length;f++){assert.deepEqual(e.store.render(dest,f),e.store.render(get(sources[dir].id),f));verifiedFrames++}
   assert.deepEqual(normalize(get(sources[dir].id)),normalize(src))
 }
 const common=linked.diagnostics.commonClips
 assert.ok(['idle','walk','run','attack','jump','death'].every(tag=>common.includes(tag)),'Missing planned common clip')
 const sheet=go('character.export_direction_set',{assetId:ids[0],tags:common,columns:16}),sheetZip=Buffer.from(sheet.data,'base64'),sf=unzipSync(sheetZip),native=decode(Buffer.from(sf['sheet.png']))
 for(const f of sheet.metadata.frames)assert.deepEqual(region(native,...f.rect),e.store.render(get(f.assetId),f.index))
 writeFileSync(join(out,'cardinal-common-clips.zip'),sheetZip)
 writeFileSync(join(out,'cardinal-common-sheet.png'),Buffer.from(sf['sheet.png']))
 const portable=go('project.export_file',{assetIds:ids});writeFileSync(join(out,'human-cardinal-editable.spriteforge'),Buffer.from(portable.data,'base64'))
 const reopened=call('project.import_file',{data:portable.data}).id
 const loaded=e.store.load(reopened).p
 for(const id of ids){const a=get(id),b=loaded.assets[id];assert.deepEqual(normalize(a),normalize(b));for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(a,i),e.store.render(b,i))}
 const engineProof={}
 for(const engine of ['godot','phaser']){
   const result=go('export.engine',{engine,ids}),zip=Buffer.from(result.data,'base64'),files=unzipSync(zip),atlas=decode(Buffer.from(files['atlas.png'])),clips=JSON.parse(Buffer.from(files['animations.json']))
   for(const clip of clips){const a=get(clip.assetId);assert.ok(a);assert.deepEqual(clip.frames.map(f=>f.index),clipOrder(a,clip.tag));for(const f of clip.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null)}}
   writeFileSync(join(out,engine+'.zip'),zip);engineProof[engine]={clips:clips.length,occurrences:clips.reduce((n,c)=>n+c.frames.length,0)}
 }
 const actionTags=['attack','jump','death'],maxFrames=Math.max(...ids.flatMap(id=>actionTags.map(tag=>clipOrder(get(id),tag).length)))
 const preview=bitmap(maxFrames*32,dirs.length*actionTags.length*32)
 for(const [d,id] of ids.entries())for(const [t,tag] of actionTags.entries())for(const [i,index] of clipOrder(get(id),tag).entries())blit(preview,e.store.render(get(id),index),i*32,(d*actionTags.length+t)*32)
 writeFileSync(join(out,'cardinal-actions-native.png'),png(preview))
 const report={scope:'Native independent manually authored action views, combined only exact identical overlapping identity, no generated new art',directions:dirs,common,verifiedFrames,sources:Object.fromEntries(dirs.map(dir=>[dir,{sourceId:sources[dir].id,inputSHA:sources[dir].sha256}])),
 assets:ids.map((id,i)=>({id,direction:dirs[i],uniqueFrames:get(id).frames.length,clips:get(id).clips.map(c=>({tag:c.tag,occurrences:clipOrder(get(id),c.tag).length,unique:new Set(clipOrder(get(id),c.tag)).size,loop:clipSettings(get(id),c.tag)?.loop}))})),nativeSheetOccurrences:sheet.metadata.frames.length,engineProof,sourceUnchanged:true,portableExact:true,combinedPortableVersion:combinedVersion,combinedPortableBytes:combinedBytes.length,deliverablePortableVersion:JSON.parse(Buffer.from(portable.data,'base64')).version}
 writeFileSync(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({common,verifiedFrames,engineProof},null,2))
}finally{e.store.db.close()}
