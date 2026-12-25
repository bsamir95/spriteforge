// Real browser review on an existing native greenhouse raster. Selection is
// completed through the public dialog; API reads verify exact results separately.
import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/disconnected-segmentation-browser');await mkdir(out,{recursive:true})
const path='sample/reference-06-readiness/material-segmentation/greenhouse-source.png'
const sourcePng=await readFile(path),source=decode(sourcePng)
const recipe=JSON.parse(await readFile('sample/reference-06-readiness/material-segmentation/report.json','utf8')).results.find(c=>c.slug==='greenhouse').markers
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const [locale,width,height]of [['en',1440,1000],['az',390,844],['ru',1024,768]]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   await page.addInitScript(locale=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:locale})),locale)
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const response=await p;const r=await response.json();assert.ok(r.ok,r.error?.message);return {r,args:response.request().postDataJSON().args}}
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Native greenhouse.png',mimeType:'image/png',buffer:sourcePng});const imported=(await done(imp)).r,a=imported.result.asset
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),a.id)
   const before=await api('workspace.inspect'),entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page)
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Separate marked material parts'),exact:true}).click()
   const d=page.getByRole('dialog',{name:await t('Separate marked material parts'),exact:true});await page.waitForFunction(()=>!document.querySelector('.reference-segmentation-dialog').hasAttribute('aria-busy'))
   const btn=async key=>d.getByRole('button',{name:await t(key),exact:true}),field=async(key,args={})=>d.getByLabel(await t(key,args),{exact:true})
   const coords=async(x,y)=>{await(await field('Native X coordinate')).fill(String(x));await(await field('Native Y coordinate')).fill(String(y));await(await btn('Mark native coordinate')).click()}
   for(const [i,p]of recipe.entries()){
    await(await field('Part {number} name',{number:i+1})).fill(p.name)
    await(await field('Active marked part')).selectOption(String(i));await(await field('Restrict part {number} to chosen colors',{number:i+1})).check()
    await(await field('Part {number} allowed colors',{number:i+1})).fill(p.allowedColors.join(', '))
    await(await field('Mark mode')).selectOption('seed');for(const point of p.seeds)await coords(point.x,point.y)
   }
   const shared=await field('Keep shared colors unassigned'),opt=await field('Review disconnected regions'),save=await btn('Save marked parts copy'),preview=await btn('Preview marked separation')
   assert.ok(await opt.isDisabled());await shared.check();assert.ok(await opt.isEnabled());assert.equal(await opt.isChecked(),false);await opt.check()
   const runPreview=async(fromCandidates=false)=>{const p=pending('reference_segmentation.preview');await (fromCandidates?await btn('Preview selected regions'):preview).click();const result=await done(p);await page.waitForFunction(()=>!document.querySelector('.reference-segmentation-dialog').hasAttribute('aria-busy'));return result}
   const initial=(await runPreview()).r;assert.ok(initial.result.disconnectedReview.totalCandidates>1);assert.equal(initial.result.disconnectedReview.selectedPixels,0);assert.equal(initial.version,before.version)
   const boxes=d.locator('input[data-candidate-id]'),candidate=initial.result.disconnectedReview.candidates[0],one=boxes.first();assert.equal(await boxes.count(),initial.result.disconnectedReview.candidates.length)
   assert.equal(await d.locator('.segmentation-candidate-thumb').count(),await boxes.count());assert.equal(await d.locator('input[data-candidate-id]:checked').count(),0)
   await d.locator('.segmentation-candidate-card').first().getByRole('button',{name:await t('Locate region in source'),exact:true}).click();assert.ok(await d.locator('.segmentation-candidate-focus').isVisible())
   await one.check();assert.ok(await save.isDisabled());assert.equal(await d.getByAltText(await t('Marked part segmentation preview'),{exact:true}).isVisible(),false)
   await d.locator('.segmentation-candidate-review').scrollIntoViewIfNeeded();assert.ok(await d.locator('.segmentation-candidates').evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:join(out,locale+'-candidate-review.png')})
   const reviewed=(await runPreview(true)).r;assert.equal(reviewed.result.disconnectedReview.selectedPixels,candidate.pixels);assert.equal(reviewed.result.counts.assignedPixels,initial.result.counts.assignedPixels+candidate.pixels)
   assert.equal(reviewed.result.disconnectedReview.candidates.filter(c=>c.selected).length,1);assert.ok(await save.isEnabled());assert.equal(reviewed.version,before.version)
   await d.getByAltText(await t('Marked part segmentation preview'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,locale+'-reviewed-overlay.png')});await writeFile(join(out,locale+'-native-overlay.png'),Buffer.from(reviewed.result.data,'base64'))
   await boxes.first().uncheck();assert.ok(await save.isDisabled());const again=(await runPreview()).r;assert.equal(again.result.fingerprint,initial.result.fingerprint)
   await boxes.first().check();const label=await field('Part {number} name',{number:1});await label.fill(recipe[0].name+' revised');assert.ok(await save.isDisabled());assert.equal(await boxes.count(),0);await label.fill(recipe[0].name)
   const reset=(await runPreview()).r;assert.equal(reset.result.disconnectedReview.selectedPixels,0);assert.equal(await d.locator('input[data-candidate-id]:checked').count(),0)
   await boxes.first().check();const final=(await runPreview()).r;assert.equal(final.result.fingerprint,reviewed.result.fingerprint)
   const ap=pending('reference_segmentation.apply');await save.click();const saved=(await done(ap)).r;await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:a.id})).result.data,'base64')).data,source.data)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:saved.result.assetId})).result.data,'base64')).data,source.data)
   assert.equal(saved.result.disconnectedReview.selectedPixels,candidate.pixels)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length);assert.deepEqual(errors,[])
   report.push({locale,width,candidates:initial.result.disconnectedReview.totalCandidates,selectedPixels:candidate.pixels,otherCandidatesUnselected:true,explicitRepreview:true,candidatePreviewButton:true,noCandidateHorizontalOverflow:true,inputsResetSelections:true,sourceUnchanged:true,copyExact:true,oneUndo:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: disconnected-region browser review EN1440, AZ390, RU1024.')
}finally{await browser.close()}
