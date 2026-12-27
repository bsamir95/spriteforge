// Actual Scene Editor opt-in controls at EN1440 and AZ390.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
import {makeRunActor} from './scene-cardinal-run-actor.mjs'
import {makeEightSceneActor} from './scene-eight-direction-actor.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az,acceptDownloads:true})
  try{
   page.setDefaultTimeout(20000)
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
   const actor=await makeRunActor(async(tool,args)=>(await api(tool,args)).result)
   const ordinary=(await makeEightSceneActor(async(tool,args)=>(await api(tool,args)).result)).assetId
   const original=(await api('asset.inspect',{assetId:actor.assetId})).result.asset
   await api('tileset.save',{name:'Four run map'})
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=key=>page.evaluate(async k=>(await import('/i18n.js')).t(k),key)
   const dialog=page.getByRole('dialog'),b=async(key,sc=dialog)=>sc.getByRole('button',{name:await t(key),exact:true})
   const field=async key=>dialog.getByLabel(await t(key),{exact:true})
   const ready=async()=>dialog.getByText(await t('Scene preview ready.'),{exact:true}).waitFor()
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const capture=async(tool,fn)=>{const p=pending(tool);await fn();const res=await p,r=await res.json();assert.ok(r.ok,r.error?.message);return res.request().postDataJSON().args}
   const preview=async fn=>{const args=await capture('scene.stage.preview',fn);await ready();return args}
   const open=async()=>{await (await b('Environment',page)).click();await (await b('Scene Editor')).click();await ready()}
   await open()
   const picker=await field('Scene player'),run=await field('Run speed (px/s, optional)'),walk=await field('Walk speed (px/s, optional)')
   assert.ok(!await run.isVisible())
   await preview(()=>picker.selectOption(ordinary));assert.ok(!await run.isVisible())
   let args=await preview(()=>picker.selectOption(actor.assetId))
   assert.ok(await run.isVisible());assert.equal(args.scene.player.directionMode,undefined)
   await preview(()=>walk.fill('6'));args=await preview(()=>run.fill('12'))
   assert.equal(args.scene.player.runSpeed,12)
   await (await field('Scene name')).fill('Cardinal Run proof')
   const save=await capture('scene.stage.save',async()=> (await b('Save scene')).click())
   assert.equal(save.scene.player.runSpeed,12)
   await dialog.getByText(await t('Scene saved to Asset Library.'),{exact:true}).waitFor()
   await (await b('Close')).click();await dialog.waitFor({state:'hidden'});await open()
   await (await field('Saved scene')).selectOption({label:'Cardinal Run proof'})
   await preview(async()=> (await b('Open saved scene')).click())
   assert.equal(await run.inputValue(),'12')
   const manifests=[]
   for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
    const pendingDownload=page.waitForEvent('download');await (await b(key)).click()
    const m=JSON.parse(Buffer.from(unzipSync(await readFile(await (await pendingDownload).path()))[prefix+'scene.json']))
    assert.equal(m.player.directionMode,undefined);assert.equal(m.player.runSpeed,12);assert.equal(Object.keys(m.player.views).length,4)
    manifests.push(m)
   }
   assert.deepEqual(manifests[0],manifests[1])
   args=await preview(()=>run.fill(''));assert.equal(args.scene.player.runSpeed,undefined)
   await preview(()=>picker.selectOption(ordinary));assert.ok(!await run.isVisible())
   assert.deepEqual((await api('asset.inspect',{assetId:actor.assetId})).result.asset,original)
   assert.deepEqual(errors,[])
   console.log('PASS cardinal Run Scene Editor',az?'AZ390':'EN1440')
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
