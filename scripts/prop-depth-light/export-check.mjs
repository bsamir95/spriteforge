// Existing scene engine export proof, not engine playback. Recreate the
// portable context via context.mjs first; no duplicate full map archive in Git.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {digest} from '../../core/store.js'
import {decode} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'sample/pro-prop-depth-light')
const proof=JSON.parse(readFileSync(join(out,'context-proof.json'),'utf8'))
const scene=readFileSync(join(out,'context-reviewed.spriteforge')),app=studio({database:':memory:'})
const full=async(name,args={})=>{const r=await app.call(name,args);assert.ok(r.ok,name+': '+r.error?.message);return r}
const go=async(name,args={})=>(await full(name,args)).result
try{
 const projectId=(await go('project.import_file',{data:scene.toString('base64')})).id,p=await full('workspace.inspect',{projectId})
 const sourcePortable=(await go('project.export_file',{projectId})).data
 const packages={},rows=[]
 const expected=decode(readFileSync(join(out,'context-reviewed-native.png')))
 for(const target of ['godot','phaser']){
  const r=await go('scene.stage.export',{projectId,assetId:proof.sceneId,target}),bytes=Buffer.from(r.data,'base64')
  const files=unzipSync(bytes),prefix=target==='phaser'?'assets/':'',manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']).toString('utf8'))
  assert.equal(manifest.width,384);assert.equal(manifest.height,320);assert.equal(manifest.tileSize,32)
  assert.equal(manifest.terrainMode,'tilemap')
  if(target==='godot')assert.deepEqual(decode(Buffer.from(files['preview.png'])),expected)
  packages[target]={manifest,files,prefix,zipBytes:bytes.length,sha256:digest(bytes)}
  for(const prop of proof.props){
   const entry=manifest.props.find(a=>a.x===prop.x&&a.y===prop.y);assert.ok(entry,'Missing exported prop '+prop.slug)
   const bytes=Buffer.from(files[prefix+entry.image]),raster=decode(bytes),original=decode(readFileSync(join(out,prop.slug+'-reviewed.png')))
   assert.deepEqual(raster,original)
   assert.equal(entry.sha256,digest(bytes))
   assert.deepEqual(entry.anchor,prop.anchor)
   assert.deepEqual(entry.collisionFootprints,prop.collisionFootprints)
   rows.push({target,slug:prop.slug,rgbaSha256:digest(raster.data),width:raster.w,height:raster.h,anchor:entry.anchor,
    collisionFootprints:entry.collisionFootprints,rgbaExact:true})
  }
 }
 assert.deepEqual(packages.godot.manifest,packages.phaser.manifest)
 for(const file of ['atlas.png','map.json','tileset.json']){
  assert.deepEqual(packages.godot.files[file],packages.phaser.files['assets/'+file],file+' differs')
 }
 const final=await full('workspace.inspect',{projectId})
 assert.deepEqual(final.result,p.result);assert.equal(final.version,p.version)
 assert.equal((await go('project.export_file',{projectId})).data,sourcePortable)
 const report={scope:'Actual SDK existing Godot/Phaser Scene Editor export packages, decoded pixels and collision metadata verified. No actual engine playback or dynamic lights in this source-only pilot.',
  nativeTerrainMode:'tilemap',mapSize:[384,320],tileSize:32,manifestParity:true,terrainFilesExact:true,allSourceStateExact:true,
  godotPreviewNativeExact:true,packages:Object.fromEntries(Object.entries(packages).map(([k,v])=>[k,{zipBytes:v.zipBytes,sha256:v.sha256}])),rows}
 writeFileSync(join(out,'engine-export-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{await app.close()}
