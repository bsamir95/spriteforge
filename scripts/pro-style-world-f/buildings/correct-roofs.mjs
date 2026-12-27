// Revise ONLY two native roof layers in the original pilot portable project;
// stable asset IDs, anchors, collisions, all other pixel layers stay intact.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,bitmap,png,hex} from '../../../core/raster.js'
import {digest} from '../../../core/store.js'
import {recipes} from './recipes.mjs'
const old=process.argv[2],out=process.argv[3],candidate=process.argv[4]
assert.ok(old&&out&&candidate,'usage: correct-roofs.mjs <original-dir> <out-dir> <fresh-candidate-dir>')
mkdirSync(out,{recursive:true})
const base=JSON.parse(readFileSync(join(old,'manifest.json'))),expected=JSON.parse(readFileSync(join(candidate,'manifest.json')))
const app=studio({database:':memory:'}),save=(n,b)=>writeFileSync(join(out,n),b)
const native=d=>decode(Buffer.from(d,'base64')),sha=b=>digest(b.data)
try{
 const projectId=(await app.call('project.import_file',{data:readFileSync(join(old,'misli-woodland-buildings.spriteforge')).toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const read=async(id,layerId)=>native((await go('render.preview',{assetId:id,...layerId?{layerId}:{}})).data)
 const report=[],diffs=[]
 for(const [i,r] of base.report.entries()){
  const next=expected.report[i],id=r.assetId,original=(await go('asset.inspect',{assetId:id})).asset,before=await read(id)
  assert.equal(sha(before),r.rgbaSha256)
  const recipe=recipes.find(x=>x.id===r.slug)
  const layerProof=[]
  for(const [j,l] of r.layers.entries()){
   const b=await read(id,l.id);assert.equal(sha(b),l.sha256)
   if(r.slug!=='watch-cottage'&&l.name.startsWith('Roof ·')){
    const target=recipe.layers[j]
    assert.ok(target.key.startsWith('Roof ·'))
    await go('canvas.write_region',{assetId:id,layerId:l.id,x:0,y:0,width:r.width,height:r.height,rgba:bitmap(r.width,r.height).data.toString('base64')})
    // Existing layer name retained so original project metadata stays stable.
    for(let s=0;s<target.strokes.length;s+=100)await go('workflow.batch',{steps:target.strokes.slice(s,s+100).map(stroke=>({tool:'draw.stroke',args:{assetId:id,layerId:l.id,...stroke}}))})
    const actual=await read(id,l.id),n=next.layers[j]
    assert.equal(sha(actual),n.sha256)
    layerProof.push({...n,id:l.id,name:l.name})
    let changed=0;for(let k=0;k<b.data.length;k+=4)if(b.data.readUInt32BE(k)!==actual.data.readUInt32BE(k))changed++
    diffs.push({assetId:id,slug:r.slug,layerId:l.id,beforeSha256:l.sha256,afterSha256:n.sha256,changedPixels:changed})
   }else{
    assert.equal(sha(b),next.layers[j].sha256)
    layerProof.push(l)
   }
  }
  const after=await read(id);assert.equal(sha(after),next.rgbaSha256)
  const current=(await go('asset.inspect',{assetId:id})).asset
  for(const k of ['anchor','pivot','collision','width','height','tileSize','worldScale','pixelScale','perspective','category','name'])assert.deepEqual(current[k],original[k],k)
  const arch=await go('editable_asset.export',{assetId:id});save(r.slug+'.sfasset.zip',Buffer.from(arch.data,'base64'))
  assert.deepEqual(native((await go('editable_asset.preview',{data:arch.data})).data),after)
  save(r.slug+'.png',png(after))
  report.push({...next,assetId:id,layers:layerProof})
 }
 const archive=await go('project.export_file',{assetIds:report.map(r=>r.assetId)})
 const bytes=Buffer.from(archive.data,'base64');save('misli-woodland-buildings.spriteforge',bytes)
 const reopened=(await go('project.import_file',{data:archive.data})).id
 for(const r of report){
  const get=async(layerId)=>native((await app.call('render.preview',{projectId:reopened,assetId:r.assetId,...layerId?{layerId}:{}})).result.data)
  assert.equal(sha(await get()),r.rgbaSha256)
  for(const l of r.layers)assert.equal(sha(await get(l.id)),l.sha256)
 }
 for(const f of ['board-native.png','board-2x.png'])save(f,readFileSync(join(candidate,f)))
 save('manifest.json',JSON.stringify({...expected,artifactSha256:digest(bytes),report,reopenExact:true,roofCorrection:{sourceArtifactSha256:base.artifactSha256,originalIdsPreserved:true,other26LayersExact:true,diffs}},null,2)+'\n')
 console.log(diffs)
}finally{await app.close()}
