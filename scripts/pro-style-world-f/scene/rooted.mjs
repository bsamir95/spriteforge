// Opt-in fixed-root collision proof on the already verified decorative village.
// Source scene and every existing asset are preserved; three new scenes only.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {decode} from '../../../core/raster.js'
const [source='sample/pro-style-world-f/scene/village-integrated.spriteforge',outArg='sample/pro-style-world-f/scene']=process.argv.slice(2)
const out=resolve(outArg);mkdirSync(out,{recursive:true})
const original=readFileSync(source),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:original.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId:pid,...args})
 const get=()=>e.store.load(pid).p,initial=structuredClone(get()),rows=[]
 for(const name of ['Misli Meşə · village integrated','Misli Meşə · autumn trees only','Misli Meşə · snow-tree trees only']){
  const a=Object.values(initial.assets).find(s=>s.name===name);assert.ok(a)
  const draft=structuredClone(a.sceneStage),roots=[]
  for(const [i,p] of draft.props.entries())if(p.animation){
   const t=initial.assets[p.assetId];assert.ok(t.collision)
   const c=t.collision,anchor=t.anchor.map((v,j)=>Math.round(v*[t.width,t.height][j]))
   assert.deepEqual(anchor,p.anchor)
   const footprint={dx:c.x+c.width/2-anchor[0],dy:c.y+c.height/2-anchor[1],width:c.width,height:c.height}
   assert.ok([footprint.dx,footprint.dy].every(Number.isInteger))
   p.animation.collisionMode='fixed-root';p.collisionFootprints=[footprint]
   roots.push({index:i,assetId:t.id,anchor,collision:c,footprint,x:p.x,y:p.y,phaseMs:p.animation.phaseMs})
  }
  assert.equal(roots.length,3)
  const old=go('scene.stage.preview',{assetId:a.id}),preview=go('scene.stage.preview',{scene:draft});assert.equal(preview.data,old.data)
  const nameNew=name+' · fixed-root',id=go('scene.stage.save',{scene:draft,name:nameNew}).assetId
  const oldG=unzipSync(bytes(go('scene.stage.export',{assetId:a.id,target:'godot'})))
  const godot=unzipSync(bytes(go('scene.stage.export',{assetId:id,target:'godot'}))),phaser=unzipSync(bytes(go('scene.stage.export',{assetId:id,target:'phaser'})))
  const meta=JSON.parse(Buffer.from(godot['scene.json'])),prior=JSON.parse(Buffer.from(oldG['scene.json']))
  assert.deepEqual(meta,JSON.parse(Buffer.from(phaser['assets/scene.json'])))
  for(const k of ['atlas.png','map.json','tileset.json','path-overlay.png']){assert.deepEqual(godot[k],phaser['assets/'+k]);assert.deepEqual(godot[k],oldG[k])}
  assert.deepEqual(godot['preview.png'],oldG['preview.png'])
  for(const r of roots){const p=meta.props[r.index];assert.equal(p.animation.collisionMode,'fixed-root');assert.deepEqual(p.collisionFootprints,[r.footprint]);assert.deepEqual(p.anchor,r.anchor);assert.equal(p.animation.phaseMs,r.phaseMs);assert.deepEqual(p.animation.frames,prior.props[r.index].animation.frames)}
  for(const [k,v] of Object.entries(oldG))if(k.endsWith('.png'))assert.deepEqual(godot[k],v,k)
  // Remove only the explicit new metadata; everything else is still identical.
  const stripped=structuredClone(meta);for(const r of roots){delete stripped.props[r.index].animation.collisionMode;delete stripped.props[r.index].collisionFootprints}
  assert.deepEqual(stripped,prior)
  rows.push({oldSceneId:a.id,sceneId:id,name:nameNew,roots,previewRgbaSha256:sha(decode(bytes(preview)).data),sourceSceneUnchanged:true,pngExportsExact:true,manifestOnlyRootMetadata:true})
 }
 const p=get();for(const [id,a] of Object.entries(initial.assets))assert.deepEqual(p.assets[id],a)
 const portable=bytes(go('project.export_file'));writeFileSync(join(out,'village-rooted.spriteforge'),portable)
 const reopened=call('project.import_file',{data:portable.toString('base64')}).id
 for(const r of rows)assert.equal(call('scene.stage.preview',{projectId:reopened,assetId:r.sceneId}).data,go('scene.stage.preview',{assetId:r.sceneId}).data)
 assert.equal(sha(readFileSync(source)),sha(original))
 const report={scope:'Three scene copies with fixed-root collision opt-in; no artwork change. Actual runtime separate.',sourceSha256:sha(original),rootedArchiveSha256:sha(portable),originalAssetsExact:Object.keys(initial.assets).length,sourceUnchanged:true,portableReopenExact:true,rows}
 writeFileSync(join(out,'rooted-scene-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
