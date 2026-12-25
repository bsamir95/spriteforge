import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
import {decode,bitmap,blit} from '../../core/raster.js'
import {measureReferencePalette} from '../../core/reference-style-fit.js'
const hash=b=>createHash('sha256').update(b).digest('hex'),bytes=x=>Buffer.from(x,'base64')
const recipe=JSON.parse(await readFile('scripts/style-dna-pack/pilot-recipe.json','utf8'))
const out=resolve(process.argv[2]??'sample/style-dna-pack/terrain-comparison')
const src=await readFile(recipe.source);assert.equal(hash(src),recipe.sourceSha256)
const app=studio({database:':memory:'})
try {
 const projectId=(await app.call('project.import_file',{data:src.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const first=await run('workspace.inspect'),style=(await go('style.get')).style
 const scene=await go('scene.stage.preview',{assetId:recipe.sceneId});assert.equal(hash(bytes(scene.data)),recipe.sceneSha256)
 const map=(await go('asset.inspect',{assetId:scene.scene.mapId})).asset,atlas=(await go('asset.inspect',{assetId:map.atlasId})).asset
 const old=await go('tileset.preview',{assetId:map.id})
 const input={materialPair:'grass-soil-organic',preset:'project',system:'blob47',edgeStyle:'rounded',seed:atlas.tileset.seed,grid:map.grid}
 const neu=await go('tileset.preview',input),repeat=await go('tileset.preview',input)
 assert.deepEqual(neu,repeat)
 const lockedRecipe=structuredClone(neu.tileset.recipe);lockedRecipe.profile.locked=true
 const locked=await go('tileset.preview',{recipe:lockedRecipe,grid:map.grid})
 assert.deepEqual(locked.tileset.lookup,old.tileset.lookup)
 assert.deepEqual(locked.map.cells,old.map.cells)
 assert.equal(locked.validation.combinations,256);assert.equal(locked.validation.unique,47)
 assert.equal(locked.validation.seams,0);assert.equal(locked.validation.variants.seams,0)
 assert.deepEqual(decode(bytes(old.data)),decode(bytes((await go('render.preview',{assetId:map.id})).data)))
 assert.deepEqual(old.tileset.lookup,neu.tileset.lookup)
 assert.deepEqual(old.map.cells,neu.map.cells)
 for(const r of [old,neu]){
  assert.equal(r.validation.combinations,256);assert.equal(r.validation.unique,47);assert.equal(r.validation.seams,0);assert.equal(r.validation.variants.seams,0);assert.deepEqual(r.validation.empty,[])
 }
 assert.equal(old.validation.status,'Passed')
 assert.equal(neu.validation.status,'Failed');assert.ok(neu.validation.errors.includes('Atlas exceeds the pilot palette'))
 assert.equal(old.tileset.recipe.profile.materials.soil,undefined)
 assert.deepEqual(neu.tileset.recipe.profile.materials.soil,style.materials.soil.map(x=>x.toLowerCase()))
 const metric=(data)=>{const b=decode(bytes(data));return {size:[b.w,b.h],sha256:hash(bytes(data)),palette:measureReferencePalette(b,style.palette).palette}}
 const oldMap=decode(bytes(old.data)),newMap=decode(bytes(neu.data)),board=bitmap(oldMap.w*3+16,oldMap.h)
 blit(board,oldMap,0,0);blit(board,newMap,oldMap.w+8,0);blit(board,decode(bytes(locked.data)),oldMap.w*2+16,0)
 const final=await run('workspace.inspect')
 assert.equal(final.version,first.version);assert.deepEqual(final.result,first.result)
 assert.equal(hash(bytes((await go('scene.stage.preview',{assetId:recipe.sceneId})).data)),recipe.sceneSha256)
 const report={sourceSha256:recipe.sourceSha256,sceneSha256:recipe.sceneSha256,seed:input.seed,grid:map.grid,profile:style.name,locked:style.locked,
  baseline:{recipe:old.tileset.recipe,validation:old.validation,map:metric(old.data),expandedAtlas:metric(old.atlasData)},
  candidate:{recipe:neu.tileset.recipe,validation:neu.validation,map:metric(neu.data),expandedAtlas:metric(neu.atlasData)},lockedOptInCandidate:{recipe:locked.tileset.recipe,validation:locked.validation,map:metric(locked.data),expandedAtlas:metric(locked.atlasData),usesActualProfilePalette:true,projectStyleLockChanged:false},
  sameTileLookup:true,sameMapTileIds:true,seedReplayExact:true,projectUnchanged:true,
  conclusion:'New texture candidate; palette membership improves but built-in validation fails. Not migration or production ready. No write/export/runtime execution.'}
 await mkdir(out,{recursive:true});await Promise.all([writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n'),writeFile(join(out,'comparison-native.png'),PNG.sync.write({width:board.w,height:board.h,data:board.data},{filterType:-1,deflateLevel:9})),writeFile(join(out,'rev7-map.png'),bytes(old.data)),writeFile(join(out,'rev9-map.png'),bytes(neu.data)),writeFile(join(out,'rev9-locked-map.png'),bytes(locked.data))])
 console.log(JSON.stringify({before:report.baseline.map.palette.membershipRatio,after:report.candidate.map.palette.membershipRatio,validation:neu.validation,lockedCandidate:report.lockedOptInCandidate.map.palette.membershipRatio,lockedValidation:locked.validation,projectUnchanged:true}))
}finally{app.close()}
