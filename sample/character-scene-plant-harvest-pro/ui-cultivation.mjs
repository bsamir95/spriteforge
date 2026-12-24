import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
const [file,outArg]=process.argv.slice(2);assert.ok(file&&outArg)
const out=resolve(outArg);await mkdir(out,{recursive:true})
const source=await readFile(file),archive=JSON.parse(source)
const saved=Object.values(archive.project.assets).find(a=>a.sceneStage?.player?.field?.cultivation)
assert.ok(saved);const config=saved.sceneStage.player.field,expectedMode=config.mode,cult=config.cultivation;assert.equal(expectedMode,'down-left-right');assert.ok(cult)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
  try{
   const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
   const projectId=(await call('project.import_file',{data:source.toString('base64')})).result.id,go=(tool,args={})=>call(tool,{projectId,...args})
   const before=(await go('asset.inspect',{assetId:saved.sceneStage.player.assetId})).result.asset
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url+'/?project='+projectId+'&asset='+saved.id)
   await page.locator('#project').waitFor();await page.waitForFunction(async([pid,id])=>{const a=await import('/app.js');return a.s.projectId===pid&&a.s.id===id&&a.asset()?.id===id},[projectId,saved.id])
   const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k),d=page.getByRole('dialog'),b=async(k,scope=d)=>scope.getByRole('button',{name:await t(k),exact:true})
   const ready=async()=>d.getByText(await t('Scene preview ready.'),{exact:true}).waitFor()
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);return {j,args:res.request().postDataJSON().args}}
   await(await b('Environment',page)).click();await(await b('Scene Editor')).click();await ready()
   let p=pending('scene.stage.preview');await d.locator('[name=stageSaved]').selectOption(saved.id);await(await b('Open saved scene')).click();await done(p);await ready()
   const details=d.locator('#stage-field-control'),mode=d.locator('[name=stageFieldMode]'),dug=d.locator('[name=stageFieldDug]'),wet=d.locator('[name=stageFieldWet]'),cells=d.locator('[name=stageFieldCells]')
   assert.ok(await details.isVisible());assert.equal(await mode.inputValue(),expectedMode);assert.equal(await mode.locator('[value=down-left-right]').isDisabled(),expectedMode==='down-right');assert.equal(await dug.inputValue(),config.dugAssetId);assert.equal(await wet.inputValue(),config.wetAssetId)
   assert.equal(await cells.inputValue(),config.cells.map(([x,y])=>(x+1)+','+(y+1)).join('; '))
   const cultivation=d.locator('#stage-cultivation-control'),toggle=d.locator('[name=stageCultivation]'),seed=d.locator('[name=stageSeedAsset]'),crop=d.locator('[name=stageCropAsset]'),ripe=d.locator('[name=stageRipeCells]')
   const ripeText=cult.ripeCells.map(([x,y])=>(x+1)+','+(y+1)).join('; ')
   assert.ok(await cultivation.isVisible());assert.ok(await toggle.isChecked())
   assert.equal(await seed.inputValue(),cult.seedAssetId);assert.equal(await crop.inputValue(),cult.cropAssetId);assert.equal(await ripe.inputValue(),ripeText)
   assert.ok((await seed.boundingBox()).height>=44 && (await crop.boundingBox()).height>=44 && (await ripe.boundingBox()).height>=44)
   await cultivation.evaluate(el=>el.scrollIntoView({block:'center'}))
   await page.screenshot({path:join(out,'cultivation-ui-'+width+'.png')})
   // Switch off cultivation without applying: the actual export must remain the reviewed scene.
   await toggle.uncheck()
   assert.equal(await d.locator('#stage-field-hint').innerText(),await t('Cultivation choice is not applied yet. Apply field configuration to update the scene.'))
   const downloading=page.waitForEvent('download');await(await b('Download Godot scene ZIP')).click()
   const initial=unzipSync(await readFile(await(await downloading).path())),initialManifest=JSON.parse(Buffer.from(initial['scene.json']))
   assert.ok(initialManifest.player.field.cultivation)
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const plain=await done(p);await ready()
   assert.ok(!plain.args.scene.player.field.cultivation)
   // Existing three-field compatibility; old two-way mode remains valid.
   await mode.selectOption('down-right')
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const legacy=await done(p);await ready()
   assert.equal(legacy.args.scene.player.field.mode,'down-right');assert.ok(!legacy.args.scene.player.field.cultivation)
   assert.ok(!await cultivation.isVisible())
   p=pending('scene.stage.preview');await(await b('Disable field actions')).click();const cleared=await done(p);await ready()
   assert.ok(!cleared.args.scene.player.field);assert.equal(await mode.inputValue(),'down-right')
   await mode.selectOption('down-left-right');await toggle.check()
   await dug.selectOption(config.dugAssetId);await wet.selectOption(config.wetAssetId);await cells.fill(config.cells.map(([x,y])=>(x+1)+','+(y+1)).join('; '))
   await seed.selectOption(cult.seedAssetId);await crop.selectOption(cult.cropAssetId)
   await ripe.fill('1,1');await(await b('Apply field configuration')).click()
   assert.equal(await page.locator('#err').innerText(),await t('Initially ripe cells must be unique nominated field cells.'))
   await ripe.fill('')
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const empty=await done(p);await ready();assert.deepEqual(empty.args.scene.player.field.cultivation.ripeCells,[])
   await ripe.fill(config.cells.map(([x,y])=>(x+1)+','+(y+1)).join('; '))
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const all=await done(p);await ready();assert.deepEqual(all.args.scene.player.field.cultivation.ripeCells,config.cells)
   await ripe.fill(ripeText)
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const restored=await done(p);await ready();assert.deepEqual(restored.args.scene.player.field,config)
   const aBox=await (await b('Apply field configuration')).boundingBox(),cBox=await (await b('Disable field actions')).boundingBox()
   assert.ok(aBox&&cBox&&aBox.height>=44&&cBox.height>=44)
   assert.ok(aBox.x+aBox.width<=cBox.x||cBox.x+cBox.width<=aBox.x||aBox.y+aBox.height<=cBox.y||cBox.y+cBox.height<=aBox.y)
   const manifests=[]
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const downloading=page.waitForEvent('download');await(await b(key)).click();const files=unzipSync(await readFile(await(await downloading).path())),manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']))
    assert.equal(manifest.player.field.mode,expectedMode);assert.deepEqual(manifest.player.field.cells,config.cells);assert.ok(manifest.player.field.cultivation);assert.deepEqual(manifest.player.field.cultivation.ripeCells,cult.ripeCells);manifests.push(manifest)
   }
   assert.deepEqual(manifests[0],manifests[1])
   p=pending('scene.stage.save');await(await b('Save scene')).click();const savedResult=await done(p);assert.deepEqual(savedResult.j.result.scene.player.field,config);await d.getByText(await t('Saved changes to this scene.'),{exact:true}).waitFor()
   p=pending('scene.stage.preview');await(await b('Open saved scene')).click();await done(p);await ready();assert.equal(await mode.inputValue(),expectedMode);assert.equal(await dug.inputValue(),config.dugAssetId);assert.equal(await wet.inputValue(),config.wetAssetId);assert.ok(await toggle.isChecked());assert.equal(await seed.inputValue(),cult.seedAssetId);assert.equal(await crop.inputValue(),cult.cropAssetId);assert.equal(await ripe.inputValue(),ripeText)
   assert.deepEqual((await go('asset.inspect',{assetId:saved.sceneStage.player.assetId})).result.asset,before)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',mode:expectedMode,cultivation:true,draftDoesNotChangeExport:true,legacyDefaultPreserved:true,invalidRipeSubsetRejected:true,emptyRipeSubsetAccepted:true,allRipeSubsetAccepted:true,optIn:true,fieldCells:config.cells,exactManifests:true,disableAndReopen:true,sourceUnchanged:true,noPageErrors:true,fieldButtonsAtLeast44px:true,fieldButtonsNoOverlap:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'ui-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser.close()}
