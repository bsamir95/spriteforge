import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/reference-multiface-browser')
const fixture='sample/reference-multiface/v2'
await mkdir(out,{recursive:true})
const reference=decode(await readFile(join(fixture,'coherent-1x.png')))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   if(az)assert.equal(await page.locator('html').getAttribute('lang'),'az')
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=async key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const imports={}
   for(const key of ['front','side','top']){
    const img=await readFile(join(fixture,key+'.png')),imp=pending('image.import')
    await page.locator('#import').setInputFiles({name:key+'.png',mimeType:'image/png',buffer:img})
    const imported=await done(imp),id=imported.result.assetId
    await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id)
    imports[key]=id
   }
   const original=await Promise.all(Object.values(imports).map(async assetId=>(await api('render.preview',{assetId})).result.data))
   const ws=await api('workspace.inspect')
   const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page)
   const label=await t('Assemble three visible faces')
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:label,exact:true}).click()
   const d=page.getByRole('dialog',{name:label,exact:true})
   await d.waitFor()
   const button=async key=>d.getByRole('button',{name:await t(key),exact:true})
   const field=async key=>d.getByLabel(await t(key),{exact:true})
   const selectors=d.getByLabel(await t('Face source sprite'),{exact:true})
   await selectors.nth(0).selectOption(imports.front);await selectors.nth(1).selectOption(imports.side);await selectors.nth(2).selectOption(imports.top)
   const preview=await button('Preview three-face assembly'),save=await button('Save assembled editable asset')
   const planar=await field('I confirm these are three visible flat faces')
   assert.ok(await preview.isDisabled());await planar.check()
   const capture=async()=>{
    const p=pending('reference_multiface.preview');await preview.click();const r=await done(p)
    await d.getByAltText(await t('Assembled visible faces'),{exact:true}).waitFor();return r
   }
   const head=await field('Common upright height')
   await head.fill('21');const wrong=pending('reference_multiface.preview');await preview.click()
   const refusal=await(await wrong).json();assert.equal(refusal.ok,false);assert.ok(await save.isDisabled())
   await d.getByText(await t(refusal.error.message),{exact:true}).waitFor()
   await head.fill('22')
   const result=await capture(),r=result.result
   assert.equal(result.version,ws.version)
   assert.equal(r.metrics.opaquePixels,940)
   assert.deepEqual(decode(Buffer.from(r.after,'base64')).data,reference.data)
   assert.equal(r.metadataNeedsReview,true);assert.ok(await save.isDisabled())
   assert.equal(await d.getByAltText(await t('Assembled visible faces'),{exact:true}).evaluate(n=>n.clientWidth),64)
   const confirm=await field('I reviewed all three faces and spatial metadata')
   await (await field('Pixel comparison zoom')).selectOption('4');await confirm.scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'assembly-preview-'+width+'.png')})
   await confirm.check();assert.ok(await save.isEnabled())
   await (await field('New asset name')).fill('Visible face proof');assert.ok(await save.isDisabled())
   const refreshed=await capture();await confirm.check()
   const applied=pending('reference_multiface.apply');await save.click();const saved=await done(applied)
   await d.waitFor({state:'hidden'});assert.equal(saved.version,ws.version+1)
   const inspect=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset
   assert.equal(inspect.layers.length,3);assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,refreshed.result.after)
   assert.deepEqual(await Promise.all(Object.values(imports).map(async assetId=>(await api('render.preview',{assetId})).result.data)),original)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,ws.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',exactReferenceRGBA:true,sourceUnchanged:true,editableLayers:3,oneUndo:true,opaquePixels:r.metrics.opaquePixels,reviewInvalidated:true,invalidGeometryRejected:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: three declared visible faces, EN1440 + AZ390.')
}finally{await browser.close()}
