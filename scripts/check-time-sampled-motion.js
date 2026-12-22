import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'

const output=resolve('output')
mkdirSync(output,{recursive:true})
const dir=mkdtempSync(join(output,'time-motion-'))
const engine=new Engine(':memory:')
const call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
const make=archetype=>call('generator.create_character',{archetype,motion:'modular-study',facing:'right'}).assetId
try{
  const sourceAssetId=make('farmer'),assetId=make('orc'),tag='walk'
  const asset=id=>engine.store.load('woodland').p.assets[id]
  const order=id=>asset(id).frames.flatMap((f,i)=>f.tag===tag?[i]:[])
  const donor=order(sourceAssetId)
  call('timeline.selection',{assetId,operation:'delete',indices:order(assetId).slice(4)})
  const dest=order(assetId)
  call('timeline.selection',{assetId,operation:'update',indices:dest.slice(0,1),duration:300})
  call('timeline.selection',{assetId:sourceAssetId,operation:'update',indices:donor.slice(0,2),duration:210})
  call('skeleton.pose',{assetId:sourceAssetId,index:donor[0],boneId:'torso',degrees:13})
  const args={assetId,sourceAssetId,tag,sampling:'normalized-time'}
  const preview=call('timeline.preview_clip_motion',args)
  writeFileSync(join(dir,'motion-comparison.png'),Buffer.from(preview.data,'base64'))
  call('timeline.apply_clip_motion',{...args,expectedVersion:preview.reviewedVersion})
  const a=asset(assetId)
  const proof={frames:dest.map(frame=>({rgba:decode(Buffer.from(call('render.preview',{assetId,frame}).data,'base64')).data.toString('hex'),ms:a.frames[frame].duration,event:a.frames[frame].event??null}))}
  writeFileSync(join(dir,'proof.json'),JSON.stringify(proof))
  writeFileSync(join(dir,'project.godot'),'config_version=5\n[application]\nconfig/name="Time-sampled motion"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
  copyFileSync(new URL('./fixtures/verify-hybrid-pilot.gd',import.meta.url),join(dir,'verify.gd'))
  mkdirSync(join(dir,'pack'))
  for(const [name,bytes] of Object.entries(unzipSync(Buffer.from(call('export.engine',{engine:'godot',ids:[assetId]}).data,'base64')))){
    assert.match(name,/^[\w.-]+$/)
    writeFileSync(join(dir,'pack',name),bytes)
  }
  function godot(args){
    const r=spawnSync(process.env.GODOT||'godot',['--headless','--path',dir,...args],{encoding:'utf8',timeout:90000,env:{...process.env,XDG_CACHE_HOME:dir,XDG_CONFIG_HOME:dir,XDG_DATA_HOME:dir}})
    if(r.error)throw r.error
    assert.equal(r.status,0,r.stdout+r.stderr)
    return r.stdout
  }
  godot(['--import'])
  const log=godot(['--fixed-fps','60','--quit-after','600','--script','res://verify.gd'])
  assert.match(log,/HYBRID_PILOT_OK: 4 rendered frames/)
  writeFileSync(join(dir,'time-motion.spriteforge'),Buffer.from(call('project.export_file').data,'base64'))
  console.log(log.trim(),dir)
}finally{engine.store.db.close()}
