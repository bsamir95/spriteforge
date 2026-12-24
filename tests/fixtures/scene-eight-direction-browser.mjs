// Real Scene Editor eight-way opt in: CHROMIUM=/tmp/chromium node tests/fixtures/scene-eight-direction-browser.mjs /tmp/eight-direction-browser
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
import {makeEightSceneActor} from './scene-eight-direction-actor.mjs'
const out=resolve(process.argv[2]??'output/scene-eight-direction-browser')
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
   const eight=await makeEightSceneActor(async(tool,args)=>(await api(tool,args)).result)
   const ordinary=(await api('generator.create_character',{motion:'modular-study',facing:'all',archetype:'orc',scale:1})).result.assetId
   const original=(await api('asset.inspect',{assetId:eight.assetId})).result.asset
   await api('tileset.save',{name:'Eight view map 1'});await api('tileset.save',{name:'Eight view map 2'})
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
   const actor=await field('Scene player'),mode=await field('Player directions'),speed=await field('Walk speed (px/s, optional)'),ratio=await field('Vertical walk scale (optional)'),anchor=await field('Use sprite anchor'),save=await b('Save scene')
   assert.ok(!(await mode.isVisible()))
   let p=pending('scene.stage.preview');await actor.selectOption(eight.assetId);let seen=await done(p);await ready()
   assert.equal(await mode.inputValue(),'');assert.ok(await mode.isVisible())
   assert.ok(!Object.hasOwn(seen.args.scene.player,'directionMode'))
   const oldPreview=seen.r.result.data
   p=pending('scene.stage.preview');await mode.selectOption('eight');seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.directionMode,'eight');assert.equal(seen.r.result.data,oldPreview)
   await dialog.getByText(await t('Eight directions linked. Press E to Dig in the exported scene.'),{exact:true}).waitFor()
   for(const [el,value] of [[speed,'6'],[ratio,'0.5']]){
    p=pending('scene.stage.preview');await el.fill(value);await done(p);await ready()
   }
   p=pending('scene.stage.preview');await anchor.check();await done(p);await ready()
   p=pending('scene.stage.preview');await (await field('Scene map')).selectOption({label:'Eight view map 2'});seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.directionMode,'eight')
   await (await field('Scene name')).fill('Eight view scene')
   p=pending('scene.stage.save');await save.click();seen=await done(p);assert.equal(seen.args.scene.player.directionMode,'eight')
   await dialog.getByText(await t('Scene saved to Asset Library.'),{exact:true}).waitFor()
   await mode.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'eight-mode-'+width+'.png')})
   await (await b('Close')).click();await dialog.waitFor({state:'hidden'});await open()
   await (await field('Saved scene')).selectOption({label:'Eight view scene'})
   p=pending('scene.stage.preview');await (await b('Open saved scene')).click();await done(p);await ready()
   assert.equal(await mode.inputValue(),'eight');assert.equal(await speed.inputValue(),'6');assert.equal(await ratio.inputValue(),'0.5');assert.ok(await anchor.isChecked())
   const manifests=[]
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const pendingDownload=page.waitForEvent('download');await (await b(key)).click()
    const f=unzipSync(await readFile(await (await pendingDownload).path())),manifest=JSON.parse(Buffer.from(f[prefix+'scene.json']))
    assert.equal(manifest.player.directionMode,'eight');assert.equal(Object.keys(manifest.player.views).length,8)
    assert.equal(manifest.player.walkSpeed,6);assert.equal(manifest.player.walkProjectionY,.5)
    manifests.push(manifest)
   }
   assert.deepEqual(manifests[0],manifests[1])
   p=pending('scene.stage.preview');await mode.selectOption('');seen=await done(p);await ready()
   assert.ok(!Object.hasOwn(seen.args.scene.player,'directionMode'));assert.equal(seen.args.scene.player.walkProjectionY,.5)
   p=pending('scene.stage.preview');await actor.selectOption(eight.directionSet.members['up-right']);await done(p);await ready()
   assert.ok(await mode.isVisible());assert.equal(await mode.inputValue(),'')
   p=pending('scene.stage.preview');await mode.selectOption('eight');seen=await done(p);await ready()
   assert.equal(seen.args.scene.player.assetId,eight.directionSet.members['up-right']);assert.equal(seen.args.scene.player.directionMode,'eight')
   p=pending('scene.stage.preview');await actor.selectOption(ordinary);await done(p);await ready()
   assert.ok(!(await mode.isVisible()))
   assert.deepEqual((await api('asset.inspect',{assetId:eight.assetId})).result.asset,original)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',legacyOmitted:true,optIn:true,mapChangePreserved:true,reopened:true,bothEngineManifestsExact:true,cleared:true,diagonalMemberSelection:true,ordinaryHidden:true,actorSourceUnchanged:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'eight-direction-browser.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await browser.close()}
