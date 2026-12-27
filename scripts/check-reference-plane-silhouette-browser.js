import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
import {sourceRect,target} from '../sample/pro-reference-intelligence-g/shape/control.mjs'
const out=resolve(process.argv[2]??'output/reference-plane-silhouette-browser');await mkdir(out,{recursive:true})
const source=await readFile('sample/pro-reference-intelligence-g/shape/control.png'),expected=decode(await readFile('sample/pro-reference-intelligence-g/shape/projected.png'))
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
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Iron transom.png',mimeType:'image/png',buffer:source});const a=(await done(imp)).result.asset
   await page.waitForFunction(id=>import('/app.js').then(m=>m.s.id===id),a.id)
   const before=await api('workspace.inspect'),original=(await api('render.preview',{assetId:a.id})).result.data
   const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page)
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Project one visible flat face'),exact:true}).click()
   const d=page.getByRole('dialog',{name:await t('Project one visible flat face'),exact:true});await d.waitFor();const ready=()=>page.waitForFunction(()=>!document.querySelector('.reference-plane-dialog').hasAttribute('aria-busy'));await ready()
   const preview=d.getByRole('button',{name:await t('Preview visible plane projection'),exact:true}),save=d.getByRole('button',{name:await t('Save projected editable copy'),exact:true})
   const silhouette=d.getByLabel(await t('Preserve exact silhouette and transparent gaps (no compression)'),{exact:true}),consent=d.getByLabel(await t('I reviewed the texel loss and spatial metadata'),{exact:true})
   assert.equal(await silhouette.isChecked(),false);assert.ok(await preview.isDisabled())
   await d.getByLabel(await t('I declare this source rectangle is one visible flat face'),{exact:true}).check()
   for(const [key,n]of [['Face source X',sourceRect.x],['Face source Y',sourceRect.y],['Face source width',sourceRect.width],['Face source height',sourceRect.height],['Target top-left X',target[0][0]],['Target top-left Y',target[0][1]],['Target top-right X',target[1][0]],['Target top-right Y',target[1][1]],['Target bottom-left X',target[2][0]],['Target bottom-left Y',target[2][1]]])await d.getByLabel(await t(key),{exact:true}).fill(String(n))
   let p=pending('reference_plane.preview');await preview.click();let old=await(await p).json();assert.equal(old.ok,false);assert.match(old.error.message,/fully opaque/);await ready();assert.ok(await save.isDisabled());assert.equal((await api('workspace.inspect')).version,before.version)
   await silhouette.check()
   const capture=async()=>{const req=pending('reference_plane.preview');await preview.click();const r=await done(req);await d.getByAltText(await t('Projected visible face'),{exact:true}).waitFor();await ready();return r}
   const review=await capture(),r=review.result
   assert.deepEqual(decode(Buffer.from(r.after,'base64')),expected)
   assert.deepEqual(r.silhouette,{sourceOpaqueTexels:324,projectedOpaqueTexels:324,sourceTransparentTexels:404,projectedTransparentTexels:404,sourceComponents:1,projectedComponents:1,sourceEnclosedHoles:3,projectedEnclosedHoles:3})
   assert.equal(review.version,before.version);assert.ok(await save.isDisabled())
   await d.getByText(await t('Preserved silhouette: {opaque} opaque · {transparent} transparent texels · {components} components · {holes} enclosed holes',{opaque:324,transparent:404,components:1,holes:3}),{exact:true}).waitFor()
   await d.getByAltText(await t('Projected visible face'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'review-'+width+'.png')})
   await consent.check();assert.ok(await save.isEnabled());await silhouette.uncheck();assert.ok(await save.isDisabled());await silhouette.check()
   const widthField=d.getByLabel(await t('Target top-right X'),{exact:true});await widthField.fill('35');p=pending('reference_plane.preview');await preview.click();old=await(await p).json();assert.equal(old.ok,false);assert.match(old.error.message,/original native width/);await ready();assert.ok(await save.isDisabled())
   await widthField.fill('36');const repeated=await capture();assert.equal(repeated.result.fingerprint,r.fingerprint)
   await consent.check();p=pending('reference_plane.apply');await save.click();const saved=await done(p);await d.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,r.after);assert.equal((await api('render.preview',{assetId:a.id})).result.data,original)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',metrics:r.metrics,silhouette:r.silhouette,nativeExact:true,legacyReject:true,compressedReject:true,consentInvalidated:true,sourceUnchanged:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS actual Reference Studio silhouette-preserving flat face EN1440 + AZ390')
}finally{await browser.close()}
