import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/seeded-segmentation-browser');await mkdir(out,{recursive:true})
const path=process.argv[3]??'sample/asset-production-pro/pilot18-cart/cart-final.png'
const cart=await readFile(path),source=decode(cart)
const recipe=process.argv[4]?JSON.parse(await readFile(process.argv[4],'utf8')):{parts:[{name:'Canopy cloth',seeds:[{x:20,y:13},{x:37,y:17}]},{name:'Timber body',seeds:[{x:43,y:34},{x:35,y:32}]}]}
const flat=bitmap(11,5);for(let y=0;y<5;y++)for(let x=0;x<11;x++)set(flat,x,y,color('#9e4c2f'))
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
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const importPng=async (name,bytes)=>{const imp=pending('image.import');await page.locator('#import').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:bytes});const imported=await done(imp);const id=imported.result.assetId
    await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id);return imported.result.asset}
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Separate marked material parts'),exact:true}).click();return page.getByRole('dialog',{name:await t('Separate marked material parts'),exact:true})}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   const coords=async(d,x,y)=>{await d.getByLabel(await t('Native X coordinate'),{exact:true}).fill(String(x));await d.getByLabel(await t('Native Y coordinate'),{exact:true}).fill(String(y));await (await btn(d,'Mark native coordinate')).click()}
   const seed=async(d,img,p,w,h)=>{await img.scrollIntoViewIfNeeded();const box=await img.boundingBox(),position={x:(p.x+.5)*box.width/w,y:(p.y+.5)*box.height/h};if(az)await img.tap({position});else await img.click({position})}
   const a=await importPng('Actual material source',cart),before=await api('workspace.inspect')
   const d=await open(),im=d.getByAltText(await t('Source layer for marking parts'),{exact:true})
   await im.waitFor();await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption(az?'2':'4')
   await page.waitForFunction(()=>!document.querySelector('.reference-segmentation-dialog').hasAttribute('aria-busy'))
   for(const [i,p]of recipe.parts.entries()){
    if(i>=2)await (await btn(d,'Add another marked part')).click()
    await d.getByLabel(await t('Part {number} name',{number:i+1}),{exact:true}).fill(p.name)
    await d.getByLabel(await t('Active marked part'),{exact:true}).selectOption(String(i))
    if(p.allowedColors){
      // Explicit initial swatch via native pointer/tap, then user-provided exact allowlist.
      await d.getByLabel(await t('Mark mode'),{exact:true}).selectOption('color')
      await seed(d,im,p.seeds[0],source.w,source.h)
      assert.ok(await d.getByLabel(await t('Restrict part {number} to chosen colors',{number:i+1}),{exact:true}).isChecked())
      const allowed=d.getByLabel(await t('Part {number} allowed colors',{number:i+1}),{exact:true})
      assert.ok((await allowed.inputValue()).includes('#'))
      await allowed.fill(p.allowedColors.join(', '))
      await d.getByLabel(await t('Mark mode'),{exact:true}).selectOption('seed')
    }
    for(const [j,point]of p.seeds.entries()){
      if(j===0)await seed(d,im,point,source.w,source.h);else await coords(d,point.x,point.y)
    }
   }
   if(recipe.excluded?.length){await d.getByLabel(await t('Mark mode'),{exact:true}).selectOption('exclude');for(const point of recipe.excluded)await coords(d,point.x,point.y)}
   assert.ok(await (await btn(d,'Save marked parts copy')).isDisabled())
   const shared=d.getByLabel(await t('Keep shared colors unassigned'),{exact:true})
   assert.equal(await shared.isChecked(),false)
   if(recipe.sharedColorPolicy==='residual'){
    await shared.check();assert.ok(await (await btn(d,'Preview marked separation')).isEnabled())
   }
   const pr=pending('reference_segmentation.preview');await (await btn(d,'Preview marked separation')).click();const p=await done(pr)
   assert.equal(p.version,before.version);assert.equal(p.result.status,'ready',JSON.stringify(p.result.counts));assert.ok(p.result.parts.every(k=>k.pixels>k.seeds.length))
   assert.ok(p.result.counts.residualPixels>0);assert.equal(p.result.counts.sourcePixels,p.result.counts.assignedPixels+p.result.counts.residualPixels)
   const expected=await api('reference_segmentation.preview',{assetId:a.id,layerId:a.layers[0].id,parts:recipe.parts,excluded:recipe.excluded??[],...(recipe.sharedColorPolicy?{sharedColorPolicy:recipe.sharedColorPolicy}:{}),expectedVersion:before.version})
   assert.equal(expected.result.data,p.result.data)
   if(recipe.sharedColorPolicy==='residual'){
    assert.equal(p.result.sharedColorPolicy,'residual')
    assert.ok(p.result.counts.sharedColorPixels>0)
    assert.ok((await d.locator('.segmentation-metrics').innerText()).includes(await t('Shared-color residual pixels')))
    await shared.uncheck();assert.ok(await (await btn(d,'Save marked parts copy')).isDisabled());await shared.check()
    const strict=pending('reference_segmentation.preview');await (await btn(d,'Preview marked separation')).click();assert.equal((await done(strict)).result.fingerprint,p.result.fingerprint)
   }
   await d.getByAltText(await t('Marked part segmentation preview'),{exact:true}).waitFor();await d.locator('.refinement-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'actual-segmentation-'+width+'.png')})
   await writeFile(join(out,'actual-overlay-'+width+'.png'),Buffer.from(p.result.data,'base64'))
   assert.doesNotMatch(await d.locator('.segmentation-metrics').innerText(),/\{(?:count|total|editable)\}/)
   await d.getByLabel(await t('Part {number} name',{number:1}),{exact:true}).fill(recipe.parts[0].name+' renamed')
   assert.ok(await (await btn(d,'Save marked parts copy')).isDisabled())
   await d.getByLabel(await t('Part {number} name',{number:1}),{exact:true}).fill(recipe.parts[0].name)
   const pr2=pending('reference_segmentation.preview');await (await btn(d,'Preview marked separation')).click();const again=await done(pr2);assert.equal(again.result.fingerprint,p.result.fingerprint)
   const sv=pending('reference_segmentation.apply');await (await btn(d,'Save marked parts copy')).click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:saved.result.assetId})).result.data,'base64')).data,source.data)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:a.id})).result.data,'base64')).data,source.data)
   for(const part of saved.result.parts){
    const layer=decode(Buffer.from((await api('render.preview',{assetId:saved.result.assetId,layerId:part.layerId})).result.data,'base64'))
    for(const s of part.seeds)assert.deepEqual(get(layer,s.x,s.y),get(source,s.x,s.y))
    if(part.allowedColors)for(let i=0;i<layer.data.length;i+=4)if(layer.data[i+3])assert.ok(part.allowedColors.includes('#'+layer.data.subarray(i,i+3).toString('hex')),'unapproved material color')
   }
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   // Flat field deliberately has no boundary evidence: abstain, then recover
   // only after the user's explicit five native barrier points.
   const f=await importPng('Controlled flat field',png(flat)),flatBefore=await api('workspace.inspect'),fd=await open()
   await page.waitForFunction(()=>!document.querySelector('.reference-segmentation-dialog').hasAttribute('aria-busy'))
   await fd.getByLabel(await t('Active marked part'),{exact:true}).selectOption('0');await coords(fd,1,2)
   await fd.getByLabel(await t('Active marked part'),{exact:true}).selectOption('1');await coords(fd,9,2)
   const abst=pending('reference_segmentation.preview');await (await btn(fd,'Preview marked separation')).click();const refused=await done(abst);assert.equal(refused.result.status,'abstain');assert.equal(refused.result.reason,'insufficient-boundary-evidence');assert.ok(await (await btn(fd,'Save marked parts copy')).isDisabled())
   await page.screenshot({path:join(out,'flat-abstention-'+width+'.png')})
   await fd.getByLabel(await t('Mark mode'),{exact:true}).selectOption('exclude')
   for(let y=0;y<5;y++)await coords(fd,5,y)
   const barrier=pending('reference_segmentation.preview');await (await btn(fd,'Preview marked separation')).click();const accepted=await done(barrier)
   assert.equal(accepted.result.status,'ready');assert.equal(accepted.result.counts.excludedPixels,5);assert.equal(accepted.result.counts.assignedPixels,50);assert.equal(accepted.version,flatBefore.version)
   await fd.getByAltText(await t('Marked part segmentation preview'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'flat-barrier-'+width+'.png')})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',source:path,parts:p.result.parts,counts:p.result.counts,manualSeeds:true,explicitColorRestriction:recipe.parts.some(p=>p.allowedColors),sharedColorPolicy:recipe.sharedColorPolicy??'local',explicitBarrier:true,abstention:true,readOnlyPreview:true,exactComposite:true,sourceUnchanged:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: actual native seeded separation, explicit barrier, ambiguity abstention and exact copy EN1440 + AZ390.')
}finally{await browser.close()}
