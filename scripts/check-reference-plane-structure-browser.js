import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-plane-structure-browser');await mkdir(out,{recursive:true})
const source=await readFile('sample/asset-production-pro/pilot13-buildings/windows-paired.sfasset.zip')
const sha=data=>createHash('sha256').update(decode(Buffer.from(data,'base64')).data).digest('hex')
const legacySha='74a5db61f951f26ab96d0981c261b8fb3b44159b26098ae333eb5f06e2f0a430',expectedSha='8f13dd6924788e41018afab0dfa3cbde28763c2ad86775e2f9b07792a1ae58bf'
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
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Project one visible flat face'),exact:true}).click();const d=page.getByRole('dialog',{name:await t('Project one visible flat face'),exact:true});await d.waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-plane-dialog').hasAttribute('aria-busy'));return d}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   const archive={data:source.toString('base64')},pre=await api('editable_asset.preview',archive),restored=await change('editable_asset.restore',{...archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version},true),a=restored.asset
   const before=await api('workspace.inspect'),original=(await api('render.preview',{assetId:a.id})).result.data,meta=(await api('asset.inspect',{assetId:a.id})).result.asset,d=await open()
   const preview=await btn(d,'Preview visible plane projection'),save=await btn(d,'Save projected editable copy');assert.ok(await preview.isDisabled())
   await d.getByLabel(await t('I declare this source rectangle is one visible flat face'),{exact:true}).check();assert.ok(await preview.isEnabled())
   for(const [key,n] of [['Face source X',24],['Face source Y',62],['Face source width',18],['Face source height',23],['Target top-left X',24],['Target top-left Y',65],['Target top-right X',41],['Target top-right Y',62],['Target bottom-left X',24],['Target bottom-left Y',88]])await d.getByLabel(await t(key),{exact:true}).fill(String(n))
   const capture=async()=>{const request=pending('reference_plane.preview');await preview.click();const response=await done(request);await d.getByAltText(await t('Projected visible face'),{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-plane-dialog').hasAttribute('aria-busy'));return response}
   const old=await capture();assert.equal(sha(old.result.after),legacySha);assert.equal(old.result.structure,undefined);assert.equal(old.version,before.version)
   const exactLoss=(result,x)=>{const im=decode(Buffer.from(result.lostMask,'base64'));let n=0;for(let y=0;y<im.h;y++)for(let u=0;u<im.w;u++){const expected=u===x&&y>=62&&y<85;assert.equal(im.data[(y*im.w+u)*4+3],expected?255:0);if(expected)n++}assert.equal(n,23)}
   exactLoss(old.result,32);await d.getByAltText(await t('Lost source pixels'),{exact:true}).waitFor();assert.ok((await d.locator('[data-lost-source-mask]').evaluate(e=>e.style.maskImage)).includes(old.result.lostMask));

   const pins=d.getByLabel(await t('Preserve source columns (optional)'),{exact:true}),consent=d.getByLabel(await t('I reviewed the texel loss and spatial metadata'),{exact:true})
   await consent.check();assert.ok(await save.isEnabled())
   const pick=d.getByLabel(await t('Click sets anchor or column'),{exact:true});await pick.selectOption('pin')
   const im=d.getByAltText(await t('Plane source and target anchors'),{exact:true});await im.scrollIntoViewIfNeeded();const b=await im.boundingBox();await im.click({position:{x:32.5*b.width/a.width,y:70.5*b.height/a.height}})
   assert.equal(await pins.inputValue(),'32');assert.ok(await save.isDisabled());assert.equal(await d.locator('svg line').count(),1)
   const reviewed=await capture(),r=reviewed.result;assert.equal(reviewed.version,before.version);assert.equal(sha(r.after),expectedSha);assert.equal(r.structure.preservedTexelCount,23);assert.deepEqual(r.structure.preserveColumns,[32]);assert.deepEqual(r.structure.droppedColumns,[33]);assert.equal(r.structure.retainedColumns.length,17);assert.equal(r.metrics.droppedSourceTexels,23)
   await d.getByText(await t('Dropped source X ({count}): {columns}',{count:1,columns:'33'}),{exact:true}).waitFor()
   exactLoss(r,33);assert.ok((await d.locator('[data-lost-source-mask]').evaluate(e=>e.style.maskImage)).includes(r.lostMask));await d.getByAltText(await t('Lost source pixels'),{exact:true}).scrollIntoViewIfNeeded();await d.locator('[data-lost-source-mask]').screenshot({path:join(out,'lost-overlay-'+width+'.png')})
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4');await consent.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'structure-preview-'+width+'.png')});assert.ok(!(await d.innerText()).includes('{columns}'))
   for(const [key,data] of [['source',original],['legacy',old.result.after],['projected',r.after],['changed',r.changedMask],['legacy-lost',old.result.lostMask],['pinned-lost',r.lostMask]])await writeFile(join(out,key+'-'+width+'.png'),Buffer.from(data,'base64'))
   await consent.check();assert.ok(await save.isEnabled());await pins.fill('32,32');assert.ok(await save.isDisabled());await preview.click();await d.getByText(await t('Enter ascending unique integer source X columns, separated by commas.'),{exact:true}).waitFor();assert.equal((await api('workspace.inspect')).version,before.version)
   await pins.fill('23');await preview.click();await d.getByText(await t('Preserved columns must lie inside the source rectangle.'),{exact:true}).waitFor()
   await pins.fill('32.5');await preview.click();await d.getByText(await t('Enter ascending unique integer source X columns, separated by commas.'),{exact:true}).waitFor()
   await pins.fill('32');const repeat=await capture();assert.equal(repeat.result.fingerprint,r.fingerprint)
   await consent.check();const sv=pending('reference_plane.apply');await save.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,r.after);assert.equal((await api('render.preview',{assetId:a.id})).result.data,original);assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   const copy=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset;for(const k of ['pivot','anchor','collision','width','height'])assert.deepEqual(copy[k],meta[k])
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',fixture:'original native paired windows',metrics:r.metrics,structure:r.structure,metadataNeedsReview:r.metadataNeedsReview,malformedPinsRejected:true,legacyRGBAExact:true,pinnedRGBAExact:true,legacyLossColumn32:true,pinRetains32LossColumn33:true,sourceMetadataProfileUnchanged:true,consentInvalidated:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: actual structure-preserving visible flat face projection, EN1440 + AZ390.')
}finally{await browser.close()}
