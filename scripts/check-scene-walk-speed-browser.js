import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/scene-walk-speed-browser')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
   const native=(await api('generator.create_character',{name:'Speed control actor',character:'orchard-keeper',motion:'modular-study',facing:'down'})).result.assetId
   const initial=(await api('asset.inspect',{assetId:native})).result.asset
   // Controlled authored anchor intentionally differs from visible-feet legacy baseline.
   const nativeAnchor=[Math.floor(initial.width/2),initial.height-5]
   await api('asset.update',{assetId:native,patch:{anchor:[nativeAnchor[0]/initial.width,nativeAnchor[1]/initial.height]}})
   const source=(await api('asset.inspect',{assetId:native})).result.asset,first=(await api('render.preview',{assetId:native})).result.data
   const map1=(await api('tileset.save',{name:'Speed control map 1'})).result, map2=(await api('tileset.save',{name:'Speed control map 2'})).result
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=key=>page.evaluate(async k=>(await import('/i18n.js')).t(k),key)
   const dialog=page.getByRole('dialog'),b=async(key,sc=dialog)=>sc.getByRole('button',{name:await t(key),exact:true})
   const field=async key=>dialog.getByLabel(await t(key),{exact:true})
   const ready=async()=>dialog.getByText(await t('Scene preview ready.'),{exact:true}).waitFor()
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const res=await p,r=await res.json();assert.ok(r.ok,r.error?.message);return {r,args:res.request().postDataJSON().args}}
   const open=async()=>{await (await b('Environment',page)).click();await (await b('Scene Editor')).click();await ready()}
   await open()
   const actor=await field('Scene player'),speed=await field('Walk speed (px/s, optional)'),anchor=await field('Use sprite anchor'),save=await b('Save scene')
   assert.equal(await actor.inputValue(),'');assert.ok(!(await speed.isVisible()));assert.ok(!(await anchor.isVisible()))
   let p=pending('scene.stage.preview');await actor.selectOption(native);let seen=await done(p);await ready()
   assert.equal(await speed.inputValue(),'');assert.ok(!(await anchor.isChecked()));assert.ok(!Object.hasOwn(seen.args.scene.player,'walkSpeed'));assert.ok(!Object.hasOwn(seen.args.scene.player,'anchorMode'))
   const legacyPreview=seen.r.result.data
   const name=await field('Scene name');await name.fill('Legacy speed scene')
   p=pending('scene.stage.save');await save.click();let legacy=await done(p);assert.ok(!Object.hasOwn(legacy.args.scene.player,'walkSpeed'));assert.ok(!Object.hasOwn(legacy.args.scene.player,'anchorMode'))
   await dialog.getByText(await t('Scene saved to Asset Library.'),{exact:true}).waitFor()
   const legacyDownload=page.waitForEvent('download');await (await b('Download Godot scene ZIP')).click()
   const legacyFiles=unzipSync(await readFile(await (await legacyDownload).path()))
   const legacyPlayer=JSON.parse(Buffer.from(legacyFiles['scene.json'])).player
   assert.ok(!Object.hasOwn(legacyPlayer,'walkSpeed'));assert.ok(!Object.hasOwn(legacyPlayer,'anchorMode'))
   assert.notDeepEqual(legacyPlayer.anchor,nativeAnchor)
   await speed.fill('0');assert.ok(await save.isDisabled())
   await dialog.getByText(await t('Enter a walk speed from 1 to 512 px/s, or leave it blank.'),{exact:true}).waitFor()
   p=pending('scene.stage.preview');await speed.fill('37.5');seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.walkSpeed,37.5);assert.equal(seen.r.result.data,legacyPreview)
   p=pending('scene.stage.preview');await anchor.check();seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.anchorMode,'authored');assert.notEqual(seen.r.result.data,legacyPreview)
   p=pending('scene.stage.preview');await (await field('Scene map')).selectOption({label:'Speed control map 2'});seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.walkSpeed,37.5);assert.equal(await speed.inputValue(),'37.5');assert.equal(seen.args.scene.player.anchorMode,'authored');assert.ok(await anchor.isChecked())
   await name.fill('Explicit speed scene');p=pending('scene.stage.save');await save.click();const explicit=await done(p)
   await dialog.getByText(await t('Scene saved to Asset Library.'),{exact:true}).waitFor()
   await speed.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'speed-editor-'+width+'.png')})
   await (await b('Close')).click();await dialog.waitFor({state:'hidden'});await open()
   const saved=await field('Saved scene')
   await saved.selectOption({label:'Explicit speed scene'});p=pending('scene.stage.preview');await (await b('Open saved scene')).click();await done(p);await ready()
   assert.equal(await actor.inputValue(),native);assert.equal(await speed.inputValue(),'37.5');assert.ok(await anchor.isChecked())
   // Real UI exports, both packages must carry the same user-authored speed.
   const packs={}
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const download=page.waitForEvent('download');await (await b(key)).click()
    const files=unzipSync(await readFile(await (await download).path())),player=JSON.parse(Buffer.from(files[prefix+'scene.json'])).player
    assert.equal(player.walkSpeed,37.5);assert.deepEqual(player.anchor,nativeAnchor);packs[key]=player
   }
   assert.deepEqual(Object.values(packs)[0],Object.values(packs)[1])
   await saved.selectOption({label:'Legacy speed scene'});p=pending('scene.stage.preview');await (await b('Open saved scene')).click();await done(p);await ready()
   assert.equal(await actor.inputValue(),native);assert.equal(await speed.inputValue(),'');assert.ok(!(await anchor.isChecked()))
   p=pending('scene.stage.preview');await speed.fill('81.25');await done(p);await ready()
   p=pending('scene.stage.preview');await speed.fill('');const cleared=await done(p);await ready()
   assert.ok(!Object.hasOwn(cleared.args.scene.player,'walkSpeed'))
   p=pending('scene.stage.preview');await anchor.check();await done(p);await ready()
   p=pending('scene.stage.preview');await anchor.uncheck();const clearedAnchor=await done(p);await ready()
   assert.ok(!Object.hasOwn(clearedAnchor.args.scene.player,'anchorMode'))
   p=pending('scene.stage.preview');await actor.selectOption('');await done(p);await ready();assert.ok(!(await speed.isVisible()))
   assert.deepEqual((await api('asset.inspect',{assetId:native})).result.asset,source)
   assert.equal((await api('render.preview',{assetId:native})).result.data,first)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',explicitSpeed:37.5,legacyOmitted:true,clearedOmitted:true,mapChangePreserved:true,reopenedExplicit:true,reopenedLegacy:true,invalidDisabledSave:true,nativePreviewUnchanged:true,authoredAnchor:nativeAnchor,legacyAnchor:legacyPlayer.anchor,anchorOptInAndClear:true,reopenedAuthoredAnchor:true,bothEngineManifestsExact:true,actorSourceUnchanged:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: actual EN1440/AZ390 optional scene walk speed, both engine exports.')
}finally{await browser.close()}
