// Source-only feasibility pilot. No user asset, core module, or baked runtime changes.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {framePlacements,orderedLayers} from '../../core/layer-placement.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {clipOrder,clipSettings} from '../../core/clips.js'
import {png} from '../../core/raster.js'
const dir=dirname(fileURLToPath(import.meta.url))
const packagePath=resolve(process.argv[2]??'../SpriteForge-Editable-Action-Pack.zip')
const out=resolve(process.argv[3]??'output/human-hybrid-godot-pilot')
const sha=data=>createHash('sha256').update(data).digest('hex')
const original=readFileSync(packagePath)
const archive=unzipSync(original)['human-right/editable.spriteforge'];assert.ok(archive)
const e=new Engine(':memory:')
const tags=['idle','walk','run','attack','jump','death']
try{
 const r=e.call('project.import_file',{data:Buffer.from(archive).toString('base64')});assert.ok(r.ok,r.error?.message)
 const source=e.store.load(r.result.id)
 const a=source.p.assets['77ebc419-f80'];assert.equal(a.name,'Manual actions — Native herbalist right')
 // Narrow contract: no mesh/IK or layer attachment here. Do not silently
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
   const f=a.frames[i];assert.ok(!f.ikTargets||!Object.keys(f.ikTargets).length,tag+' is not FK-only')
   const joints=solveSkeleton(a.skeleton,f)
   const boneLocal=a.skeleton.bones.map(b=>{
    const p=f.bonePose?.[b.id]??{},j=joints.get(b.id),parent=b.parentId?joints.get(b.parentId):{x:0,y:0,angle:0}
    return {position:[b.offset[0]+(p.x??0),b.offset[1]+(p.y??0)],rotation:j.angle-parent.angle,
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
   frames[i]={tag,boneLocal,parts,rgbaSha256:sha(reference.data)}
  }
 }
 const clipRows=tags.map(tag=>({tag,loop:clipSettings(a,tag).loop,direction:clipSettings(a,tag).direction,
   occurrences:clipOrder(a,tag).map(index=>({index,ms:a.frames[index].duration,event:a.frames[index].event??null}))}))
 // Authored native draw-order experiment on an isolated copy: the existing
 // selected run metadata does not actually change order, so explicitly prove
 // two overlapping native layers can swap and restore without changing artwork.
 const order=orderedLayers(a.layers,a.frames[0].layerOrder).map(l=>l.id)
 const pair=['Near forearm','Torso'].map(name=>a.layers.findIndex(l=>l.name===name))
 const [i,j]=pair.map(x=>order.indexOf(a.layers[x].id))
 ;[order[i],order[j]]=[order[j],order[i]]
 const diagnostic=structuredClone(a);diagnostic.frames[0].layerOrder=order
 const changed=e.store.render(diagnostic,0),before=e.store.render(a,0)
 let changedPixels=0
 for(let k=0;k<before.data.length;k+=4)if(!before.data.subarray(k,k+4).equals(changed.data.subarray(k,k+4)))changedPixels++
 assert.ok(changedPixels>0)
 writeFileSync(join(out,'reference','order-probe.png'),png(changed))
 const orderProbe={frame:0,pair,changedPixels,rgbaSha256:sha(changed.data)}
 const manifest={orderProbe,sourceAsset:a.id,sourceSha256:sha(archive),canvas:[a.width,a.height],pivot:a.pivot,anchor:a.anchor,
   bones:rows,layers:a.layers.map(l=>({id:l.id,name:l.name})),frames,clips:clipRows}
 const output=JSON.stringify(manifest,null,2)+'\n'
 writeFileSync(join(out,'rig-manifest.json'),output)
 writeFileSync(join(out,'project.godot'),`config_version=5
[application]
config/name="SpriteForge editable FK feasibility pilot"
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
 for(const name of ['build.gd','verify.gd'])copyFileSync(join(dir,name),join(out,name))
 assert.deepEqual(e.store.load(r.result.id),source);assert.deepEqual(readFileSync(packagePath),original)
 console.log(JSON.stringify({asset:a.id,sourceUnchanged:true,bones:rows.length,layers:a.layers.length,uniqueFrames:Object.keys(frames).length,clips:clipRows.length,
   occurrences:clipRows.reduce((s,c)=>s+c.occurrences.length,0),uniqueRawCels:celNames.size,dimensions:[a.width,a.height],manifestBytes:Buffer.byteLength(output)}))
}finally{e.store.db.close()}
