import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../../scripts/test-server.js'
const out=resolve('sample/character-native-action-pro/qa/run-scene-ui');await mkdir(out,{recursive:true})
const native=await readFile('sample/character-native-action-pro/run/run-directional.zip'),old=await readFile('sample/asset-production-pro/pilot2/willow-market.spriteforge')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
 const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000)
 try{
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
 const projectId=(await call('project.import_file',{data:old.toString('base64')})).result.id,go=(tool,args={})=>call(tool,{projectId,...args})
 const c=(await go('character.import_direction_set',{data:native.toString('base64'),name:'Run QA actor'})).result,assetId=c.directionSet.members.down
 const original=(await go('asset.inspect',{assetId})).result.asset
 const before=(await go('render.preview',{assetId})).result.data
 const initial=(await go('workspace.inspect')).result.assets.find(a=>a.name==='Willow Market · scale-check scene');assert.ok(initial)
 const scene=(await go('asset.inspect',{assetId:initial.id})).result.asset.sceneStage
 const saved=(await go('scene.stage.save',{scene:{...scene,player:{assetId}},name:'Run scene UI baseline'})).result.assetId
 if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await page.goto(server.url+'/?project='+projectId+'&asset='+saved);await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&!!a.s.p),saved)
 const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
 const d=page.getByRole('dialog'),b=async(k,scope=d)=>scope.getByRole('button',{name:await t(k),exact:true})
 const ready=async()=>d.getByText(await t('Scene preview ready.'),{exact:true}).waitFor()
 const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
 const done=async p=>{const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);return {j,args:res.request().postDataJSON().args}}
 const open=async()=>{await(await b('Environment',page)).click();await(await b('Scene Editor')).click();await ready()}
 await open()
 const selected=d.locator('[name=stageActor]'),run=d.locator('[name=stageRunSpeed]'),walk=d.locator('[name=stageWalkSpeed]'),direction=d.locator('[name=stageDirectionMode]')
 // Explicitly open the saved authored scene because editor selection can default to first saved scene.
 const savedSelector=d.locator('[name=stageSaved]');if(await savedSelector.count()){const p=pending('scene.stage.preview');await savedSelector.selectOption({label:'Run scene UI baseline'});await(await b('Open saved scene')).click();await done(p);await ready()}
 assert.equal(await selected.inputValue(),assetId);assert.equal(await run.isVisible(),false)
 let p=pending('scene.stage.preview');await direction.selectOption('eight');await done(p);await ready();assert.ok(await run.isVisible());assert.equal(await run.inputValue(),'')
 p=pending('scene.stage.preview');await walk.fill('10');await done(p);await ready()
 p=pending('scene.stage.preview');await run.fill('23.076923076923');const resp=await done(p);await ready();assert.equal(resp.args.scene.player.runSpeed,23.076923076923)
 await run.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'run-scene-ui-'+width+'.png')})
 const packs={}
 for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
 const download=page.waitForEvent('download');await(await b(key)).click();const files=unzipSync(await readFile(await(await download).path())),player=JSON.parse(Buffer.from(files[prefix+'scene.json'])).player
 assert.equal(player.runSpeed,23.076923076923);assert.equal(player.walkSpeed,10);assert.ok(Object.values(player.views).every(v=>v.run.length===8));packs[key]=player
 }
 assert.deepEqual(Object.values(packs)[0],Object.values(packs)[1])
 p=pending('scene.stage.preview');await run.fill('');const clear=await done(p);await ready();assert.ok(!Object.hasOwn(clear.args.scene.player,'runSpeed'))
 p=pending('scene.stage.preview');await run.fill('23');await done(p);await ready()
 p=pending('scene.stage.preview');await direction.selectOption('');const remove=await done(p);await ready();assert.ok(!Object.hasOwn(remove.args.scene.player,'runSpeed'));assert.equal(await run.isVisible(),false)
 assert.deepEqual((await go('asset.inspect',{assetId})).result.asset,original);assert.equal((await go('render.preview',{assetId})).result.data,before)
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 report.push({width,locale:az?'az':'en',actorActualEightRun:true,hiddenUntilEight:true,runSpeed:23.076923076923,bothEngineManifestsExact:true,clearingAndDisabling:true,sourceUnchanged:true,noPageErrors:true})
 }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser.close()}
