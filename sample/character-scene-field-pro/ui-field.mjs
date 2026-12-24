import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
const [file,outArg]=process.argv.slice(2);assert.ok(file&&outArg)
const out=resolve(outArg);await mkdir(out,{recursive:true})
const source=await readFile(file),archive=JSON.parse(source)
const saved=Object.values(archive.project.assets).find(a=>a.sceneStage?.player?.field)
assert.ok(saved);const config=saved.sceneStage.player.field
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
   const details=d.locator('#stage-field-control'),dug=d.locator('[name=stageFieldDug]'),wet=d.locator('[name=stageFieldWet]'),cells=d.locator('[name=stageFieldCells]')
   assert.ok(await details.isVisible());assert.equal(await dug.inputValue(),config.dugAssetId);assert.equal(await wet.inputValue(),config.wetAssetId)
   assert.equal(await cells.inputValue(),config.cells.map(([x,y])=>(x+1)+','+(y+1)).join('; '))
   await details.scrollIntoViewIfNeeded()
   const aBox=await (await b('Apply field configuration')).boundingBox(),cBox=await (await b('Disable field actions')).boundingBox()
   assert.ok(aBox&&cBox&&aBox.height>=44&&cBox.height>=44,'field buttons need practical touch targets')
   assert.ok(aBox.x+aBox.width<=cBox.x||cBox.x+cBox.width<=aBox.x||aBox.y+aBox.height<=cBox.y||cBox.y+cBox.height<=aBox.y,'field controls overlap')
   await page.screenshot({path:join(out,'field-ui-'+width+'.png')})
   p=pending('scene.stage.preview');await(await b('Disable field actions')).click();const cleared=await done(p);await ready();assert.ok(!cleared.args.scene.player.field)
   await dug.selectOption(config.dugAssetId);await wet.selectOption(config.wetAssetId);await cells.fill(config.cells.map(([x,y])=>(x+1)+','+(y+1)).join('; '))
   p=pending('scene.stage.preview');await(await b('Apply field configuration')).click();const restored=await done(p);await ready();assert.deepEqual(restored.args.scene.player.field,config)
   const manifests=[]
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const downloading=page.waitForEvent('download');await(await b(key)).click();const files=unzipSync(await readFile(await(await downloading).path())),manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']))
    assert.equal(manifest.player.field.mode,'down-right');assert.deepEqual(manifest.player.field.cells,config.cells);manifests.push(manifest)
   }
   assert.deepEqual(manifests[0],manifests[1])
   p=pending('scene.stage.save');await(await b('Save scene')).click();const savedResult=await done(p);assert.deepEqual(savedResult.j.result.scene.player.field,config);await d.getByText(await t('Saved changes to this scene.'),{exact:true}).waitFor()
   p=pending('scene.stage.preview');await(await b('Open saved scene')).click();await done(p);await ready();assert.equal(await dug.inputValue(),config.dugAssetId);assert.equal(await wet.inputValue(),config.wetAssetId)
   assert.deepEqual((await go('asset.inspect',{assetId:saved.sceneStage.player.assetId})).result.asset,before)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',optIn:true,fieldCells:config.cells,exactManifests:true,disableAndReopen:true,sourceUnchanged:true,noPageErrors:true,fieldButtonsAtLeast44px:true,fieldButtonsNoOverlap:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'ui-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser.close()}
