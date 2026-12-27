// Real browser review on an existing native greenhouse raster. Selection is
// completed through the public dialog; API reads verify exact results separately.
import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-g/segmentation/browser');await mkdir(out,{recursive:true})
const path='sample/pro-style-world-f/props/iron-lantern-post.png'
const sourcePng=await readFile(path),source=decode(sourcePng)
const recipe=[{name:'Iron',seeds:[{x:16,y:22}],allowedColors:['#aaac9c','#52575c','#232932','#7b8080','#373b40']},{name:'Glass',seeds:[{x:25,y:31}],allowedColors:['#9c543b','#cf874a','#e2b765','#f1e1bf','#7b8080','#aaac9c','#52575c']}]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const [locale,width,height]of [['en',1440,1000],['az',390,844]]){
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
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Native lantern.png',mimeType:'image/png',buffer:sourcePng});const imported=(await done(imp)).r,a=imported.result.asset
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
   const shared=await field('Keep shared colors unassigned'),opt=await field('Review disconnected regions'),islands=await field('Review shared-color islands'),save=await btn('Save marked parts copy'),preview=await btn('Preview marked separation')
   assert.ok(await islands.isDisabled());await shared.check();await opt.check();assert.ok(await islands.isEnabled());await islands.check()
   const runPreview=async(fromCandidates=false)=>{const p=pending('reference_segmentation.preview');await (fromCandidates?await btn('Preview selected regions'):preview).click();const result=await done(p);await page.waitForFunction(()=>!document.querySelector('.reference-segmentation-dialog').hasAttribute('aria-busy'));return result}
   const initial=(await runPreview()).r;assert.equal(initial.result.disconnectedReview.selectedSharedPixels,0);assert.equal(initial.version,before.version)
   const candidate=initial.result.disconnectedReview.candidates.find(c=>c.shared&&c.anchor.x===28&&c.anchor.y===28)
   assert.equal(candidate.pixels,9)
   const select=d.locator('select[data-shared-candidate-id="'+candidate.id+'"]')
   assert.equal(await select.inputValue(),'');await select.selectOption('1');assert.ok(await save.isDisabled())
   await d.locator('.segmentation-candidate-review').scrollIntoViewIfNeeded();await select.scrollIntoViewIfNeeded()
   assert.ok(await d.locator('.segmentation-candidates').evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:join(out,locale+'-candidate-review.png')})
   const reviewed=(await runPreview(true)).r;assert.equal(reviewed.result.disconnectedReview.selectedSharedPixels,9);assert.equal(reviewed.result.counts.assignedPixels,initial.result.counts.assignedPixels+9);assert.equal(reviewed.result.counts.sharedColorPixels,initial.result.counts.sharedColorPixels-9);assert.ok(await save.isEnabled());assert.equal(await select.inputValue(),'1')
   await d.getByAltText(await t('Marked part segmentation preview'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,locale+'-reviewed-overlay.png')});await writeFile(join(out,locale+'-native-overlay.png'),Buffer.from(reviewed.result.data,'base64'))
   await select.selectOption('');assert.ok(await save.isDisabled());const again=(await runPreview()).r;assert.equal(again.result.fingerprint,initial.result.fingerprint)
   await select.selectOption('1');const label=await field('Part {number} name',{number:1});await label.fill(recipe[0].name+' revised');assert.ok(await save.isDisabled());assert.equal(await d.locator('select[data-shared-candidate-id]').count(),0);await label.fill(recipe[0].name)
   const reset=(await runPreview()).r;assert.equal(reset.result.disconnectedReview.selectedSharedPixels,0)
   await select.selectOption('1');const final=(await runPreview()).r;assert.equal(final.result.fingerprint,reviewed.result.fingerprint)
   const ap=pending('reference_segmentation.apply');await save.click();const saved=(await done(ap)).r;await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:a.id})).result.data,'base64')).data,source.data)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:saved.result.assetId})).result.data,'base64')).data,source.data)
   assert.equal(saved.result.disconnectedReview.selectedSharedPixels,9)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length);assert.deepEqual(errors,[])
   report.push({locale,width,candidates:initial.result.disconnectedReview.totalCandidates,selectedSharedPixels:candidate.pixels,otherCandidatesUnselected:true,explicitRepreview:true,candidatePreviewButton:true,noCandidateHorizontalOverflow:true,inputsResetSelections:true,sourceUnchanged:true,copyExact:true,oneUndo:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: shared-island browser review EN1440, AZ390.')
}finally{await browser.close()}
