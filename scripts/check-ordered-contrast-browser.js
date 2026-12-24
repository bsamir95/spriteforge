import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,bitmap,png} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/ordered-contrast-browser');await mkdir(out,{recursive:true})
const fixture='sample/intelligent-reconstruction/independent/'
const mask=await readFile(fixture+'slate-stone-role-mask.png'),role=decode(mask)
const originalSlate=decode(await readFile('sample/asset-production-pro/pilot3/slate.png'))
const palette=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0'],ramps={stone:palette.slice(0,4)}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const importPng=async(name,bytes)=>{const imp=pending('image.import');await page.locator('#import').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:bytes});const imported=await done(imp),id=imported.result.assetId;await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id);return imported.result.asset}
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Adapt full material tones'),exact:true}).click();const d=page.getByRole('dialog',{name:await t('Adapt full material tones'),exact:true});await d.waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));return d}
   const selectLayer=async(d,index,layerId)=>{const req=pending('reference_style.swatches');await d.getByLabel(await t('Layer'),{exact:true}).nth(index).selectOption(layerId);await done(req);await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'))}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   const load=async kind=>{
    const bytes=await readFile(fixture+'slate-'+kind+'.png'),im=decode(bytes),a=await importPng('Controlled slate '+kind,bytes),aux=bitmap(im.w,im.h)
    for(let i=0;i<im.w*im.h;i++)if(im.data[i*4+3]===255&&!role.data[i*4+3]){aux.data.writeUInt32BE(0xffffffff,i*4);break}
    const args={assetId:a.id,layerId:a.layers[0].id,parts:[{name:'Stone explicit',mask:mask.toString('base64')},{name:'Unedited ink',mask:png(aux).toString('base64')}],expectedVersion:(await api('workspace.inspect')).version}
    const pre=await api('reference_component.multi_preview',args),copy=await change('reference_component.multi_apply',{...args,fingerprint:pre.result.fingerprint},true)
    return {sourceId:copy.assetId,layerId:copy.parts[0].layerId,source:im}
   }
   await change('style.update',{patch:{palette,materials:ramps,locked:true}})
   const entry=await load('compressed'),sourceId=entry.sourceId,original=(await api('render.preview',{assetId:sourceId})).result.data
   const before=await api('workspace.inspect'),d=await open();await selectLayer(d,0,entry.layerId);await d.getByLabel(await t('Profile material'),{exact:true}).selectOption('stone')
   const capture=async dialog=>{const request=pending('reference_style.adapt_preview');await (await btn(dialog,'Preview full material adaptation')).click();const response=await done(request);await dialog.getByAltText(await t('Material after'),{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));return response}
   const baseline=await capture(d);assert.equal(baseline.version,before.version);assert.equal(baseline.result.parts[0].contrastRestoration,undefined)
   await d.getByLabel(await t('Tone mapping mode'),{exact:true}).selectOption('restore-ordered-contrast')
   assert.ok(await (await btn(d,'Save material-adapted editable copy')).isDisabled());assert.equal(await d.getByLabel(await t('Use extra material shades'),{exact:true}).count(),0)
   const ordered=d.getByLabel(await t('Ordered contrast palette HEX colors'),{exact:true});await ordered.fill([...palette].reverse().join(', '));await (await btn(d,'Sort selected tones dark to light')).click();assert.equal(await ordered.inputValue(),palette.join(', '))
   const reviewed=await capture(d),r=reviewed.result.parts[0].contrastRestoration
   assert.equal(r.sourceToneCount,5);assert.equal(r.targetToneCount,5);assert.equal(r.collapsedEligibleTones,0);assert.equal(reviewed.version,before.version);assert.equal(reviewed.result.changedPixels,1113)
   assert.deepEqual(reviewed.result.parts[0].contrastPalette,palette);assert.equal(reviewed.result.parts[0].detailPalette,undefined)
   const outImage=decode(Buffer.from(reviewed.result.after,'base64'));assert.deepEqual(outImage.data,originalSlate.data)
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('2');await d.getByText(await t('Restored ordered contrast'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'contrast-restore-'+width+'.png')});assert.ok(!(await d.innerText()).includes('{before}'))
   for(const [k,p] of [['source',original],['old',baseline.result.after],['restored',reviewed.result.after]])await writeFile(join(out,k+'-'+width+'.png'),Buffer.from(p,'base64'))
   const save=await btn(d,'Save material-adapted editable copy');assert.ok(await save.isDisabled());await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check();assert.ok(await save.isEnabled())
   await ordered.fill(palette.slice(0,4).join(', '));assert.ok(await save.isDisabled());await ordered.fill(palette.join(', '));const reviewedAgain=await capture(d);assert.equal(reviewedAgain.result.fingerprint,reviewed.result.fingerprint)
   await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check();const sv=pending('reference_style.adapt_apply');await save.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.after);assert.equal((await api('render.preview',{assetId:sourceId})).result.data,original);assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   const refused=[];for(const kind of ['flat','noisy']){
    const a=await load(kind),version=(await api('workspace.inspect')).version,dialog=await open();await selectLayer(dialog,0,a.layerId);await dialog.getByLabel(await t('Profile material'),{exact:true}).selectOption('stone');await dialog.getByLabel(await t('Tone mapping mode'),{exact:true}).selectOption('restore-ordered-contrast');await dialog.getByLabel(await t('Ordered contrast palette HEX colors'),{exact:true}).fill(palette.join(', '));const pendingError=pending('reference_style.adapt_preview');await (await btn(dialog,'Preview full material adaptation')).click();const rejection=await(await pendingError).json();assert.equal(rejection.ok,false);await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));assert.ok(await(await btn(dialog,'Save material-adapted editable copy')).isDisabled());assert.equal((await api('workspace.inspect')).version,version);await dialog.getByText(await t(rejection.error.message),{exact:true}).waitFor();refused.push({kind,reason:rejection.error.message});await (await btn(dialog,'Close')).click();await dialog.waitFor({state:'hidden'})
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',fixture:'Controlled compressed native slate, explicit mask',r,restoredPixels:reviewed.result.changedPixels,groundTruthRGBAExact:true,profileAndSourceUnchanged:true,consentInvalidated:true,oneUndo:true,refused,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: controlled native slate ordered contrast restore, EN1440 + AZ390.')
}finally{await browser.close()}
