import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from '../../scripts/test-server.js'
import {makeNativeCarryScene} from '../character-scene-carry-pro/fixture.mjs'
const out=resolve(process.argv[2]??'/tmp/sf-carry-three-ui');await mkdir(out,{recursive:true})
const fix=makeNativeCarryScene(),original=structuredClone(fix.get(fix.group.down)),saved=fix.go('scene.stage.save',{scene:fix.base,name:'Three carry UI baseline'}).assetId,portable=fix.go('project.export_file').data
fix.assertSourceUnchanged();fix.close()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});const report=[]
try{
 for(const width of [1440,390]){
 const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000)
 try{
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const projectId=(await call('project.import_file',{data:portable})).result.id,go=(tool,args={})=>call(tool,{projectId,...args})
 const before=(await go('asset.inspect',{assetId:fix.group.down})).result.asset
 if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await page.goto(server.url+'/?project='+projectId+'&asset='+saved);await page.locator('#project').waitFor();await page.waitForFunction(async([pid,id])=>{const a=await import('/app.js');return a.s.projectId===pid&&a.s.id===id&&a.asset()?.id===id},[projectId,saved])
 const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k),d=page.getByRole('dialog'),b=async(k,scope=d)=>scope.getByRole('button',{name:await t(k),exact:true})
 const ready=async()=>d.getByText(await t('Scene preview ready.'),{exact:true}).waitFor()
 const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
 const done=async p=>{const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);return {j,args:res.request().postDataJSON().args}}
 await(await b('Environment',page)).click();await(await b('Scene Editor')).click();await ready()
 let p=pending('scene.stage.preview');await d.locator('[name=stageSaved]').selectOption({label:'Three carry UI baseline'});await(await b('Open saved scene')).click();await done(p);await ready()
 const details=d.locator('#stage-carry-control'),select=d.locator('[name=stageCarryProp]'),speed=d.locator('[name=stageCarrySpeed]'),mode=d.locator('[name=stageCarryMode]')
 assert.ok(await details.isVisible());await details.locator('summary').click();assert.equal(await select.inputValue(),'');assert.ok(await speed.isDisabled());assert.ok(await mode.isDisabled())
 p=pending('scene.stage.preview');await select.selectOption(String(fix.propIndex));const resp=await done(p);await ready();assert.deepEqual(resp.args.scene.player.carry,{propIndex:fix.propIndex,carrySpeed:8});assert.deepEqual(resp.args.scene.props[fix.propIndex].anchor,fix.crateAnchor);assert.equal(await mode.inputValue(),'')
 p=pending('scene.stage.preview');await mode.selectOption('three');const three=await done(p);await ready();assert.deepEqual(three.args.scene.player.carry,{propIndex:fix.propIndex,carrySpeed:8,mode:'three'})
 await mode.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'carry-three-ui-'+width+'.png')})
 const packs={}
 for(const [key,prefix] of [['Download Godot scene ZIP',''],['Download Phaser scene ZIP','assets/']]){
  const downloading=page.waitForEvent('download');await(await b(key)).click();const files=unzipSync(await readFile(await(await downloading).path())),manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']));assert.deepEqual(manifest.player.carry.floorOffset,fix.floorOffset);assert.equal(manifest.player.carry.propIndex,fix.propIndex);assert.equal(manifest.player.carry.mode,'three');assert.deepEqual(Object.keys(manifest.player.carry.variants).sort(),['down','left','right']);packs[key]=manifest
 }
 assert.deepEqual(Object.values(packs)[0],Object.values(packs)[1])
 // Disable, then select again; a saved scene must reopen with exact config.
 p=pending('scene.stage.preview');await mode.selectOption('');const front=await done(p);await ready();assert.ok(!front.args.scene.player.carry.mode)
 p=pending('scene.stage.preview');await select.selectOption('');const clear=await done(p);await ready();assert.ok(!clear.args.scene.player.carry)
 p=pending('scene.stage.preview');await select.selectOption(String(fix.propIndex));await done(p);await ready()
 p=pending('scene.stage.preview');await mode.selectOption('three');await done(p);await ready()
 p=pending('scene.stage.save');await(await b('Save scene')).click();const savedResult=await done(p);assert.deepEqual(savedResult.j.result.scene.player.carry,{propIndex:fix.propIndex,carrySpeed:8,mode:'three'});await ready()
 p=pending('scene.stage.preview');await(await b('Open saved scene')).click();await done(p);await ready();assert.equal(await select.inputValue(),String(fix.propIndex));assert.equal(await speed.inputValue(),'8');assert.equal(await mode.inputValue(),'three')
 p=pending('scene.stage.preview');await d.locator('[name=stageDirectionMode]').selectOption('');const unset=await done(p);await ready();assert.ok(!unset.args.scene.player.carry)
 assert.deepEqual((await go('asset.inspect',{assetId:fix.group.down})).result.asset,before);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 report.push({width,locale:az?'az':'en',optInSelection:true,exactManifestBothEngines:true,disableAndReopen:true,sourceUnchanged:true,noPageErrors:true})
 }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser.close()}
