import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {zipSync} from 'fflate'
import {studio} from '../../../sdk.js'
const root=resolve('sample/asset-production-pro'),out=resolve(process.argv[2]??'output/pilot13-unified-kit')
const ext=join(root,'pilot13-buildings-extended'),first=join(root,'pilot13-buildings')
const guide=JSON.parse(await readFile(join(ext,'native-module-registration.json'),'utf8'))
await mkdir(out,{recursive:true});const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const kind=role=>'village-'+(role==='detail'?'detail':role)
const link=(name,point,accepts)=>({name,point,accepts})
// Known artist-defined compatible geometry, no semantic guessing. Other
// modules register their category and manual artist anchor; sockets can be
// authored later rather than incorrectly asserting a compatible joint.
const verified={
 'wall-plaster':[link('entry',[58,94],['village-door']),link('windows',[34,72],['village-window']),link('eaves',[64,47],['village-roof'])],
 'door-cottage':[link('base',[58,94],['village-wall'])],
 'door-shop':[link('base',[66,94],['village-wall'])],
 'windows-paired':[link('mount',[34,72],['village-wall'])],
 'roof-gable':[link('base',[64,47],['village-wall']),link('chimney',[95,27],['village-detail'])],
 'chimney-detail':[link('base',[95,27],['village-roof'])]
}
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(ext,'extended-modules.spriteforge'))).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const ver=async()=>(await run('workspace.inspect')).version
 // Harmonize metadata to the established terrain world grid on this independent
 // kit copy. Actual native module artwork and all dimensions remain byte-exact.
 await go('style.update',{patch:{name:'Hawthorn modular kit',primary:'Detailed pixel art',atmosphere:'Cozy rustic village',tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',lighting:'Upper left',shadow:'Lower right'}})
 const originals=new Map()
 for(const descriptor of guide.descriptors){
  const a=(await go('asset.inspect',{assetId:descriptor.assetId})).asset
  const picture=await go('render.preview',{assetId:a.id});originals.set(a.id,picture.data)
  await go('asset.update',{assetId:a.id,patch:{worldScale:32,pixelScale:1,tileSize:32,perspective:'Three-quarter'}})
  const definition={kind:kind(descriptor.role),sockets:verified[descriptor.slug]??[]}
  await go('modular_component.register',{assetId:a.id,definition,expectedVersion:await ver()})
  assert.equal((await go('render.preview',{assetId:a.id})).data,picture.data)
 }
 const sourceOnly=await go('project.export_file');await writeFile(join(out,'hawthorn-unified-modules.spriteforge'),bytes(sourceOnly.data))
 const files={},rows=[]
 for(const [i,b] of guide.builds.entries()){
  const r=await run('modular_assembly.preview',{recipe:b.recipe,expectedVersion:await ver()})
  const expected=await readFile(join(i<3?first:ext,'composition-'+i+'.png'))
  assert.deepEqual(bytes(r.result.data),expected)
  const saved=await go('modular_assembly.apply',{recipe:b.recipe,fingerprint:r.result.fingerprint,expectedVersion:r.version})
  const a=(await go('asset.inspect',{assetId:saved.assetId})).asset
  assert.equal(a.worldScale,32);assert.equal(a.pixelScale,1);assert.equal(a.perspective,'Three-quarter')
  const png=await go('export.asset',{assetId:a.id,format:'png',scale:1}),meta=await go('export.asset',{assetId:a.id,format:'json',scale:1})
  assert.deepEqual(bytes(png.data),expected);const m=JSON.parse(bytes(meta.data));assert.deepEqual(m.pivot,a.pivot);assert.deepEqual(m.collision,b.recipe.collision)
  const slug=b.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');files[slug+'.png']=bytes(png.data);files[slug+'.json']=bytes(meta.data)
  rows.push({name:b.name,slug,assetId:a.id,recipe:r.result.recipe,dimensions:[a.width,a.height],layerCount:a.layers.length,sha256:sha(expected),pivot:a.pivot,collision:a.collision})
 }
 // Reusable same-project typed cottage recipe with independently registered joints.
 const cottage=rows[0].recipe,slugById=new Map(guide.descriptors.map(d=>[d.assetId,d.slug])),index=Object.fromEntries(cottage.parts.map((p,i)=>[slugById.get(p.sourceAssetId),i]))
 const attach={
  'door-cottage':{parentPart:index['wall-plaster'],parentSocket:'entry',socket:'base'},
  'windows-paired':{parentPart:index['wall-plaster'],parentSocket:'windows',socket:'mount'},
  'roof-gable':{parentPart:index['wall-plaster'],parentSocket:'eaves',socket:'base'},
  'chimney-detail':{parentPart:index['roof-gable'],parentSocket:'chimney',socket:'base'}
 }
 const typed={...cottage,parts:cottage.parts.map(({x,y,sourceAnchor,...p})=>attach[slugById.get(p.sourceAssetId)]?{...p,attachment:attach[slugById.get(p.sourceAssetId)]}:{...p,x,y,sourceAnchor})}
 const attached=await go('modular_assembly.preview',{recipe:typed,expectedVersion:await ver()});assert.equal(sha(bytes(attached.data)),rows[0].sha256)
 const kit=await go('project.export_file');await writeFile(join(out,'hawthorn-unified-six-buildings.spriteforge'),bytes(kit.data))
 const reopened=(await app.call('project.import_file',{data:kit.data})).result.id
 for(const b of rows){const replay=(await app.call('modular_assembly.preview',{projectId:reopened,expectedVersion:(await app.call('workspace.inspect',{projectId:reopened})).version,recipe:b.recipe})).result;assert.equal(sha(bytes(replay.data)),b.sha256)}
 for(const [id,data] of originals)assert.equal((await go('render.preview',{assetId:id})).data,data)
 const report={moduleCount:guide.descriptors.length,registeredCategories:guide.descriptors.length,typedModules:Object.keys(verified).length,typedCottage:typed,allSix:rows,sourcePixelsUnchanged:true,styleMetadataNormalized:true,portableRecipeReplay:true}
 await writeFile(join(out,'unified-kit-proof.json'),JSON.stringify(report,null,2)+'\n');files['kit-manifest.json']=Buffer.from(JSON.stringify({assets:rows.map(({slug,name,dimensions,layerCount,sha256,pivot,collision})=>({slug,name,dimensions,layerCount,sha256,pivot,collision,image:slug+'.png',metadata:slug+'.json'}))},null,2))
 await writeFile(join(out,'hawthorn-game-ready-png-json.zip'),zipSync(files))
 console.log('25 registered native modules, six exact game-ready PNG+JSON exports, same project editable kit, typed cottage socket replay, portable six recipe replay.')
}finally{app.close()}
