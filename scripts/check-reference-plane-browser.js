import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-plane-browser');await mkdir(out,{recursive:true})
const source=await readFile('sample/guided-shape-reconstruction/plane/source.sfasset.zip')
const groundTruth=decode(await readFile('sample/guided-shape-reconstruction/plane/planar-nn.png'))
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
   const im=d.getByAltText(await t('Plane source and target anchors'),{exact:true});await im.scrollIntoViewIfNeeded();const b=await im.boundingBox();await im.click({position:{x:5*b.width/a.width,y:7*b.height/a.height}})
   assert.equal(await d.getByLabel(await t('Face source X'),{exact:true}).inputValue(),'5');assert.equal(await d.getByLabel(await t('Face source Y'),{exact:true}).inputValue(),'7')
   for(const [key,n] of [['Face source width',24],['Face source height',18],['Target top-left X',6],['Target top-left Y',11],['Target top-right X',28],['Target top-right Y',6],['Target bottom-left X',6],['Target bottom-left Y',29]])await d.getByLabel(await t(key),{exact:true}).fill(String(n))
   const bl=d.getByLabel(await t('Target bottom-left X'),{exact:true});await bl.fill('8');const pendingError=pending('reference_plane.preview');await preview.click();const rejected=await(await pendingError).json();assert.equal(rejected.ok,false);await page.waitForFunction(()=>!document.querySelector('.reference-plane-dialog').hasAttribute('aria-busy'));assert.ok(await save.isDisabled());await d.getByText(await t(rejected.error.message),{exact:true}).waitFor();assert.equal((await api('workspace.inspect')).version,before.version)
   await bl.fill('6');const capture=async()=>{const request=pending('reference_plane.preview');await preview.click();const response=await done(request);await d.getByAltText(await t('Projected visible face'),{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-plane-dialog').hasAttribute('aria-busy'));return response}
   const reviewed=await capture(),r=reviewed.result;assert.equal(reviewed.version,before.version);assert.equal(r.metrics.sourceTexels,432);assert.equal(r.metrics.projectedTexels,396);assert.equal(r.metrics.droppedSourceTexels,36);assert.equal(r.metrics.entireColorsLost,0);assert.ok(r.metadataNeedsReview);assert.deepEqual(decode(Buffer.from(r.after,'base64')).data,groundTruth.data)
   assert.ok(await save.isDisabled());await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4');await d.getByLabel(await t('I reviewed the texel loss and spatial metadata'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'plane-preview-'+width+'.png')});assert.ok(!(await d.innerText()).includes('{source}'))
   for(const [key,data] of [['source',original],['projected',r.after],['changed',r.changedMask]])await writeFile(join(out,key+'-'+width+'.png'),Buffer.from(data,'base64'))
   await d.getByLabel(await t('I reviewed the texel loss and spatial metadata'),{exact:true}).check();assert.ok(await save.isEnabled());await bl.fill('7');assert.ok(await save.isDisabled());await bl.fill('6');const repeat=await capture();assert.equal(repeat.result.fingerprint,r.fingerprint)
   await d.getByLabel(await t('I reviewed the texel loss and spatial metadata'),{exact:true}).check();const sv=pending('reference_plane.apply');await save.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,r.after);assert.equal((await api('render.preview',{assetId:a.id})).result.data,original);assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   const copy=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset;for(const k of ['pivot','anchor','collision','width','height'])assert.deepEqual(copy[k],meta[k])
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',fixture:'explicit rectangular native plaque',metrics:r.metrics,metadataNeedsReview:r.metadataNeedsReview,rejectedNonPlanar:rejected.error.message,groundTruthRGBAExact:true,sourceMetadataProfileUnchanged:true,consentInvalidated:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: actual visible flat face projection, EN1440 + AZ390.')
}finally{await browser.close()}
