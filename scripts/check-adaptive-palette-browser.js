import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/adaptive-palette-browser');await mkdir(out,{recursive:true})
const cart=await readFile('sample/asset-production-pro/pilot18-cart/cart-final.png')
const source=decode(cart)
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
   const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const choose=async id=>page.evaluate(async id=>{const a=await import('/app.js');a.select(id);await a.load()},id)
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry')
    if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Adaptive shared palette'),exact:true}).click()
    return page.getByRole('dialog',{name:await t('Adaptive shared palette'),exact:true})
   }
   // Actual PNG upload for native authored cart; palette deliberately selected
   // from the source material roles, not generated.
   const imp=pending('image.import')
   await page.locator('#import').setInputFiles({name:'Native handcart.png',mimeType:'image/png',buffer:cart})
   const imported=await done(imp),assetId=imported.result.assetId
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),assetId)
   const pinned='#e5ca9a'
   const allowed=['#4d5942','#302e32','#3d3737','#624a39','#8d6849','#b58c5e','#7a5145','#cb9264','#e5ca9a','#737d77']
   await change('style.update',{patch:{locked:true,palette:allowed}})
   const before=await api('workspace.inspect'),d=await open(),btn=async key=>d.getByRole('button',{name:await t(key),exact:true})
   await d.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('8')
   await d.getByLabel(await t('Pinned source colors'),{exact:true}).fill(pinned)
   const pre=pending('pixel_refinement.palette_preview');await (await btn('Preview shared palette')).click();const reviewed=await done(pre)
   assert.equal(reviewed.version,before.version);assert.ok(reviewed.result.palette.includes(pinned));assert.ok(reviewed.result.palette.length<=8);assert.ok(reviewed.result.palette.every(c=>allowed.includes(c)))
   const A=decode(Buffer.from(reviewed.result.before,'base64')),B=decode(Buffer.from(reviewed.result.data,'base64'))
   assert.deepEqual(A,source);assert.equal(A.w,B.w);assert.equal(A.h,B.h)
   for(let i=3;i<A.data.length;i+=4)assert.equal(A.data[i],B.data[i])
   await d.getByAltText(await t('Reduced palette frame'),{exact:true}).waitFor()
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption(az?'2':'4')
   await d.locator('.refinement-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'cart-review-'+width+'.png')})
   await writeFile(join(out,'cart-native-before-'+width+'.png'),Buffer.from(reviewed.result.before,'base64'));await writeFile(join(out,'cart-native-after-'+width+'.png'),Buffer.from(reviewed.result.data,'base64'))
   await d.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('7');assert.ok(await (await btn('Save reduced palette copy')).isDisabled())
   await d.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('8')
   const pre2=pending('pixel_refinement.palette_preview');await (await btn('Preview shared palette')).click();const re=await done(pre2);assert.equal(re.result.data,reviewed.result.data)
   const sv=pending('pixel_refinement.palette_create_copy');await (await btn('Save reduced palette copy')).click();const saved=await done(sv);await d.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.data)
   assert.equal((await api('render.preview',{assetId})).result.data,reviewed.result.before)
   assert.deepEqual((await api('workspace.inspect')).result.style.palette,before.result.style.palette)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   // Browser frame switch on existing actual animated sample, unlocked.
   await change('style.update',{patch:{locked:false}});await choose('campfire')
   const anim=(await api('asset.inspect',{assetId:'campfire'})).result.asset
   assert.ok(anim.frames.length>1)
   const ap=await open(),ab=async key=>ap.getByRole('button',{name:await t(key),exact:true})
   await ap.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('10')
   await ap.getByLabel(await t('Allow raster copy'),{exact:true}).check()
   const f0=pending('pixel_refinement.palette_preview');await (await ab('Preview shared palette')).click();const a0=await done(f0)
   await ap.getByLabel(await t('Palette preview frame'),{exact:true}).selectOption('1')
   assert.ok(await (await ab('Save reduced palette copy')).isDisabled())
   const f1=pending('pixel_refinement.palette_preview');await (await ab('Preview shared palette')).click();const a1=await done(f1);assert.deepEqual(a1.result.palette,a0.result.palette)
   assert.equal(a1.result.metrics.frameCount,anim.frames.length);assert.equal(a1.result.metrics.previewFrame,1)
   await ap.getByAltText(await t('Reduced palette frame'),{exact:true}).waitFor();await page.screenshot({path:join(out,'animation-review-'+width+'.png')})
   const as=pending('pixel_refinement.palette_create_copy');await (await ab('Save reduced palette copy')).click();const asaved=await done(as);await ap.waitFor({state:'hidden'})
   const newAnim=(await api('asset.inspect',{assetId:asaved.result.assetId})).result.asset;assert.equal(newAnim.frames.length,anim.frames.length)
   assert.deepEqual(newAnim.frames.map(f=>f.duration),anim.frames.map(f=>f.duration))
   assert.equal((await api('render.preview',{assetId:asaved.result.assetId,frame:0})).result.data,a0.result.data)
   assert.equal((await api('render.preview',{assetId:asaved.result.assetId,frame:1})).result.data,a1.result.data)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',cartActual:true,lockedPalette:true,pinPreserved:true,nativeAlphaExact:true,oneUndo:true,sourceUnchanged:true,paletteUnchanged:true,reviewInvalidated:true,animationSharedPalette:true,animationMetadata:true,noOverflow:true,cartMetrics:reviewed.result.metrics,animationMetrics:a1.result.metrics})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: real native handcart locked palette and animated shared palette, EN1440 + AZ390.')
}finally{await browser.close()}
