// Real Scene Editor optional projection UI: CHROMIUM=/tmp/chromium node tests/fixtures/scene-walk-projection-browser.mjs /tmp/projection-browser
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
const out=resolve(process.argv[2]??'output/scene-walk-projection-browser')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  try{
   page.setDefaultTimeout(20000)
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
   const native=(await api('generator.create_character',{name:'Projection actor',character:'orchard-keeper',motion:'modular-study',facing:'down'})).result.assetId
   const original=(await api('asset.inspect',{assetId:native})).result.asset
   await api('tileset.save',{name:'Projection map 1'});await api('tileset.save',{name:'Projection map 2'})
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
   const actor=await field('Scene player'),speed=await field('Walk speed (px/s, optional)'),ratio=await field('Vertical walk scale (optional)'),save=await b('Save scene')
   assert.ok(!(await ratio.isVisible()))
   let p=pending('scene.stage.preview');await actor.selectOption(native);let seen=await done(p);await ready()
   const legacyPreview=seen.r.result.data
   assert.ok(!Object.hasOwn(seen.args.scene.player,'walkProjectionY'))
   assert.equal(await ratio.inputValue(),'')
   await ratio.fill('0.5')
   await dialog.getByText(await t('Walk projection Y requires an explicit walk speed'),{exact:true}).waitFor()
   assert.ok(await save.isDisabled())
   p=pending('scene.stage.preview');await speed.fill('6');seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.walkSpeed,6);assert.equal(seen.args.scene.player.walkProjectionY,.5)
   assert.equal(seen.r.result.data,legacyPreview)
   await ratio.fill('0.2')
   await dialog.getByText(await t('Enter a vertical walk scale from 0.25 to 1, or leave it blank.'),{exact:true}).waitFor()
   assert.ok(await save.isDisabled())
   p=pending('scene.stage.preview');await ratio.fill('0.5');await done(p);await ready()
   p=pending('scene.stage.preview');await (await field('Scene map')).selectOption({label:'Projection map 2'});seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.walkProjectionY,.5);assert.equal(await ratio.inputValue(),'0.5')
   await (await field('Scene name')).fill('Walk projection scene')
   p=pending('scene.stage.save');await save.click();const saved=await done(p)
   assert.equal(saved.args.scene.player.walkProjectionY,.5)
   await dialog.getByText(await t('Scene saved to Asset Library.'),{exact:true}).waitFor()
   await ratio.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'projection-'+width+'.png')})
   await (await b('Close')).click();await dialog.waitFor({state:'hidden'});await open()
   await (await field('Saved scene')).selectOption({label:'Walk projection scene'})
   p=pending('scene.stage.preview');await (await b('Open saved scene')).click();await done(p);await ready()
   assert.equal(await speed.inputValue(),'6');assert.equal(await ratio.inputValue(),'0.5')
   const manifests=[]
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const pendingDownload=page.waitForEvent('download');await (await b(key)).click()
    const files=unzipSync(await readFile(await (await pendingDownload).path()))
    const manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']))
    assert.equal(manifest.player.walkSpeed,6);assert.equal(manifest.player.walkProjectionY,.5);manifests.push(manifest)
   }
   assert.deepEqual(manifests[0],manifests[1])
   await speed.fill('')
   await dialog.getByText(await t('Walk projection Y requires an explicit walk speed'),{exact:true}).waitFor()
   assert.ok(await save.isDisabled())
   p=pending('scene.stage.preview');await ratio.fill('');seen=await done(p);await ready()
   assert.ok(!Object.hasOwn(seen.args.scene.player,'walkProjectionY'));assert.ok(!Object.hasOwn(seen.args.scene.player,'walkSpeed'))
   p=pending('scene.stage.preview');await actor.selectOption('');await done(p);await ready();assert.ok(!(await ratio.isVisible()))
   assert.deepEqual((await api('asset.inspect',{assetId:native})).result.asset,original)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',legacyOmitted:true,requiresSpeed:true,invalidDisabledSave:true,unchangedNativePreview:true,mapChangePreserved:true,reopened:true,bothEngineManifestsExact:true,cleared:true,actorSourceUnchanged:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'projection-browser.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await browser.close()}
