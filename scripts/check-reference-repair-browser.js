import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-repair-browser');await mkdir(out,{recursive:true})
const source=await readFile('sample/guided-shape-reconstruction/holdouts/paired-windows-missing.png')
const groundTruth=decode(await readFile('sample/asset-production-pro/pilot13-buildings/windows-paired.png'))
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
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Repair missing pixels from matching part'),exact:true}).click();const d=page.getByRole('dialog',{name:await t('Repair missing pixels from matching part'),exact:true});await d.waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-repair-dialog').hasAttribute('aria-busy'));return d}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   await change('style.update',{patch:{locked:false}})
   const a=await importPng('Authored paired windows, controlled missing part',source)
   await change('selection.create_mask',{assetId:a.id,mode:'rectangle',x:82,y:67,width:9,height:10})
   const before=await api('workspace.inspect'),original=(await api('render.preview',{assetId:a.id})).result.data,selection=(await api('render.preview',{assetId:a.id,selection:true})).result.data,d=await open()
   assert.equal(await d.getByLabel(await t('Donor sprite'),{exact:true}).inputValue(),a.id)
   // Click native donor composite to set top-left; dimensions and destination remain explicit numeric fields.
   const donorImage=d.getByAltText(await t('Donor composite (choose top-left)'),{exact:true});await donorImage.scrollIntoViewIfNeeded();const b=await donorImage.boundingBox();await donorImage.click({position:{x:24.5*b.width/a.width,y:62.5*b.height/a.height}})
   assert.equal(await d.getByLabel(await t('Donor X'),{exact:true}).inputValue(),'24');assert.equal(await d.getByLabel(await t('Donor Y'),{exact:true}).inputValue(),'62')
   for(const [key,n] of [['Repair rectangle width',18],['Repair rectangle height',23],['Destination X',77],['Destination Y',62]])await d.getByLabel(await t(key),{exact:true}).fill(String(n))
   const save=await btn(d,'Save repaired editable copy'),mode=d.getByLabel(await t('Matching-part transform'),{exact:true})
   const capture=async()=>{const request=pending('reference_repair.preview');await (await btn(d,'Preview matching-part repair')).click();const response=await done(request);await d.getByAltText(await t('Material after'),{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-repair-dialog').hasAttribute('aria-busy'));return response}
   await mode.selectOption('flipX');const rejected=await capture();assert.equal(rejected.result.status,'abstain');assert.equal(rejected.result.reason,'context-mismatch');assert.ok(await save.isDisabled());assert.equal(rejected.result.data,rejected.result.before)
   await d.getByText(await t('Repair refused: {reason}',{reason:await t('context-mismatch')}),{exact:true}).waitFor();await d.getByAltText(await t('Material after'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'rejected-mirror-'+width+'.png')})
   await mode.selectOption('translate');const reviewed=await capture(),r=reviewed.result;assert.equal(reviewed.version,before.version);assert.equal(r.status,'ready');assert.equal(r.counts.addedPixels,90);assert.equal(r.counts.contextMismatches,0);assert.equal(r.counts.opaqueContextMatches,324);assert.deepEqual(decode(Buffer.from(r.data,'base64')).data,groundTruth.data)
   assert.ok(await save.isDisabled());await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('1');await d.getByLabel(await t('I reviewed the repair and matching context'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'repair-preview-'+width+'.png')});assert.ok(!(await d.innerText()).includes('{selected}'))
   for(const [key,data] of [['source',original],['restored',r.data],['changed',r.changedMask]])await writeFile(join(out,key+'-'+width+'.png'),Buffer.from(data,'base64'))
   await d.getByLabel(await t('I reviewed the repair and matching context'),{exact:true}).check();assert.ok(await save.isEnabled());await mode.selectOption('flipY');assert.ok(await save.isDisabled());await mode.selectOption('translate');const repeat=await capture();assert.equal(repeat.result.fingerprint,r.fingerprint)
   await d.getByLabel(await t('I reviewed the repair and matching context'),{exact:true}).check();const sv=pending('reference_repair.apply');await save.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,r.data);assert.equal((await api('render.preview',{assetId:a.id})).result.data,original);assert.equal((await api('render.preview',{assetId:a.id,selection:true})).result.data,selection);assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',fixture:'paired windows controlled missing rectangle',counts:r.counts,supportRatio:r.supportRatio,rejectedMirror:rejected.result.reason,groundTruthRGBAExact:true,sourceSelectionProfileUnchanged:true,consentInvalidated:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: actual paired windows donor repair, EN1440 + AZ390.')
}finally{await browser.close()}
