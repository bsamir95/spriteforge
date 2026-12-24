import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-rectify-browser')
await mkdir(out,{recursive:true})
const source=await readFile('sample/reference-multiface/external/misc_box-canonical.png')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try {
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'box.png',mimeType:'image/png',buffer:source})
   const id=(await done(imp)).result.assetId
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id)
   const before=await api('workspace.inspect'),original=(await api('render.preview',{assetId:id})).result.data
   const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page);const label=await t('Rectify one visible flat face')
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:label,exact:true}).click()
   const d=page.getByRole('dialog',{name:label,exact:true});await d.waitFor()
   const btn=async key=>d.getByRole('button',{name:await t(key),exact:true}),field=async key=>d.getByLabel(await t(key),{exact:true})
   const preview=await btn('Preview visible face rectification'),save=await btn('Save rectified editable copy'),declare=await field('I declare this source is one visible flat face')
   await d.getByAltText(await t('Rectification source and edge anchors')).waitFor()
   assert.ok(await preview.isDisabled());await declare.check()
   const im=d.getByAltText(await t('Rectification source and edge anchors'))
   const pick=await field('Click sets source corner')
   for(const [i,x,y] of [[0,19,13],[1,25,7],[2,19,27]]){
    await pick.selectOption(String(i));await im.scrollIntoViewIfNeeded()
    const b=await im.boundingBox();await im.click({position:{x:x*b.width/32,y:y*b.height/32}})
   }
   for(const [key,n] of [['Source top-left X',19],['Source top-left Y',13],['Source top-right X',25],['Source top-right Y',7],['Source bottom-left X',19],['Source bottom-left Y',27]])assert.equal(Number(await (await field(key)).inputValue()),n)
   await (await field('Rectified width')).fill('6');await (await field('Rectified height')).fill('14')
   // Invalid degenerate geometry must not change project or authorize save.
   const blx=await field('Source bottom-left X'),bly=await field('Source bottom-left Y')
   await blx.fill('19');await bly.fill('13')
   const err=pending('reference_rectify.preview');await preview.click();const refused=await(await err).json();assert.equal(refused.ok,false);assert.ok(await save.isDisabled())
   await bly.fill('27')
   const capture=async()=>{const p=pending('reference_rectify.preview');await preview.click();const r=await done(p);await d.getByAltText(await t('Rectified visible face'),{exact:true}).waitFor();return r}
   let lossProof=null
   if(!az){
    const rw=await field('Rectified width'),rh=await field('Rectified height')
    await rw.fill('5')
    const rejectedRequest=pending('reference_rectify.preview');await preview.click()
    const rejected=await(await rejectedRequest).json();assert.equal(rejected.ok,false);assert.match(rejected.error.message,/entire source color/)
    await rw.fill('7');await rh.fill('12');const compressed=await capture()
    assert.ok(compressed.result.metrics.droppedSourceTexels>0);assert.ok(compressed.result.metrics.lostColorSummary.length>0)
    await rh.fill('14');const expanded=await capture()
    assert.ok(expanded.result.metrics.duplicatedSourceTexels>0)
    lossProof={entireColorLossRefused:true,resampled:compressed.result.metrics,expanded:expanded.result.metrics}
    await rw.fill('6')
   }
   const reviewed=await capture(),r=reviewed.result
   assert.equal(reviewed.version,before.version);assert.equal(r.metrics.transparentHoles,0);assert.equal(r.metrics.newColors,0);assert.equal(r.metrics.entireColorsLost,0)
   assert.ok(r.metadataNeedsReview);assert.ok(await save.isDisabled())
   await (await field('Pixel comparison zoom')).selectOption('4')
   await d.getByAltText(await t('Rectified visible face'),{exact:true}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'rectified-'+width+'.png')})
   const confirm=await field('I reviewed the texel loss and spatial metadata');await confirm.check();assert.ok(await save.isEnabled())
   await (await field('New asset name')).fill('Rectified game face');assert.ok(await save.isDisabled())
   const repeated=await capture();await confirm.check();const sv=pending('reference_rectify.apply');await save.click();const saved=await done(sv)
   await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,repeated.result.after)
   assert.equal((await api('render.preview',{assetId:id})).result.data,original)
   const asset=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset;assert.equal(asset.layers.length,1);assert.equal(asset.width,6);assert.equal(asset.height,14)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   await writeFile(join(out,'result-'+width+'.png'),Buffer.from(r.after,'base64'))
   report.push({width,locale:az?'az':'en',source:'DCSS CC0 box right plane',sourceAnchors:r.source,output:r.output,metrics:r.metrics,metadataNeedsReview:true,consentInvalidated:true,sourceUnchanged:true,oneUndo:true,lossProof})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: real CC0 box visible-face rectification, EN1440 + AZ390')
}finally{await browser.close()}
