import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {showReferenceStudioAll} from '../../reference-studio-navigation.js'
import {testServer} from '../../test-server.js'
import {decode,png} from '../../../core/raster.js'
import {fixtures} from './fixtures.mjs'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-h/grid/browser');await mkdir(out,{recursive:true})
const [cottage,plant,mixed]=fixtures()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const reports=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:950},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForSelector('#reference-studio-entry',{state:'attached'});await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const tr=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await tr('Reference Studio'),exact:true}).getByRole('button',{name:await tr('Recover native pixel grid'),exact:true}).click()
    return page.getByRole('dialog',{name:await tr('Recover native pixel grid'),exact:true})
   }
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
   const before=await api('workspace.inspect'),panel=await open(),button=async key=>panel.getByRole('button',{name:await tr(key),exact:true})
   const specimen=az?plant:cottage
   await panel.getByLabel(await tr('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:specimen.name+'.png',mimeType:'image/png',buffer:png(specimen.source)})
   const inspect=async()=>{const p=pending('pixel_refinement.grid_inspect');await(await button('Inspect pixel grid')).click();return done(p)}
   assert.equal((await inspect()).result.status,'abstain')
   assert.ok(await(await button('Create recovered editable copy')).isDisabled())
   const toggle=panel.getByLabel(await tr('Inspect stretched X/Y pixel grids'),{exact:true})
   await toggle.check()
   const r=await inspect();assert.equal(r.result.status,'candidate');assert.equal(r.result.candidates[0].scaleY,specimen.scale[1])
   assert.equal(r.version,before.version)
   await panel.getByRole('radio').first().waitFor()
   assert.equal(await panel.locator('input[type=radio]:checked').count(),0)
   const review=async()=>{await panel.getByRole('radio').first().check();const p=pending('pixel_refinement.grid_preview');await(await button('Preview selected grid')).click();return done(p)}
   const reviewed=await review();assert.deepEqual(decode(Buffer.from(reviewed.result.data,'base64')),specimen.native)
   await panel.getByAltText(await tr('Recovered native pixel sprite'),{exact:true}).waitFor()
   await panel.getByLabel(await tr('Pixel comparison zoom'),{exact:true}).selectOption('2')
   await panel.getByAltText(await tr('Recovered native pixel sprite'),{exact:true}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'review-'+width+'.png')})
   await toggle.uncheck();assert.ok(await(await button('Create recovered editable copy')).isDisabled())
   await toggle.check();await inspect();const second=await review()
   const p=pending('pixel_refinement.grid_create_copy');await(await button('Create recovered editable copy')).click();const saved=await done(p);await panel.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal(saved.result.asset.pixelScale,1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,second.result.data)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   const refusal=await open()
   await refusal.getByLabel(await tr('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:'mixed.png',mimeType:'image/png',buffer:png(mixed.source)})
   await refusal.getByLabel(await tr('Inspect stretched X/Y pixel grids'),{exact:true}).check()
   const p2=pending('pixel_refinement.grid_inspect');await refusal.getByRole('button',{name:await tr('Inspect pixel grid'),exact:true}).click()
   assert.equal((await done(p2)).result.status,'abstain')
   assert.ok(await refusal.getByRole('button',{name:await tr('Create recovered editable copy'),exact:true}).isDisabled())
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   await page.screenshot({path:join(out,'abstain-'+width+'.png')})
   reports.push({width,locale:az?'az':'en',specimen:specimen.name,defaultAbstains:true,manualToggle:true,exactRGBA:true,invalidateReviewOnToggle:true,oneUndo:true,mixedAbstention:true,noOverflow:true,noPageErrors:true})
  } finally {await page.close();await server.stop()}
 }
}finally{await browser.close()}
await writeFile(join(out,'report.json'),JSON.stringify(reports,null,2)+'\n');console.log(JSON.stringify(reports,null,2))
