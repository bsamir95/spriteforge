import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
const dir=resolve(process.argv[2]??'sample/asset-production-pro/pilot10-quiet-materials')
const out=resolve(process.argv[3]??'output/pilot10-path')
const recipe=JSON.parse(await readFile(join(dir,'route.json'),'utf8'))
const art=JSON.parse(await readFile(join(dir,'quiet-material-proof.json'),'utf8'))
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const bytes=s=>Buffer.from(s,'base64'),hash=b=>createHash('sha256').update(b).digest('hex')
try{
 const projectId=(await app.call('project.create',{name:'Quiet woodland path · native curves'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args})
 const go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{name:'Quiet woodland',palette:art.palette,locked:true,pixelScale:1,tileSize:32,worldScale:32}})
 const ids={},original={}
 for(const [role,stem] of [['foreground','quiet-track'],['background','quiet-meadow']]){
  ids[role]=[]
  for(const variant of ['a','b','c']){
   const name=stem+'-'+variant,archive=await readFile(join(dir,name+'.sfasset.zip'))
   const pre=await run('editable_asset.preview',{data:archive.toString('base64')})
   assert.deepEqual(bytes(pre.result.data),await readFile(join(dir,name+'.png')))
   const {assetId}=await go('editable_asset.restore',{data:archive.toString('base64'),fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
   ids[role].push(assetId);original[assetId]=pre.result.data
  }
 }
 const baseTiles={foregroundAssetId:ids.foreground[0],backgroundAssetId:ids.background[0],foregroundVariantAssetIds:ids.foreground.slice(1),backgroundVariantAssetIds:ids.background.slice(1)}
 const args={recipe,baseTiles}
 const before=(await run('workspace.inspect')).version
 const preview=await run('terrain.path.preview',args)
 assert.equal(preview.version,before)
 assert.equal((await run('workspace.inspect')).version,before)
 assert.equal((await go('terrain.path.preview',args)).data,preview.result.data)
 const saved=await run('terrain.path.save',{...args,name:'Quiet woodland · curved path'})
 assert.equal(saved.version,before+1)
 const pathId=saved.result.assetId??saved.result.asset?.id
 assert.ok(pathId)
 assert.equal((await go('render.preview',{assetId:pathId})).data,preview.result.data)
 const savedReplay=await go('terrain.path.preview',{assetId:pathId})
 assert.equal(savedReplay.data,preview.result.data)
 const archive=await go('terrain.path.export',{assetId:pathId})
 const zip=bytes(archive.data)
 const files=unzipSync(zip)
 const pathMeta=JSON.parse(Buffer.from(files['path.json']))
 assert.deepEqual(Buffer.from(files['composite.png']),bytes(preview.result.data))
 const g=decode(Buffer.from(files['ground.png'])),p=decode(Buffer.from(files['path.png'])),c=decode(Buffer.from(files['composite.png']))
 assert.deepEqual([g.w,g.h,p.w,p.h,c.w,c.h],[recipe.width,recipe.height,recipe.width,recipe.height,recipe.width,recipe.height])
 let painted=0
 for(let i=0;i<c.data.length;i+=4){
   assert.equal(g.data[i+3],255);assert.ok([0,255].includes(p.data[i+3]))
   if(p.data[i+3])painted++
   assert.equal(c.data.readUInt32BE(i),(p.data[i+3]?p:g).data.readUInt32BE(i))
 }
 assert.ok(painted>0&&painted<g.w*g.h)
 await go('history.undo')
 await assert.rejects(go('render.preview',{assetId:pathId}))
 await go('history.redo')
 assert.equal((await go('render.preview',{assetId:pathId})).data,preview.result.data)
 // Move a geometry control point on a new copy; no source or previous art changes.
 const revised=structuredClone(recipe);revised.paths[0][2].y-=18
 const changed=await go('terrain.path.preview',{assetId:pathId,recipe:revised})
 assert.notEqual(changed.data,preview.result.data)
 const copy=await go('terrain.path.save',{assetId:pathId,recipe:revised,name:'Quiet woodland · alternative curve'})
 const copyId=copy.assetId??copy.asset?.id
 assert.notEqual(copyId,pathId)
 assert.equal((await go('render.preview',{assetId:copyId})).data,changed.data)
 assert.equal((await go('render.preview',{assetId:pathId})).data,preview.result.data)
 for(const [id,expected]of Object.entries(original))assert.equal((await go('render.preview',{assetId:id})).data,expected)
 const portable=await go('project.export_file')
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('terrain.path.preview',{projectId:reopened,assetId:pathId})).result.data,preview.result.data)
 assert.equal((await app.call('render.preview',{projectId:reopened,assetId:copyId})).result.data,changed.data)
 for(const name of ['composite.png','ground.png','path.png','path.json'])await writeFile(join(out,name),files[name])
 await writeFile(join(out,'quiet-woodland-path.zip'),zip)
 await writeFile(join(out,'quiet-woodland.spriteforge'),bytes(portable.data))
 await writeFile(join(out,'changed-route.png'),bytes(changed.data))
 // Previously authored desert material family: identical geometry and alpha,
 // genuinely different original material pixels. No forest-specific rule.
 const desertId=(await app.call('project.create',{name:'Secondary sandstone curve proof'})).result.id
 const samples=resolve('sample/asset-production-pro'),load=async p=>(await readFile(join(samples,p))).toString('base64')
 const desertTiles={foregroundPng:await load('pilot7-terrain/desert-flagstone.png'),
  backgroundPng:await load('pilot7-terrain/desert-sand.png'),
  foregroundVariantPngs:await Promise.all(['b','c'].map(k=>load('pilot8-terrain-variants/desert-flagstone-'+k+'.png'))),
  backgroundVariantPngs:await Promise.all(['ripple-b','ripple-c','quiet-d'].map(k=>load('pilot8-terrain-variants/desert-sand-'+k+'.png')))}
 const otherArgs={projectId:desertId,recipe,baseTiles:desertTiles}
 const other=(await app.call('terrain.path.preview',otherArgs)).result
 const otherPack=(await app.call('terrain.path.export',otherArgs)).result
 const otherFiles=unzipSync(bytes(otherPack.data))
 assert.notEqual(other.data,preview.result.data)
 assert.deepEqual(Buffer.from(otherFiles['composite.png']),bytes(other.data))
 const otherPath=decode(Buffer.from(otherFiles['path.png']))
 for(let i=3;i<p.data.length;i+=4)assert.equal(otherPath.data[i],p.data[i],'Material selection must not change path coverage')
 await writeFile(join(out,'desert-path.png'),bytes(other.data))
 await writeFile(join(out,'desert-path.zip'),bytes(otherPack.data))
 const report={recipe,pathId,copyId,sourceCount:Object.keys(original).length,visiblePathPixels:painted,rgbaPixels:c.w*c.h,renderHash:hash(bytes(preview.result.data)),validation:preview.result.validation,portableReopenExact:true,sourceArtworkUnchanged:true,geometryCopyExact:true,zipCompositeExact:true,oneUndo:true,
  secondaryDesert:{renderHash:hash(bytes(other.data)),validation:other.validation,identicalPathAlpha:true}}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
}finally{app.close()}
