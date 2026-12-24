// Independent actual saved project, native atlas/frame parity and hostile
// generated-manifest verifier. Does not edit the saved source.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {decode,png} from '../../core/raster.js'
import {scenePhaserProjectFiles} from '../../core/scene-phaser-project.js'
const out=resolve(process.argv[2]),fixture=JSON.parse(fs.readFileSync(join(out,'fixture-proof.json')))
const sha=b=>createHash('sha256').update(b).digest('hex'),parse=(z,k)=>JSON.parse(Buffer.from(z[k]))
const g=unzipSync(fs.readFileSync(join(out,'godot.zip'))),p=unzipSync(fs.readFileSync(join(out,'phaser.zip'))),m=parse(g,'scene.json')
const portable=fs.readFileSync(join(out,'scene-field.spriteforge'));assert.equal(sha(portable),fixture.portableHash)
const src=fs.readFileSync(new URL('../character-native-field-pro/integrated/field-actions.spriteforge',import.meta.url))
assert.equal(sha(src),fixture.sourceHash)
const raw=JSON.parse(src),sourceProof=JSON.parse(fs.readFileSync(new URL('../character-native-field-pro/integrated/proof.json',import.meta.url)))
const group=sourceProof.group,e=new Engine(':memory:')
const call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+r.error?.message);return r.result}
const importP=data=>call('project.import_file',{data:data.toString('base64')}).id
try{
 const pid=importP(portable),sourceId=importP(src),a=e.store.load(pid).p,b=e.store.load(sourceId).p
 const strip=({projectId,...rest})=>rest
 for(const [id,asset] of Object.entries(b.assets))assert.deepEqual(strip(a.assets[id]),strip(asset))
 let locomotion=0,actions=0
 for(const [direction,view] of Object.entries(m.player.views)){
  const a0=a.assets[group[direction]]
  for(const [name,rows] of Object.entries(view)){
   const tag=name.replace(/^field-/,'');const clip=a0.clips.find(c=>c.tag===tag)
   assert.ok(clip&&rows.length===clip.order.length)
   if(name.startsWith('field-')){assert.ok(['down','right'].includes(direction));actions+=rows.length}
   else locomotion+=rows.length
   for(const [i,index] of clip.order.entries()){
    const frame=rows[i],source=e.store.render(a0,index)
    assert.deepEqual(decode(Buffer.from(g[frame.image])),source)
    assert.deepEqual(g[frame.image],p['assets/'+frame.image])
    assert.equal(frame.duration,a0.frames[index].duration);assert.equal(frame.event||null,a0.frames[index].event||null)
   }
  }
  for(const tag of ['field-dig','field-water'])assert.equal(Boolean(view[tag]),['down','right'].includes(direction))
 }
 assert.equal(locomotion,168);assert.equal(actions,30)
 assert.deepEqual(g['scene.json'],p['assets/scene.json'])
 assert.deepEqual(m.player.field.views,{down:{dig:[[8,3],[9,3],[10,3]],water:[[10,1],[11,1],[12,1],[13,1]]},right:{dig:[[11,3],[12,3],[13,3]],water:[[10,2],[11,2],[12,2],[13,2]]}})
 const scene=call('asset.inspect',{projectId:pid,assetId:fixture.sceneId}).asset.sceneStage
 const base={...scene,player:{...scene.player,field:undefined}}
 const old=unzipSync(Buffer.from(call('scene.stage.export',{projectId:pid,scene:base,target:'godot'}).data,'base64'))
 for(const k of ['atlas.png','map.json','tileset.json','terrain.png','preview.png',...m.props.map(x=>x.image)])assert.deepEqual(old[k],g[k])
 assert.ok(!parse(old,'scene.json').player.field)
 // Actual legacy Run scene and previous three/native front carry packages
 // retain exact old runtime source and full saved package bytes.
 const oldRun=unzipSync(fs.readFileSync(new URL('../character-native-action-pro/qa/run-scene/godot.zip',import.meta.url)))
 assert.deepEqual(old['scene-main.gd'],oldRun['scene-main.gd'])
 const legacy=[]
 for(const [sub,file] of [['character-scene-carry-pro','scene-carry.spriteforge'],['character-scene-directional-carry-pro','scene-directional-carry.spriteforge']]){
  const folder=new URL('../'+sub+'/evidence/',import.meta.url),source=fs.readFileSync(new URL(file,folder)),proof=JSON.parse(fs.readFileSync(new URL('fixture-proof.json',folder))),id=importP(source)
  assert.equal(sha(source),proof.portableHash)
  const known=proof.godotZipHash?{godot:proof.godotZipHash,phaser:proof.phaserZipHash}:{godot:'8d2be2d3ba971a3ce76f45468d696dde9f92be0b307bddffefe05e42c9e55e5c',phaser:'40789ba74f5848dfc0d4872dc83cdc606a5eb046f6312f592c0d4d8e40db9fb4'}
  for(const target of ['godot','phaser']){const r=call('scene.stage.export',{projectId:id,assetId:proof.sceneId,target});assert.equal(sha(Buffer.from(r.data,'base64')),known[target]);legacy.push({scope:sub,target,exact:true})}
 }
 const rasters=Object.fromEntries(Object.entries(p).filter(([k])=>k.startsWith('assets/')).map(([k,b])=>[k.slice(7),b]))
 const run=(m,overrides={})=>scenePhaserProjectFiles({manifest:m,map:parse(g,'map.json'),tileset:parse(g,'tileset.json'),atlas:rasters['atlas.png'],props:{...rasters,...overrides},playerFrames:rasters})
 const rejected=[]
 for(const [name,mutate] of [
  ['wrong-mode',m=>m.player.field.mode='eight'],
  ['duplicate-cell',m=>m.player.field.cells.push([3,4])],
  ['grass-cell',m=>m.player.field.cells=[[0,0]]],
  ['transition-cell',m=>m.player.field.cells=[[2,3]]],
  ['prop-overlap-cell',m=>m.player.field.cells=[[4,4]]],
  ['duplicate-offset',m=>m.player.field.views.down.dig.push([8,3])],
  ['offset-outside-native-raster',m=>m.player.field.views.right.water[0]=[100,3]],
  ['wrong-event',m=>m.player.views.right['field-dig'][3].event='wrong_event'],
  ['extra-unsupported-facing',m=>m.player.views.left['field-water']=m.player.views.right['field-water']],
  ['wrong-image',m=>m.player.field.dugImage='missing.png'],
  ['field-and-carry',m=>m.player.carry={propIndex:0,carrySpeed:8}],
 ]){
  const bad=structuredClone(m);mutate(bad);assert.throws(()=>run(bad));rejected.push(name)
 }
 const badBorder=decode(Buffer.from(rasters['field-dug.png']));badBorder.data[0]^=255
 assert.throws(()=>run(m,{'field-dug.png':png(badBorder)}));rejected.push('changed-four-pixel-perimeter')
 const sourceTile=decode(fs.readFileSync(join(out,'field-bare.png')));assert.deepEqual([sourceTile.w,sourceTile.h],[32,32])
 assert.equal(sha(sourceTile.data),fixture.fieldArtHashes.base)
 assert.equal(sha(decode(Buffer.from(g['field-dug.png'])).data),fixture.fieldArtHashes.dug)
 assert.equal(sha(decode(Buffer.from(g['field-wet.png'])).data),fixture.fieldArtHashes.wet)
 fs.writeFileSync(join(out,'independent-fixture-proof.json'),JSON.stringify({sourceAssetsExact:Object.keys(b.assets).length,locomotionFrames:locomotion,fieldActionFrames:actions,allFramePixelsDurationEventExact:true,sourceContactOffsets:m.player.field.views,originalMapAtlasPropsExact:true,legacyCarryPackages:legacy,legacyRunCodeExact:true,invalidManifestRejected:rejected,portableHash:fixture.portableHash},null,2))
 console.log('PASS independent actual native field fixture, 198 exact frames, 12 negative manifests, legacy front/three carry exact')
}finally{e.store.db.close()}
