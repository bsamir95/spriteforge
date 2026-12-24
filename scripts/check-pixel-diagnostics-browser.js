import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,png,set} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/pixel-diagnostics-browser');await mkdir(out,{recursive:true})
const src=decode(await readFile('sample/asset-production-pro/pilot18-cart/cart-final.png'))
const shadow=Array.from({length:src.w*src.h},(_,i)=>i).find(i=>src.data[i*4+3]===255&&src.data.subarray(i*4,i*4+3).toString('hex')==='4d5942')
assert.ok(shadow>=0);src.data[shadow*4+3]=96 // intentionally retained QA shadow with partial alpha
const remove=1+src.w;assert.equal(src.data[remove*4+3],0);set(src,1,1,[201,150,80,100]) // injected QA speck
const isolated=70+src.w;assert.equal(src.data[isolated*4+3],0);set(src,70,1,[150,100,60,255]) // injected QA speck
const input=png(src);await writeFile(join(out,'instrumented-cart-source.png'),input)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Inspect pixel defects'),exact:true}).click();return page.getByRole('dialog',{name:await t('Inspect pixel defects'),exact:true})}
   const before=await api('workspace.inspect'),d=await open(),btn=async key=>d.getByRole('button',{name:await t(key),exact:true})
   await d.getByLabel(await t('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:'Instrumented native cart.png',mimeType:'image/png',buffer:input})
   const p0=pending('pixel_refinement.diagnostic_inspect');await (await btn('Inspect diagnostic marks')).click();const i0=await done(p0)
   assert.equal(i0.version,before.version);assert.ok(i0.result.candidateIndices.partialAlpha.includes(shadow));assert.ok(i0.result.candidateIndices.partialAlpha.includes(remove));assert.ok(i0.result.candidateIndices.isolated8.includes(isolated))
   await d.getByLabel(await t('Native X coordinate'),{exact:true}).fill(String(shadow%src.w));await d.getByLabel(await t('Native Y coordinate'),{exact:true}).fill(String(Math.floor(shadow/src.w)))
   const p1=pending('pixel_refinement.diagnostic_inspect');await (await btn('Toggle protection at coordinate')).click();const i1=await done(p1)
   assert.ok(!i1.result.candidateIndices.partialAlpha.includes(shadow));assert.ok(i1.result.candidateIndices.partialAlpha.includes(remove));assert.equal(i1.version,before.version)
   assert.ok(await (await btn('Save reviewed pixel cleanup copy')).isDisabled())
   assert.doesNotMatch(await d.locator('.diagnostic-counts').innerText(),/\{(?:total|editable|count)\}/)
   // Native action selection is manual. Choose pixel by actual pointer within
   // the marked PNG (same logical scale regardless of viewport).
   const marked=d.getByAltText(await t('Native pixel diagnostic marks'),{exact:true})
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption(az?'2':'4')
   await marked.scrollIntoViewIfNeeded()
   const box=await marked.boundingBox(),pos={x:(1.5/src.w)*box.width,y:(1.5/src.h)*box.height}
   if(az)await marked.tap({position:pos});else await marked.click({position:pos})
   await d.getByLabel(await t('Native X coordinate'),{exact:true}).waitFor()
   assert.equal(await d.getByLabel(await t('Native X coordinate'),{exact:true}).inputValue(),'1')
   const pr=pending('pixel_refinement.diagnostic_preview');await (await btn('Preview selected cleanup')).click();const reviewed=await done(pr)
   assert.equal(reviewed.version,before.version);assert.equal(reviewed.result.changedPixels,1)
   const expected=Buffer.from(src.data);expected.fill(0,remove*4,remove*4+4)
   assert.deepEqual(decode(Buffer.from(reviewed.result.data,'base64')).data,expected)
   await d.getByAltText(await t('Reviewed pixel cleanup result'),{exact:true}).waitFor()
   await page.screenshot({path:join(out,'diagnostic-review-'+width+'.png')})
   await writeFile(join(out,'diagnostic-marked-'+width+'.png'),Buffer.from(i1.result.data,'base64'))
   await writeFile(join(out,'diagnostic-native-result-'+width+'.png'),Buffer.from(reviewed.result.data,'base64'))
   // Switch changes the reviewed action, then review same exact candidate again.
   await d.getByLabel(await t('Pixel cleanup action'),{exact:true}).selectOption('make-opaque');assert.ok(await (await btn('Save reviewed pixel cleanup copy')).isDisabled())
   await d.getByLabel(await t('Pixel cleanup action'),{exact:true}).selectOption('remove-partial')
   await d.getByLabel(await t('Native X coordinate'),{exact:true}).fill('1');await d.getByLabel(await t('Native Y coordinate'),{exact:true}).fill('1');await (await btn('Toggle selected candidate')).click()
   const pr2=pending('pixel_refinement.diagnostic_preview');await (await btn('Preview selected cleanup')).click();await done(pr2)
   const sv=pending('pixel_refinement.diagnostic_create_copy');await (await btn('Save reviewed pixel cleanup copy')).click();const saved=await done(sv);await d.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.data)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   // Real current native asset workflow (no download/re-upload to diagnose).
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Current native QA cart.png',mimeType:'image/png',buffer:input})
   const imported=await done(imp),currentId=imported.result.assetId
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),currentId)
   await change('asset.update',{assetId:currentId,patch:{pivot:[.25,.75],anchor:[.5,.8],collision:{x:4,y:34,width:50,height:12},pixelScale:1}})
   const sourceMeta=(await api('asset.inspect',{assetId:currentId})).result.asset
   const currentBefore=await api('workspace.inspect'),current=await open()
   const cur=pending('pixel_refinement.diagnostic_inspect');await current.getByRole('button',{name:await t('Use current native asset'),exact:true}).click();const fromAsset=await done(cur)
   assert.equal(fromAsset.version,currentBefore.version);assert.ok(fromAsset.result.candidateIndices.partialAlpha.includes(remove))
   const sourcePreview=await api('render.preview',{assetId:currentId})
   assert.equal(await current.getByAltText(await t('Original inspected image'),{exact:true}).getAttribute('src'),'data:image/png;base64,'+sourcePreview.result.data)
   await current.getByLabel(await t('Native X coordinate'),{exact:true}).fill('1');await current.getByLabel(await t('Native Y coordinate'),{exact:true}).fill('1')
   await current.getByRole('button',{name:await t('Toggle selected candidate'),exact:true}).click()
   const cp=pending('pixel_refinement.diagnostic_preview');await current.getByRole('button',{name:await t('Preview selected cleanup'),exact:true}).click();const sourceReviewed=await done(cp)
   assert.equal(sourceReviewed.result.changedPixels,1);assert.equal(sourceReviewed.version,currentBefore.version)
   const cs=pending('pixel_refinement.diagnostic_create_copy');await current.getByRole('button',{name:await t('Save reviewed pixel cleanup copy'),exact:true}).click();const sourceSaved=await done(cs);await current.waitFor({state:'hidden'})
   const copied=(await api('asset.inspect',{assetId:sourceSaved.result.assetId})).result.asset
   for(const key of ['pivot','anchor','collision','pixelScale','width','height'])assert.deepEqual(copied[key],sourceMeta[key],key)
   assert.equal((await api('render.preview',{assetId:sourceSaved.result.assetId})).result.data,sourceReviewed.result.data)
   await change('history.undo')
   await page.evaluate(async id=>{const a=await import('/app.js');a.select(id);await a.load()},currentId)
   const currentAgain=await open(),beforeSwitch=await api('workspace.inspect')
   const ca=pending('pixel_refinement.diagnostic_inspect');await currentAgain.getByRole('button',{name:await t('Use current native asset'),exact:true}).click();await done(ca)
   const cartFile=await readFile('sample/asset-production-pro/pilot18-cart/cart-final.png')
   await currentAgain.getByLabel(await t('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:'Original uninstrumented cart.png',mimeType:'image/png',buffer:cartFile})
   const fp=pending('pixel_refinement.diagnostic_inspect');await currentAgain.getByRole('button',{name:await t('Inspect diagnostic marks'),exact:true}).click();const fromFile=await done(fp)
   assert.notEqual(fromAsset.result.sourceSha256,fromFile.result.sourceSha256);assert.equal(fromFile.result.counts.partialAlpha.total,0)
   assert.equal((await api('workspace.inspect')).version,beforeSwitch.version)
   assert.equal((await api('render.preview',{assetId:currentId})).result.data,sourcePreview.result.data)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',actualInstrumentedCart:true,protectedShadow:shadow,selectedSpeck:remove,preservedIsolatedSpeck:isolated,exactUnselectedRGBA:true,currentAssetSource:true,currentMetadataPreserved:true,explicitSourceSwitch:true,explicitPointer:true,reviewReadOnly:true,reviewInvalidated:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: native diagnostic marks, manual selected cleanup, preserved shadow and Undo EN1440 + AZ390.')
}finally{await browser.close()}
