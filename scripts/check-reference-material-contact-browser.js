import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {studio} from '../sdk.js'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-material-contact-browser')
await mkdir(out,{recursive:true})
const source=await readFile('sample/reference-visible-surface/sarcophagus-sealed.png')
const maskSource=await readFile('sample/reference-visible-surface/sarcophagus-mask.png')
const proof=JSON.parse(await readFile('sample/reference-visible-surface/sarcophagus-proof.json','utf8'))
const willow=JSON.parse(await readFile('sample/asset-production-pro/pilot2/willow-market.spriteforge','utf8')).project.style
const warm=['#694936','#896047','#b18b52','#d9a36a','#e0b969','#eac58a','#f1d79a']
const dark=['#342a32',...warm]
const ramp=[warm[0],warm[2],warm[4],warm[6]]
const dir=await mkdtemp(join(tmpdir(),'spriteforge-material-contact-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const database=join(dir,'material-'+width+'.db'),server=await testServer(database),sdk=studio({database}),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const imported=pending('image.import');await page.locator('#import').setInputFiles({name:'sarcophagus.png',mimeType:'image/png',buffer:source})
   const a=(await done(imported)).result.asset,assetId=a.id,layerId=a.layers[0].id
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),assetId)
   const original=(await api('render.preview',{assetId})).result.data
   // Import the frozen reviewed seven-color mask; exact same 292 native pixels.
   const recipe={assetId,layerIds:[layerId],colors:proof.colors}
   const mp=(await api('material_masks.preview',recipe)).result
   assert.equal(mp.selectedPixels,292);assert.deepEqual(decode(Buffer.from(mp.mask,'base64')),decode(maskSource))
   const savedMask=await change('material_masks.save',{...recipe,name:'Reviewed ochre detail',fingerprint:mp.fingerprint})
   await change('material_masks.activate',{assetId,maskId:savedMask.maskId})
   const splitReq={assetId,layerId,name:'Ochre detail',expectedVersion:(await api('workspace.inspect')).version}
   const sp=(await api('reference_component.preview',splitReq)).result
   const split=await change('reference_component.apply',{...splitReq,fingerprint:sp.fingerprint},true)
   assert.equal((await api('render.preview',{assetId:split.assetId})).result.data,original)
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Adapt full material tones'),exact:true}).click();const d=page.getByRole('dialog',{name:await t('Adapt full material tones'),exact:true});await d.waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));return d}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   const field=async(d,key)=>d.getByLabel(await t(key),{exact:true})
   const configure=async(d,colors)=>{
    const p=pending('reference_style.swatches');await (await field(d,'Layer')).selectOption(split.layerId);await done(p)
    await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'))
    await (await field(d,'Profile material')).selectOption('metal')
    await (await field(d,'Tone mapping mode')).selectOption('relative-lightness')
    const guard=await field(d,'Preserve strong fixed material contacts')
    assert.ok(await guard.isDisabled());assert.ok(!(await guard.isChecked()))
    await (await field(d,'Use extra material shades')).check()
    assert.ok(await guard.isDisabled())
    await (await field(d,'Ordered detail palette HEX colors')).fill(colors.join(', '))
    assert.ok(await guard.isEnabled());assert.ok(!(await guard.isChecked()))
    return guard
   }
   const preview=async d=>{const p=pending('reference_style.adapt_preview');await (await btn(d,'Preview full material adaptation')).click();const response=await p;return {data:await response.json(),args:response.request().postDataJSON().args}}
   await change('style.update',{patch:{palette:willow.palette,materials:{...willow.materials,metal:ramp},locked:willow.locked}})
   let d=await open(),guard=await configure(d,warm)
   const beforeWarm=await api('workspace.inspect'),old=await preview(d)
   assert.ok(old.data.ok,old.data.error?.message);assert.ok(!('preserveContacts' in old.args.parts[0]));assert.equal(old.data.result.reversedEdges.count,3)
   await guard.check();const refused=await preview(d)
   assert.equal(refused.args.parts[0].preserveContacts,true);assert.equal(refused.data.ok,false)
   assert.match(refused.data.error.message,/preserve.*fixed contacts/i)
   await d.getByText(await t(refused.data.error.message),{exact:true}).waitFor()
   assert.ok(await (await btn(d,'Save material-adapted editable copy')).isDisabled())
   assert.equal((await api('workspace.inspect')).version,beforeWarm.version)
   await d.getByText(await t(refused.data.error.message),{exact:true}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'warm-refused-'+width+'.png')})
   await (await btn(d,'Close')).click();await d.waitFor({state:'hidden'})
   // Add one explicit Willow-approved detail shade only; the four original ramp anchors stay fixed.
   d=await open();guard=await configure(d,dark)
   assert.ok(await guard.isEnabled());await guard.check()
   // Adding another material must disable and clear the single-part option.
   await (await btn(d,'Add another part')).click()
   const allGuards=d.getByLabel(await t('Preserve strong fixed material contacts'),{exact:true})
   assert.equal(await allGuards.count(),2);assert.ok(await allGuards.first().isDisabled());assert.ok(!(await allGuards.first().isChecked()))
   await d.getByRole('button',{name:await t('Remove part'),exact:true}).last().click()
   guard=await field(d,'Preserve strong fixed material contacts');assert.ok(await guard.isEnabled());assert.ok(!(await guard.isChecked()));await guard.check()
   const before=await api('workspace.inspect'),r=await preview(d)
   assert.deepEqual(before.result.style.materials.metal,ramp)
   assert.equal(before.version,beforeWarm.version)
   assert.ok(r.data.ok,r.data.error?.message);assert.equal(r.args.parts[0].preserveContacts,true)
   const review=r.data.result,contacts=review.parts[0].contactContrast
   assert.ok(contacts.baseline.strongEdges>0);assert.equal(contacts.baseline.reversedStrongEdges,3);assert.equal(contacts.baseline.reversedEdges,3);assert.equal(contacts.proposed.collapsedStrongEdges,0);assert.equal(contacts.proposed.reversedStrongEdges,0)
   assert.equal(contacts.proposed.reversedEdges,0)
   const sdkPreview=await sdk.call('reference_style.adapt_preview',r.args)
   assert.deepEqual(sdkPreview.result,review)
   const samePaletteBaseline=await sdk.call('reference_style.adapt_preview',{...r.args,parts:r.args.parts.map(({preserveContacts,...rest})=>rest)})
   assert.equal(samePaletteBaseline.result.reversedEdges.count,3)
   assert.notEqual(samePaletteBaseline.result.after,review.after)
   assert.equal(review.reversedEdges.count,0);assert.equal(review.changedPixels,292);assert.equal(r.data.version,before.version)
   const base=decode(Buffer.from(original,'base64')),after=decode(Buffer.from(review.after,'base64')),mask=decode(maskSource);let outside=0
   for(let i=0;i<base.data.length;i+=4){assert.equal(base.data[i+3],after.data[i+3]);if(!mask.data[i+3]){outside++;assert.deepEqual(base.data.subarray(i,i+4),after.data.subarray(i,i+4))}}
   assert.equal(outside,732)
   const save=await btn(d,'Save material-adapted editable copy'),consent=await field(d,'I reviewed the color changes and warnings')
   await d.getByText(await t('Fixed contact comparison'),{exact:true}).waitFor()
   await (await field(d,'Pixel comparison zoom')).selectOption('4')
   await d.getByAltText(await t('Material after'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'dark-preview-'+width+'.png')})
   await d.getByText(await t('Fixed contact comparison'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'contacts-'+width+'.png')})
   assert.ok(await save.isDisabled());await consent.check();assert.ok(await save.isEnabled())
   await guard.uncheck();assert.ok(await save.isDisabled());await guard.check()
   const repeat=await preview(d);assert.ok(repeat.data.ok);assert.equal(repeat.data.result.fingerprint,review.fingerprint)
   await consent.check();const p=pending('reference_style.adapt_apply');await save.click();const copied=await done(p);await d.waitFor({state:'hidden'})
   assert.equal(copied.version,before.version+1);assert.equal((await api('render.preview',{assetId:copied.result.assetId})).result.data,review.after)
   assert.equal((await api('render.preview',{assetId})).result.data,original);assert.equal((await api('render.preview',{assetId:split.assetId})).result.data,original)
   assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',warmLegacyReversals:old.data.result.reversedEdges.count,warmGuardRefused:refused.data.error.message,darkContacts:contacts,fourOriginalAnchors:ramp,sdkExact:true,sameExpandedPaletteLegacyReversals:samePaletteBaseline.result.reversedEdges.count,darkGlobalReversals:review.reversedEdges.count,changedPixels:review.changedPixels,outsideExact:outside,multiplePartGuardDisabled:true,reviewInvalidated:true,sourceAndProfileUnchanged:true,oneUndo:true})
  }finally{await page.close();await sdk.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: real sarcophagus fixed contact guard EN1440 + AZ390')
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
