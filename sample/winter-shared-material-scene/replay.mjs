// Optional shared winter MATERIAL scene: reuse exact historical terrain and authored assets, not a generator.
// Args: original historical winter scene project, reviewed oak sfasset archive, output directory.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode,png,bitmap,blit,resize} from '../../core/raster.js'
const [baseInput,oakInput,outArg]=process.argv.slice(2)
assert.ok(baseInput&&oakInput&&outArg,'historical winter portable, reviewed snow oak sfasset ZIP, output')
const out=resolve(outArg),fromHere=p=>new URL(p,import.meta.url)
mkdirSync(out,{recursive:true})
const oldBytes=readFileSync(baseInput),oakBytes=readFileSync(oakInput)
const weatherFile=fromHere('../building-weather-depth/proof/hearthstone-weather.spriteforge'),weatherBytes=readFileSync(weatherFile)
const weatherProof=JSON.parse(readFileSync(fromHere('../building-weather-depth/proof/proof.json')))
const houseContext=JSON.parse(readFileSync(fromHere('../building-weather-depth/proof/scene-export-proof.json'))).states.find(s=>s.state==='snow').house
const historicalPng=readFileSync(fromHere('../release-06-winter-pilot/proof/winter-scene-native.png'))
const app=studio({database:':memory:'}),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64')
const put=(name,value)=>writeFileSync(join(out,name),value)
try{
 const imported=(await app.call('project.import_file',{data:oldBytes.toString('base64')})).result.id
 const housePid=(await app.call('project.import_file',{data:weatherBytes.toString('base64')})).result.id
 const go=(t,o={})=>app.call(t,{projectId:imported,...o}).then(r=>r.result)
 const project=(await go('workspace.inspect'))
 const old=project.assets.find(a=>a.name==='Winter Hearth village')
 assert.ok(old,'historical complete scene is required, not local terrain draft')
 const oldAsset=(await go('asset.inspect',{assetId:old.id})).asset,scene=structuredClone(oldAsset.sceneStage)
 const dry=bytes(await go('scene.stage.preview',{assetId:old.id}))
 assert.deepEqual(decode(dry),decode(historicalPng),'fresh historical scene pixel identity')
 const oldTerrain=bytes(await go('render.preview',{assetId:scene.mapId}))
 const restore=async(data)=>{
   const review=await go('editable_asset.preview',{data})
   const version=(await app.call('workspace.inspect',{projectId:imported})).version
   return (await app.call('editable_asset.restore',{projectId:imported,data,fingerprint:review.fingerprint,expectedVersion:version})).result.assetId
 }
 const houseArchive=(await app.call('editable_asset.export',{projectId:housePid,assetId:weatherProof.snowId})).result.data
 const houseId=await restore(houseArchive),oakId=await restore(oakBytes.toString('base64'))
 const house=(await go('asset.inspect',{assetId:houseId})).asset,oak=(await go('asset.inspect',{assetId:oakId})).asset
 const housePng=bytes(await go('render.preview',{assetId:houseId})),oakPng=bytes(await go('render.preview',{assetId:oakId}))
 assert.equal(sha(housePng),weatherProof.snowHash)
 assert.equal(sha(decode(oakPng).data),'91db6834606d2543ef3d9b023ed9a6003f99af14a286eb76b7d9d6fa551f05e1')
 assert.deepEqual([house.width,house.height,house.pixelScale],[96,96,1])
 assert.deepEqual([oak.width,oak.height,oak.pixelScale],[76,82,1])
 const oldProfile=(await go('style.get')).style
 const snowRamp=['#536b73','#65858f','#829fa8','#88a8af','#b1cbd0','#d5e3e2','#f0f1e6']
 const palette=[...new Set([...oldProfile.palette,...snowRamp])]
 await go('style.update',{patch:{palette,locked:false,name:'Winter Hearth · shared snow material candidate',notes:'Original winter scene with two editable candidate props; shared Northwind snow material ramp, unlocked style, no forced recolor or whole-map palette conformance claim.'}})
 const candidateProfile=(await go('style.get')).style
 assert.deepEqual(candidateProfile.palette,palette)
 const propAt=(x,y)=>scene.props.findIndex(p=>p.x===x&&p.y===y)
 const hi=propAt(352,146),oi=propAt(426,207)
 assert.ok(hi>=0&&oi>=0&&hi!==oi)
 // Replace only two deliberate placements, deriving explicit scene footprint from local asset collision and native anchor.
 function replacement(a,id,at,sceneAnchor){
  const anchor=sceneAnchor??[Math.round(a.anchor[0]*a.width),Math.round(a.anchor[1]*a.height)],c=a.collision
  assert.ok(c&&anchor.every(v=>Number.isInteger(v)))
  const {x,y}=at
  // Ordinary props have a maximum 64px footprint width. The original house's 66px
  // local collision is represented exactly by two touching even-width footprints.
  const widths=c.width>64?[32,c.width-32]:[c.width]
  let left=c.x
  const collisionFootprints=widths.map(width=>{const footprint={dx:left+width/2-anchor[0],dy:c.y+c.height/2-anchor[1],width,height:c.height};left+=width;return footprint})
  assert.ok(collisionFootprints.every(f=>f.width<=64&&Number.isInteger(f.dx)&&Number.isInteger(f.dy)))
  return {assetId:id,x,y,anchor,collisionFootprints}
 }
 const props=scene.props.map((v,i)=>i===hi?replacement(house,houseId,v,houseContext.anchor):i===oi?replacement(oak,oakId,v):v)
 const candidate={...scene,props}
 const saved=await go('scene.stage.save',{scene:candidate,name:'Winter Hearth · optional shared material house and oak'})
 const preview=bytes(await go('scene.stage.preview',{assetId:saved.assetId}))
 const oldAfter=bytes(await go('scene.stage.preview',{assetId:old.id}))
 assert.deepEqual(decode(oldAfter),decode(dry),'historical scene unmodified')
 assert.deepEqual((await go('asset.inspect',{assetId:old.id})).asset,oldAsset)
 assert.deepEqual(bytes(await go('render.preview',{assetId:scene.mapId})),oldTerrain)
 const savedScene=(await go('asset.inspect',{assetId:saved.assetId})).asset.sceneStage
 assert.deepEqual(savedScene,candidate)
 const a=decode(dry),b=decode(preview),board=bitmap(a.w*2,a.h)
 blit(board,a,0,0);blit(board,b,a.w,0)
 put('historical-native.png',dry);put('candidate-native.png',preview);put('historical-candidate-native.png',png(board));put('candidate-2x.png',png(resize(b,b.w*2,b.h*2)))
 const archive=bytes(await go('project.export_file',{assetIds:[old.id,saved.assetId]}))
 const reopened=(await app.call('project.import_file',{data:archive.toString('base64')})).result.id
 for(const [id,im] of [[old.id,dry],[saved.assetId,preview]])assert.deepEqual(decode(bytes((await app.call('scene.stage.preview',{projectId:reopened,assetId:id})).result)),decode(im))
 for(const [id,im] of [[houseId,housePng],[oakId,oakPng]])assert.deepEqual(decode(bytes((await app.call('render.preview',{projectId:reopened,assetId:id})).result)),decode(im))
 const g=unzipSync(bytes(await go('scene.stage.export',{assetId:saved.assetId,target:'godot'}))),p=unzipSync(bytes(await go('scene.stage.export',{assetId:saved.assetId,target:'phaser'})))
 for(const name of ['scene.json','atlas.png','map.json','tileset.json'])assert.deepEqual(g[name],p['assets/'+name])
 const manifest=JSON.parse(Buffer.from(g['scene.json']))
 for(const prop of manifest.props)assert.deepEqual(g[prop.image],p['assets/'+prop.image])
 assert.deepEqual(decode(Buffer.from(g[manifest.props[hi].image])),decode(housePng))
 assert.deepEqual(decode(Buffer.from(g[manifest.props[oi].image])),decode(oakPng))
 assert.deepEqual(readFileSync(baseInput),oldBytes);assert.deepEqual(readFileSync(oakInput),oakBytes);assert.deepEqual(readFileSync(weatherFile),weatherBytes)
 // Native palette counts are diagnostic, not a demand to recolor original historical assets.
 const colorsOutside=im=>{const colors=new Set();for(let j=0;j<im.data.length;j+=4)if(im.data[j+3])colors.add('#'+Buffer.from(im.data.subarray(j,j+3)).toString('hex'));return [...colors].filter(v=>!palette.includes(v)).sort()}
 put('combined-winter.spriteforge',archive)
 put('proof.json',JSON.stringify({scope:'optional native winter material scene; no player runtime claim; same historical terrain; two editable asset placements replaced only in candidate',sourceProjectSha256:sha(oldBytes),oakSourceSha256:sha(oakBytes),houseSourceSha256:sha(weatherBytes),sourceUnchanged:true,historicalNativeExact:true,oldSceneUnchanged:true,terrainUnchanged:true,unchangedOtherProps:props.length-2,replaced:[{house:props[hi]},{oak:props[oi]}],palette:{old:oldProfile.palette,seasonalRamp:snowRamp,unlockedCandidate:palette,houseOutside:colorsOutside(decode(housePng)),oakOutside:colorsOutside(decode(oakPng)),wholeSceneOutside:colorsOutside(b)},portableReopenExact:true,sdkEnginePackageParity:true,assetIds:{historical:old.id,candidate:saved.assetId,house:houseId,oak:oakId},hashes:{old:sha(dry),candidate:sha(preview),house:sha(housePng),oak:sha(oakPng)}},null,2)+'\n')
 console.log('PASS original winter native exact, two editable props, same terrain, two scene reopen and engine package parity')
}finally{app.close()}
