import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,set,color,decode,png} from '../core/raster.js'
import {testServer} from './test-server.js'
import {studio} from '../sdk.js'
import {fixtures,harmonicFixture} from './reference-06-readiness/harmonic-grid-fixtures.js'

const out=resolve(process.argv[2]??'output/approx-grid-browser');await mkdir(out,{recursive:true})
const lines=['..aa.....','.abca....','aabbca...','a.scca..d','aaabbc.dd','.abbddddd','...dd.d..']
const inks={a:'#724d32',b:'#778a59',c:'#e1ad62',d:'#4a6c79',s:'#4a6c7980'}
const native=bitmap(9,7),scaled=bitmap(57,47),k=6
for(let y=0;y<7;y++)for(let x=0;x<9;x++)if(lines[y][x]!=='.')set(native,x,y,color(inks[lines[y][x]]))
for(let y=0;y<42;y++)for(let x=0;x<54;x++){
 const off=(Math.floor(y/k)*9+Math.floor(x/k))*4;scaled.data.set(native.data.subarray(off,off+4),((y+2)*57+x+1)*4)
}
set(scaled,2*k+2,3*k+3,[74,108,121,127]);set(scaled,2*k+2,2*k+3,[115,78,51,255])
const imageFile={name:'corrupted-nearest-neighbor.png',mimeType:'image/png',buffer:png(scaled)}
const flat=bitmap(32,32);flat.data.fill(255)
const flatFile={name:'flat-no-grid.png',mimeType:'image/png',buffer:png(flat)}
const fixtureApp=studio({database:':memory:'})
const harmonic=await harmonicFixture(fixtureApp,fixtures[0]);fixtureApp.close()
const harmonicFile={name:'controlled-harmonic-corruption.png',mimeType:'image/png',buffer:Buffer.from(harmonic.data,'base64')}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:980},hasTouch:az})
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});page.setDefaultTimeout(15000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForSelector('#reference-studio-entry',{state:'attached'});await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry')
    if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page)
    await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Review approximate pixel grid'),exact:true}).click()
    return page.getByRole('dialog',{name:await t('Review approximate pixel grid'),exact:true})
   }
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
   const before=await api('workspace.inspect'),panel=await open(),button=async key=>panel.getByRole('button',{name:await t(key),exact:true})
   const file=panel.getByLabel(await t('Reference PNG or JPEG file'),{exact:true})
   const ack=panel.getByRole('checkbox',{name:await t('Acknowledge approximate pixel loss'),exact:true})
   const inspect=async f=>{await file.setInputFiles(f);const wait=pending('pixel_refinement.approx_grid_inspect');await (await button('Inspect approximate grid')).click();return done(wait)}
   const preview=async()=>{const wait=pending('pixel_refinement.approx_grid_preview');await (await button('Preview approximate grid')).click();const r=await done(wait);await ack.waitFor();return r}
   const save=await button('Save approximate editable copy')
   const scan=await inspect(imageFile)
   assert.equal(scan.result.status,'ambiguous');assert.deepEqual(scan.result.candidates.map(c=>c.scale),[6,3,2]);assert.equal(scan.version,before.version)
   await panel.getByRole('radio').first().waitFor()
   assert.equal(await panel.locator('input[type=radio]:checked').count(),0);assert.ok(await save.isDisabled())
   await panel.getByRole('radio').first().check()
   const r=await preview()
   assert.equal(r.version,before.version);assert.equal(r.result.loss.changedPixels,2)
   assert.equal(r.result.loss.alphaChangedPixels,1);assert.deepEqual(decode(Buffer.from(r.result.data,'base64')),native)
   assert.ok(await save.isDisabled());assert.equal(await ack.isChecked(),false)
   await panel.getByLabel(await t('Matched comparison zoom'),{exact:true}).selectOption('4')
   const sizes=await panel.evaluate(el=>{
    const images=el.querySelectorAll('.refinement-pictures img')
    return {crop:[images[0].parentElement.clientWidth,images[0].parentElement.clientHeight],recovered:[images[1].width,images[1].height],native:[images[2].width,images[2].height]}
   })
   assert.deepEqual(sizes.crop,[216,168]);assert.deepEqual(sizes.recovered,sizes.crop);assert.deepEqual(sizes.native,[9,7])
   await panel.locator('.refinement-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'approx-matched-'+width+'.png')})
   await ack.check();assert.ok(await save.isEnabled())
   await save.evaluate(button=>Promise.all(button.getAnimations().map(a=>a.finished)))
   await page.screenshot({path:join(out,'approx-ack-'+width+'.png')})
   // Reselecting invalidates preview AND acknowledgement.
   await panel.getByRole('radio').nth(1).check();assert.ok(await save.isDisabled())
   await panel.getByRole('radio').first().check();await preview();assert.equal(await ack.isChecked(),false)
   // New source invalidates reviewed save and no candidate silently persists.
   const abstain=await inspect(flatFile);assert.equal(abstain.result.status,'abstain');assert.ok(await save.isDisabled())
   await page.screenshot({path:join(out,'approx-abstain-'+width+'.png')})
   await inspect(imageFile);await panel.getByRole('radio').first().check();await preview()
   await ack.check();await panel.getByLabel(await t('Asset name'),{exact:true}).fill('Approx review '+width)
   const wait=pending('pixel_refinement.approx_grid_create_copy');await save.click();const saved=await done(wait);await panel.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal(saved.result.asset.pixelScale,1);assert.equal(saved.result.asset.layers.length,1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,r.result.data)
   await writeFile(join(out,'approx-native-'+width+'.png'),Buffer.from(r.result.data,'base64'))
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)

   // Independent write updates the project version. The stale preview must
   // not authorize create-copy even with explicit acknowledgement.
   const stale=await open(),staleFile=stale.getByLabel(await t('Reference PNG or JPEG file'),{exact:true})
   await staleFile.setInputFiles(imageFile);const p1=pending('pixel_refinement.approx_grid_inspect')
   await stale.getByRole('button',{name:await t('Inspect approximate grid'),exact:true}).click();await done(p1)
   await stale.getByRole('radio').first().check();const p2=pending('pixel_refinement.approx_grid_preview')
   await stale.getByRole('button',{name:await t('Preview approximate grid'),exact:true}).click();await done(p2)
   await stale.getByRole('checkbox',{name:await t('Acknowledge approximate pixel loss'),exact:true}).check()
   await change('style.update',{patch:{palette:['#000000'],locked:true}})
   const changed=await api('workspace.inspect')
   await stale.getByRole('button',{name:await t('Save approximate editable copy'),exact:true}).click()
   await page.waitForFunction(text=>document.querySelector('.approx-grid-dialog [role=status]')?.textContent===text,await t('Project changed; inspect the grid again.'))
   assert.equal((await api('workspace.inspect')).version,changed.version)
   assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const overflow=await stale.evaluate(el=>el.scrollWidth<=el.clientWidth+2)
   assert.ok(overflow);assert.deepEqual(errors,[])
   await stale.getByRole('button',{name:await t('Close'),exact:true}).click()
   const mixed=await open(),mixedFile=mixed.getByLabel(await t('Reference PNG or JPEG file'),{exact:true})
   const mixedOption=mixed.getByRole('checkbox',{name:await t('Review coarser lossy grid alternatives'),exact:true})
   const mixedScan=mixed.getByRole('button',{name:await t('Inspect approximate grid'),exact:true})
   const mixedPreview=mixed.getByRole('button',{name:await t('Preview approximate grid'),exact:true})
   const mixedSave=mixed.getByRole('button',{name:await t('Save approximate editable copy'),exact:true})
   const mixedAck=mixed.getByRole('checkbox',{name:await t('Acknowledge approximate pixel loss'),exact:true})
   async function mixedInspect(){const wait=pending('pixel_refinement.approx_grid_inspect');await mixedScan.click();return done(wait)}
   await mixedFile.setInputFiles(harmonicFile);assert.equal(await mixedOption.isChecked(),false)
   const exactFirst=await mixedInspect();assert.equal(exactFirst.result.reason,'exact-grid-available')
   assert.equal(await mixed.getByRole('radio').count(),0)
   await mixedOption.check();const alternate=await mixedInspect()
   assert.equal(alternate.result.status,'ambiguous');assert.deepEqual(alternate.result.exactGridScales,[2])
   await mixed.getByText(await t('A loss-free grid also exists. The coarser option deliberately loses detail. Select and review it only if intended.'),{exact:true}).waitFor()
   await mixed.getByRole('radio').first().check()
   const mp=pending('pixel_refinement.approx_grid_preview');await mixedPreview.click();const mr=await done(mp)
   assert.deepEqual(decode(Buffer.from(mr.result.data,'base64')),harmonic.native)
   await mixedAck.check();assert.ok(await mixedSave.isEnabled())
   await page.screenshot({path:join(out,'harmonic-review-'+width+'.png')})
   await mixedOption.uncheck();assert.ok(await mixedSave.isDisabled())
   await mixedOption.check();await mixedInspect();await mixed.getByRole('radio').first().check()
   const mp2=pending('pixel_refinement.approx_grid_preview');await mixedPreview.click();await done(mp2);await mixedAck.check()
   const ms=pending('pixel_refinement.approx_grid_create_copy');await mixedSave.click();const copied=await done(ms)
   assert.equal((await api('render.preview',{assetId:copied.result.assetId})).result.data,mr.result.data)
   await mixed.waitFor({state:'hidden'})
   report.push({width,locale:az?'az':'en',ambiguousExplicit:true,readOnlyPreview:true,lossCounts:true,matchedSizes:sizes,
    acknowledgeRequired:true,selectionAndSourceInvalidated:true,oneUndo:true,abstain:true,staleVersionRejected:true,noOverflow:true,harmonicOptIn:true,harmonicExactWarning:true,harmonicCopyExact:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: EN1440 + AZ390 approximate pixel-grid review workflow.')
}finally{await browser.close()}
