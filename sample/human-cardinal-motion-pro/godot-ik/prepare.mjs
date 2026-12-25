// Source-only feasibility pilot. No user asset, core module, or baked runtime changes.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {framePlacements,orderedLayers} from '../../../core/layer-placement.js'
import {solveSkeleton,orderedIkChains,skeletonContacts} from '../../../core/skeleton.js'
import {clipOrder,clipSettings} from '../../../core/clips.js'
import {png} from '../../../core/raster.js'
const dir=dirname(fileURLToPath(import.meta.url))
const packagePath=resolve(process.argv[2]??'../SpriteForge-Editable-Action-Pack.zip')
const out=resolve(process.argv[3]??'output/human-cardinal-godot-ik')
const sha=data=>createHash('sha256').update(data).digest('hex')
const original=readFileSync(packagePath)
const archive=unzipSync(original)['human-right/editable.spriteforge'];assert.ok(archive)
const e=new Engine(':memory:')
const tags=['floor-pickup','floor-putdown','carry-idle','carry-walk']
try{
 const r=e.call('project.import_file',{data:Buffer.from(archive).toString('base64')});assert.ok(r.ok,r.error?.message)
 const source=e.store.load(r.result.id)
 const a=source.p.assets['77ebc419-f80'];assert.equal(a.name,'Manual actions — Native herbalist right')
 // Narrow contract: live rigid IK, no mesh or layer attachment. Do not silently
 // project such data into a simpler rig, and do not derive new pixel artwork.
 assert.ok(a.skeleton);assert.equal(!!a.skeleton.mirrorX,false)
 assert.ok(!a.rigs?.length);assert.ok(a.skeleton.bindings.every(b=>!b.mesh))
 assert.ok(a.layers.every(l=>!l.attachment&&!l.mask&&l.blend==='normal'))
 assert.ok(a.layers.every(l=>l.opacity===1))
 for(const p of ['cels','reference','rendered'])mkdirSync(join(out,p),{recursive:true})
 const bIdx=new Map(a.skeleton.bones.map((b,i)=>[b.id,i]))
 const rows=a.skeleton.bones.map(b=>({id:b.id,parent:b.parentId==null?-1:bIdx.get(b.parentId),rest:b.offset,
     angleLimits:b.rotationLimits??null}))
 assert.ok(rows.every((b,i)=>b.parent<i))
 const celNames=new Map()
 const frames={}
 for(const tag of tags){
  for(const i of new Set(clipOrder(a,tag))){
   const f=a.frames[i];assert.ok(Object.keys(f.ikTargets??{}).length,tag+' has no IK')
   assert.ok(skeletonContacts(a.skeleton,f).every(c=>c.error<.01),'unreachable authored target')
   const ikTargets=structuredClone(f.ikTargets);const chainOrder=orderedIkChains(a.skeleton,f.ikTargets).map(c=>c.id)
   const joints=solveSkeleton(a.skeleton,f)
   const boneLocal=a.skeleton.bones.map(b=>{
    const p=f.bonePose?.[b.id]??{},j=joints.get(b.id),parent=b.parentId?joints.get(b.parentId):{x:0,y:0,angle:0}
    return {position:[b.offset[0]+(p.x??0),b.offset[1]+(p.y??0)],rotation:(p.degrees??0)*Math.PI/180,
      world:[j.x,j.y,j.angle]}
   })
   const parts=framePlacements(a,f).map((p,order)=>{
    assert.equal(!!p.mesh,false);assert.equal(p.degrees,0)
    const raw=e.store.layerPixels(a,p.layer,p.over)
    assert.ok(raw.data.every((n,k)=>k%4!==3||n===0||n===255),'partial alpha outside pilot scope')
    const digest=sha(raw.data)
    if(!celNames.has(digest)){
     const name='cel-'+digest.slice(0,24)+'.png'
     celNames.set(digest,name);writeFileSync(join(out,'cels',name),png(raw))
    }
    const bind=a.skeleton.bindings.find(b=>b.layerId===p.layer.id)
    const opacity=p.layer.opacity*(p.over.opacity??1);assert.ok(opacity===0||opacity===1)
    return {layer:a.layers.indexOf(p.layer),bone:bind?bIdx.get(bind.boneId):-1,
      pivot:bind?.pivot??[0,0],placement:[p.x,p.y],visible:p.layer.visible&&opacity>0,order,
      texture:'cels/'+celNames.get(digest),rgbaSha256:digest}
   }).sort((a,b)=>a.layer-b.layer)
   const reference=e.store.render(a,i)
   writeFileSync(join(out,'reference',i+'.png'),png(reference))
   frames[i]={tag,boneLocal,parts,ikTargets,chainOrder,contacts:skeletonContacts(a.skeleton,f),rgbaSha256:sha(reference.data)}
  }
 }
 const clipRows=tags.map(tag=>({tag,loop:clipSettings(a,tag).loop,direction:clipSettings(a,tag).direction,
   occurrences:clipOrder(a,tag).map(index=>({index,ms:a.frames[index].duration,event:a.frames[index].event??null}))}))
 // Live target edits are compared against an independently rendered native copy.
 const probeIndex=27,probeFrame=a.frames[probeIndex],before=e.store.render(a,probeIndex)
 const probes=[]
 for(const [name,chainId,delta] of [['world','near-grip',[0,1]],['relative','far-grip',[1,0]]]){
  const changed=structuredClone(a),target=changed.frames[probeIndex].ikTargets[chainId]
  if(Array.isArray(target)) for(let k=0;k<2;k++)target[k]+=delta[k]
  else for(let k=0;k<2;k++)target.offset[k]+=delta[k]
  const contacts=skeletonContacts(a.skeleton,changed.frames[probeIndex]);assert.ok(contacts.every(c=>c.error<.01),'probe is unreachable')
  const reference=e.store.render(changed,probeIndex)
  let changedPixels=0;for(let k=0;k<before.data.length;k+=4)if(!before.data.subarray(k,k+4).equals(reference.data.subarray(k,k+4)))changedPixels++
  assert.ok(changedPixels>0);writeFileSync(join(out,'reference',name+'-probe.png'),png(reference))
  probes.push({name,frame:probeIndex,chainId,delta,changedPixels,contacts,rgbaSha256:sha(reference.data)})
 }
 const chainRows=a.skeleton.chains.map(c=>({id:c.id,upper:bIdx.get(c.upperId),lower:bIdx.get(c.lowerId),end:bIdx.get(c.endId),bend:c.bend}))
 assert.ok(a.skeleton.bones.every(b=>!b.rotationLimits),'rotation limits not supported by this narrow live pilot')
 const manifest={probes,chains:chainRows,sourceAsset:a.id,sourceSha256:sha(archive),canvas:[a.width,a.height],pivot:a.pivot,anchor:a.anchor,
   bones:rows,layers:a.layers.map(l=>({id:l.id,name:l.name})),frames,clips:clipRows}
 const output=JSON.stringify(manifest,null,2)+'\n'
 writeFileSync(join(out,'rig-manifest.json'),output)
 writeFileSync(join(out,'project.godot'),`config_version=5
[application]
config/name="SpriteForge editable live IK feasibility pilot"
[display]
window/size/viewport_width=32
window/size/viewport_height=32
window/size/window_width_override=320
window/size/window_height_override=320
window/stretch/mode="canvas_items"
[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
textures/canvas_textures/default_texture_filter=0
[debug]
file_logging/enable_file_logging=false
`)
 for(const name of ['build.gd','verify.gd','live_ik.gd','target.gd'])copyFileSync(join(dir,name),join(out,name))
 assert.deepEqual(e.store.load(r.result.id),source);assert.deepEqual(readFileSync(packagePath),original)
 console.log(JSON.stringify({asset:a.id,sourceUnchanged:true,bones:rows.length,layers:a.layers.length,uniqueFrames:Object.keys(frames).length,clips:clipRows.length,
   occurrences:clipRows.reduce((s,c)=>s+c.occurrences.length,0),uniqueRawCels:celNames.size,dimensions:[a.width,a.height],manifestBytes:Buffer.byteLength(output)}))
}finally{e.store.db.close()}
