import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
// Run from the SpriteForge repository root; source-only proof, no mutations.
const {Engine}=await import(resolve('core/index.js'))
const {clipOrder}=await import(resolve('core/clips.js'))
const [prior,next,reportFile]=process.argv.slice(2)
assert.ok(prior&&next&&reportFile,'usage: verify-cardinal-increment.mjs OLD_PACK NEW_PACK REPORT')
const dirs=['down','left','right','up'],e=new Engine(':memory:')
const load=dir=>{
 const report=JSON.parse(readFileSync(join(dir,'proof.json'),'utf8'))
 const r=e.call('project.import_file',{data:readFileSync(join(dir,'human-cardinal-editable.spriteforge')).toString('base64')})
 assert.ok(r.ok,r.error?.message)
 const p=e.store.load(r.result.id).p
 return {p,byDir:Object.fromEntries(report.assets.map(a=>[a.direction,p.assets[a.id]]))}
}
const same=(a,b,msg)=>assert.deepEqual(a,b,msg)
try{
 const old=load(prior),fresh=load(next),rows=[]
 same(old.p.style,fresh.p.style,'project style')
 for(const dir of dirs){
  const a=old.byDir[dir],b=fresh.byDir[dir]
  assert.ok(a&&b,dir)
  same([a.width,a.height,a.anchor,a.pivot,a.pixelScale,a.tileSize,a.worldScale,a.perspective],[b.width,b.height,b.anchor,b.pivot,b.pixelScale,b.tileSize,b.worldScale,b.perspective],dir+' style geometry')
  assert.ok(b.frames.length>=a.frames.length,dir+' previous frames lost')
  const names=new Set(a.layers.map(l=>l.name)),map=new Map(b.layers.map(l=>[l.name,l]))
  assert.equal(names.size,a.layers.length,dir+' ambiguous old layers'); assert.equal(map.size,b.layers.length,dir+' ambiguous new layers')
  const oldIdName=new Map(a.layers.map(l=>[l.id,l.name])),newIdName=new Map(b.layers.map(l=>[l.id,l.name]))
  const layerRest=({id,...rest})=>rest
  for(const l of a.layers){assert.ok(map.has(l.name),dir+' missing '+l.name);same(layerRest(l),layerRest(map.get(l.name)),dir+' layer '+l.name)}
  const rig=(asset,ids)=>({bones:asset.skeleton.bones,chains:asset.skeleton.chains,bindings:asset.skeleton.bindings.map(({layerId,...rest})=>({...rest,layer:ids.get(layerId)})).filter(l=>names.has(l.layer))})
  same(rig(a,oldIdName),rig(b,newIdName),dir+' old rig')
  function frame(a,ids){const {overrides={},layerOrder,...rest}=a;return {...rest,overrides:Object.fromEntries(Object.entries(overrides).map(([id,val])=>[ids.get(id),val]).filter(([name])=>names.has(name))),...(layerOrder?{layerOrder:layerOrder.map(id=>ids.get(id)).filter(name=>names.has(name))}:{})}}
  let isolated=0
  for(let i=0;i<a.frames.length;i++){
    same(frame(a.frames[i],oldIdName),frame(b.frames[i],newIdName),dir+' frame authoring metadata '+i)
    same(e.store.render(a,i),e.store.render(b,i),dir+' composite '+i)
    for(const layer of a.layers){same(e.store.render(a,i,layer.id),e.store.render(b,i,map.get(layer.name).id),dir+' isolated '+i+' '+layer.name);isolated++}
  }
  for(const clip of a.clips){const target=b.clips.find(c=>c.tag===clip.tag);same(clip,target,dir+' prior clip '+clip.tag);same(clipOrder(a,clip.tag),clipOrder(b,clip.tag),dir+' prior clip order '+clip.tag)}
  rows.push({direction:dir,preservedFrames:a.frames.length,preservedClips:a.clips.length,preservedIsolatedLayers:isolated,addedFrames:b.frames.length-a.frames.length,addedClips:b.clips.filter(c=>!a.clips.some(x=>x.tag===c.tag)).map(c=>c.tag),clipTags:b.clips.map(c=>c.tag)})
 }
 const allTags=[...new Set(rows.flatMap(r=>r.clipTags))];const matrix=Object.fromEntries(allTags.map(tag=>[tag,Object.fromEntries(rows.map(r=>[r.direction,r.clipTags.includes(tag)]))]))
 const report={scope:'Exact prior native frames, layer rasters and authoring metadata; no visual premium or gameplay claim',rows,priorFrames:rows.reduce((n,r)=>n+r.preservedFrames,0),priorClips:rows.reduce((n,r)=>n+r.preservedClips,0),isolatedLayers:rows.reduce((n,r)=>n+r.preservedIsolatedLayers,0),addedFrames:rows.reduce((n,r)=>n+r.addedFrames,0),matrix}
 writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({priorFrames:report.priorFrames,priorClips:report.priorClips,isolatedLayers:report.isolatedLayers,addedFrames:report.addedFrames},null,2))
}finally{e.store.db.close()}
