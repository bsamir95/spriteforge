import assert from 'node:assert/strict'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const output=resolve(process.argv[2]??'output/scene-path-overlay-browser')
const file=resolve(process.argv[3]??'sample/asset-production-pro/pilot10-quiet-materials/quiet-materials.spriteforge')
const bytes=await readFile(file), source=JSON.parse(bytes).project, assets=Object.values(source.assets)
const fg=assets.find(a=>a.name.startsWith('Quiet track')),bg=assets.find(a=>a.name.startsWith('Quiet meadow'))
assert.ok(fg&&bg)
const fgAlts=assets.filter(a=>a.name.startsWith('Quiet track')&&a.id!==fg.id),bgAlts=assets.filter(a=>a.name.startsWith('Quiet meadow')&&a.id!==bg.id)
const baseTiles={foregroundAssetId:fg.id,backgroundAssetId:bg.id,foregroundVariantAssetIds:fgAlts.map(a=>a.id),backgroundVariantAssetIds:bgAlts.map(a=>a.id)}
const recipe={width:320,height:192,edgeStrength:2,seed:97,paths:[[{x:0,y:150,width:24},{x:79,y:82,width:28},{x:162,y:94,width:29},{x:319,y:38,width:22}]]}
await mkdir(output,{recursive:true})
const server=await testServer()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(22000)
 const pending=(tool,p=page)=>p.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
 const response=async e=>{const r=await(await e).json();assert.ok(r.ok,r.error?.message);return r}
 const d=page.getByRole('dialog'),button=name=>d.getByRole('button',{name,exact:true})
 async function open(p=page,az=false){
  await p.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
  await p.getByRole('dialog').getByRole('button',{name:az?'Səhnə redaktoru':'Scene Editor',exact:true}).click()
  await p.getByRole('dialog').getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
 }
 await page.goto(server.url)
 await page.locator('#project').click();await page.getByRole('button',{name:'Open editable project',exact:true}).click()
 await d.getByLabel('Spriteforge project file').setInputFiles({name:'Quiet materials.spriteforge',mimeType:'application/json',buffer:bytes})
 const imported=pending('project.import_file');await button('Open project').click()
 const pid=(await response(imported)).result.id;await d.waitFor({state:'hidden'})
 await page.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,pid)
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId:pid,...args}}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const map=(await call('tileset.save',{name:'Native 320×192 scene field',grid:Array(6).fill('0000000000'),baseTiles})).result
 const wrongMap=(await call('tileset.save',{name:'Native 256×192 field',grid:Array(6).fill('00000000'),baseTiles})).result
 const path=(await call('terrain.path.save',{name:'Native 320×192 path',recipe,baseTiles})).result
 const smaller=(await call('terrain.path.save',{name:'Wrong size path',recipe:{...recipe,width:256,paths:[[{x:0,y:150,width:24},{x:79,y:82,width:28},{x:162,y:94,width:29},{x:255,y:38,width:22}]]},baseTiles})).result
 const layer=path.asset.layers.find(l=>l.name==='Continuous path');assert.ok(layer)
 const ground=path.asset.layers.find(l=>l.name==='Ground field');assert.ok(ground)
 const overlay={assetId:path.assetId,layerId:layer.id}
 const baseline=(await call('workspace.inspect')).version
 const rootBefore=(await call('render.preview',{assetId:map.assetId})).result.data
 const sourceBefore=(await call('render.preview',{assetId:path.assetId})).result.data
 await page.reload();await page.waitForFunction(async version=>(await import('/app.js')).s.version===version,baseline)
 await open()
 const select=d.locator('[name=stageMap]')
 const overlaySelect=d.locator('[name=stagePathAsset]'),layerSelect=d.locator('[name=stagePathLayer]')
 const capture=async(tool,fn)=>{const p=pending(tool);await fn();const r=await response(p);return r.result}
 const ready=()=>d.getByText('Scene preview ready.',{exact:true}).waitFor()
 if(await select.inputValue()!==map.assetId){await capture('scene.stage.preview',()=>select.selectOption(map.assetId));await ready()}
 await d.getByText('Continuous path overlay',{exact:true}).click()
 assert.ok(await overlaySelect.locator('option[value="'+path.assetId+'"]').count())
 assert.equal(await overlaySelect.locator('option[value="'+smaller.assetId+'"]').count(),0,'Wrong dimensions not selectable')
 const baselinePreview=await d.locator('#stage-board img').getAttribute('src')
 const chosen=await capture('scene.stage.preview',()=>overlaySelect.selectOption(path.assetId));await ready()
 assert.deepEqual(chosen.scene.pathOverlay,overlay)
 assert.equal(await layerSelect.inputValue(),layer.id);assert.equal(await layerSelect.locator('option[value="'+ground.id+'"]').count(),0)
 assert.notEqual(await d.locator('#stage-board img').getAttribute('src'),baselinePreview)
 assert.deepEqual(chosen.scene.blocked,[]);assert.deepEqual(chosen.scene.props,[])
 assert.equal((await call('workspace.inspect')).version,baseline)
 await d.locator('#stage-path-overlay').evaluate(el=>el.scrollIntoView({block:'start'}))
 assert.equal(await d.locator('#stage-path-mini').getAttribute('src'),'data:image/png;base64,'+chosen.data)
 await page.screenshot({path:join(output,'scene-overlay-desktop.png')})
 await writeFile(join(output,'scene-overlay-native.png'),Buffer.from(chosen.data,'base64'))
 await d.locator('#stage-board').evaluate(el=>el.scrollIntoView({block:'center'}))
 await page.screenshot({path:join(output,'scene-overlay-board.png')})
 // Export real packages from accepted draft without project mutation.
 let godotOverlay
 for(const [name,key] of [['Godot','Download Godot scene ZIP'],['Phaser','Download Phaser scene ZIP']]){
  const [download]=await Promise.all([page.waitForEvent('download'),button(key).click()])
  const zipped=await readFile(await download.path());const files=unzipSync(zipped)
  const prefix=name==='Phaser'?'assets/':'',raster=files[prefix+'path-overlay.png']
  assert.ok(raster?.length)
  const manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']))
  assert.deepEqual([manifest.pathOverlay.width,manifest.pathOverlay.height],[320,192]);assert.equal(manifest.pathOverlay.sha256,createHash('sha256').update(raster).digest('hex'))
  if(name==='Godot'){assert.equal(Buffer.from(files['preview.png']).toString('base64'),chosen.data);godotOverlay=Buffer.from(raster)}
  else assert.deepEqual(Buffer.from(raster),godotOverlay)
  await writeFile(join(output,'scene-overlay-'+name.toLowerCase()+'.zip'),zipped)
 }
 assert.equal((await call('workspace.inspect')).version,baseline)
 // Hidden source layer is still linked but contributes absolutely no pixels.
 await call('layer.update',{assetId:path.assetId,layerId:layer.id,patch:{visible:false}})
 await d.getByText('Selected path layer is hidden in its source asset. No path pixels will appear.',{exact:true}).waitFor()
 await ready()
 assert.equal(await d.locator('#stage-board img').getAttribute('src'),baselinePreview)
 assert.equal(await overlaySelect.inputValue(),path.assetId)
 await call('layer.update',{assetId:path.assetId,layerId:layer.id,patch:{visible:true}})
 await d.getByText('Native size: 320 × 192 px. The selected layer follows source edits.',{exact:true}).waitFor()
 await ready();assert.equal(await d.locator('#stage-board img').getAttribute('src'),'data:image/png;base64,'+chosen.data)
 const modified=pending('scene.stage.preview')
 await call('draw.stroke',{assetId:path.assetId,layerId:layer.id,kind:'rectangle',filled:true,color:source.style.palette.at(-1),points:[[10,12],[13,15]]})
 const changedPreview=await response(modified);await ready();assert.ok(changedPreview.result.data!==chosen.data,'Edited raster must change the live scene')
 const revert=pending('scene.stage.preview');await call('history.undo');const reverted=await response(revert);await ready();assert.equal(reverted.result.data,chosen.data)
 await d.locator('[name=stageName]').fill('Native path scene')
 const saved=await capture('scene.stage.save',()=>button('Save scene').click())
 await d.getByText('Scene saved to Asset Library.',{exact:true}).waitFor()
 assert.deepEqual(saved.scene.pathOverlay,overlay)
 const stored=await call('scene.stage.preview',{assetId:saved.assetId});assert.equal(stored.result.data,chosen.data)
 assert.deepEqual(stored.result.scene.pathOverlay,overlay)
 await button('Close').click();await open()
 await d.locator('[name=stageSaved]').selectOption(saved.assetId)
 const reopened=await capture('scene.stage.preview',()=>button('Open saved scene').click())
 await ready();assert.deepEqual(reopened.scene.pathOverlay,overlay)
 assert.equal(await overlaySelect.inputValue(),path.assetId);assert.equal(await layerSelect.inputValue(),layer.id)
 const removed=await capture('scene.stage.preview',()=>overlaySelect.selectOption(''));await ready()
 assert.equal(removed.scene.pathOverlay,undefined);assert.equal(removed.data,baselinePreview.split(',')[1])
 const update=await capture('scene.stage.save',()=>button('Save scene').click())
 await d.getByText('Saved changes to this scene.',{exact:true}).waitFor()
 assert.equal(update.assetId,saved.assetId)
 await button('Close').click()
 const undo=pending('history.undo');await page.locator('[data-do=undo]').click();await response(undo)
 const restored=(await call('scene.stage.preview',{assetId:saved.assetId})).result
 assert.deepEqual(restored.scene.pathOverlay,overlay);assert.equal(restored.data,chosen.data)
 assert.equal((await call('render.preview',{assetId:map.assetId})).result.data,rootBefore)
 assert.equal((await call('render.preview',{assetId:path.assetId})).result.data,sourceBefore)
 await open()
 if(await select.inputValue()!==wrongMap.assetId){await capture('scene.stage.preview',()=>select.selectOption(wrongMap.assetId));await ready()}
 const details=d.locator('#stage-path-overlay');if(!await details.evaluate(el=>el.open))await details.locator('summary').click()
 assert.equal(await overlaySelect.locator('option[value="'+path.assetId+'"]').count(),0)
 assert.ok(await overlaySelect.locator('option[value="'+smaller.assetId+'"]').count())
 assert.deepEqual(errors,[])
 // AZ390 actual selected saved scene, controls change path selection, then restored by explicit source selection.
 const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 const me=[];mobile.on('pageerror',e=>me.push(e.message))
 await mobile.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await mobile.goto(server.url+'/?project='+pid+'&asset='+saved.assetId)
 await open(mobile,true)
 const md=mobile.getByRole('dialog'),ms=md.locator('[name=stageSaved]')
 await ms.selectOption(saved.assetId)
 let pp=pending('scene.stage.preview',mobile)
 await md.locator('[data-stage=open]').click();let mr=await response(pp)
 assert.deepEqual(mr.result.scene.pathOverlay,overlay)
 const mos=md.locator('[name=stagePathAsset]')
 assert.equal(await mos.inputValue(),path.assetId)
 await md.locator('#stage-path-overlay').evaluate(el=>el.scrollIntoView({block:'start'}))
 await mobile.screenshot({path:join(output,'scene-overlay-az390.png')})
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(me,[])
 await writeFile(join(output,'report.json'),JSON.stringify({nativeDimensions:true,wrongSizeExcluded:true,realPreview:true,overlayMetadata:true,hiddenLayerNoPixels:true,sourceRasterLiveEdit:true,saveReopen:true,removeUndo:true,mapAndSourceUnchanged:true,godotAndPhaserPackages:true,az390Controls:true,errors},null,2))
 console.log('Scene path overlay Chromium: exact native selector, live visibility, preview, ZIP, save/reopen/remove/Undo, AZ390 passed')
}finally{await browser?.close();await server.stop()}
