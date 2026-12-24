import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-style-adapt-browser');await mkdir(out,{recursive:true})
const tree=await readFile('sample/reference-to-game-holdouts/tree.png'),rock=await readFile('sample/reference-to-game-holdouts/rock.png')
const treeParts=[{name:'Foliage',allowedColors:['#4a952d','#2b6e4e','#153128'],seeds:[{x:14,y:7},{x:12,y:18},{x:23,y:23}]},{name:'Bark',allowedColors:['#600a57','#31062d','#7f1938','#9e2919'],seeds:[{x:12,y:25},{x:18,y:28},{x:7,y:24}]}]
const ramps={leaves:['#28483d','#3e6548','#58804d','#79a15a'],bark:['#342a32','#503c42','#694936','#896047'],stone:['#51505b','#6b6870','#8a8580','#ada49a']}
const palette=Object.values(ramps).flat()
const rejectedRamps={...ramps,bark:['#694936','#896047','#b47b52','#d9a36a']}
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
   const imported=await importPng('Heldout tree',tree)
   const base=await api('workspace.inspect'),args={assetId:imported.id,layerId:imported.layers[0].id,parts:treeParts,excluded:[{x:16,y:3}],expectedVersion:base.version}
   const separatedPreview=await api('reference_segmentation.preview',args);assert.equal(separatedPreview.result.status,'ready')
   const separated=await change('reference_segmentation.apply',{...args,fingerprint:separatedPreview.result.fingerprint,approved:true},true)
   const sourceId=separated.assetId,original=(await api('render.preview',{assetId:sourceId})).result.data
   // Retain a reproducible rejected preview; do not apply the pale-bark candidate.
   await change('style.update',{patch:{palette:Object.values(rejectedRamps).flat(),materials:rejectedRamps,locked:true}})
   const rejectedVersion=(await api('workspace.inspect')).version
   const rejected=await api('reference_style.adapt_preview',{assetId:sourceId,parts:[{layerId:separated.parts[0].layerId,projectMaterial:'leaves',mode:'auto'},{layerId:separated.parts[1].layerId,projectMaterial:'bark',mode:'auto'}],expectedVersion:rejectedVersion})
   assert.ok(rejected.result.reversedEdges.count>0);assert.equal((await api('workspace.inspect')).version,rejectedVersion)
   await writeFile(join(out,'tree-rejected-pale-'+width+'.png'),Buffer.from(rejected.result.after,'base64'))
   await change('style.update',{patch:{palette,materials:ramps,locked:true}})
   const before=await api('workspace.inspect'),sourceMeta=(await api('asset.inspect',{assetId:sourceId})).result.asset,d=await open()
   await selectLayer(d,0,separated.parts[0].layerId);await d.getByLabel(await t('Profile material'),{exact:true}).nth(0).selectOption('leaves')
   await (await btn(d,'Add another part')).click()
   await selectLayer(d,1,separated.parts[1].layerId);await d.getByLabel(await t('Profile material'),{exact:true}).nth(1).selectOption('bark');await d.getByLabel(await t('Tone mapping mode'),{exact:true}).nth(1).selectOption('absolute-lightness')
   const pr=pending('reference_style.adapt_preview');await (await btn(d,'Preview full material adaptation')).click();const reviewed=await done(pr)
   assert.equal(reviewed.version,before.version);assert.equal(reviewed.result.before,original);assert.equal(reviewed.result.changedPixels,528)
   assert.equal(reviewed.result.paletteConforming,false);assert.ok(reviewed.result.warnings.includes('retained-colors-outside-locked-palette'));assert.equal(reviewed.result.reversedEdges.count,0);assert.ok(!reviewed.result.warnings.includes('adjacent-lightness-reversal'))
   const A=decode(Buffer.from(reviewed.result.before,'base64')),B=decode(Buffer.from(reviewed.result.after,'base64'));assert.equal(A.w,B.w);assert.equal(A.h,B.h)
   for(let i=0;i<A.data.length;i+=4){assert.equal(A.data[i+3],B.data[i+3]);if(A.data.subarray(i,i+3).toString('hex')==='020202')assert.deepEqual(A.data.subarray(i,i+4),B.data.subarray(i,i+4))}
   const apply=await btn(d,'Save material-adapted editable copy')
   await d.getByAltText(await t('Material after'),{exact:true}).waitFor();assert.ok(await apply.isDisabled())
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4')
   await d.getByLabel(await t('Show changed pixel mask'),{exact:true}).check();await d.getByAltText(await t('Changed pixel mask'),{exact:true}).waitFor()
   await d.getByAltText(await t('Material before'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'tree-style-preview-'+width+'.png')})
   await writeFile(join(out,'tree-before-'+width+'.png'),Buffer.from(reviewed.result.before,'base64'))
   await writeFile(join(out,'tree-after-'+width+'.png'),Buffer.from(reviewed.result.after,'base64'))
   await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check();assert.ok(await apply.isEnabled())
   // Changing the actual mode invalidates previous approval.
   await d.getByLabel(await t('Tone mapping mode'),{exact:true}).nth(0).selectOption('absolute-lightness');assert.ok(await apply.isDisabled())
   await d.getByLabel(await t('Tone mapping mode'),{exact:true}).nth(0).selectOption('auto')
   const pr2=pending('reference_style.adapt_preview');await (await btn(d,'Preview full material adaptation')).click();const again=await done(pr2);assert.equal(again.result.fingerprint,reviewed.result.fingerprint)
   await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check()
   const sv=pending('reference_style.adapt_apply');await apply.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.after)
   assert.equal((await api('render.preview',{assetId:sourceId})).result.data,original);assert.deepEqual((await api('workspace.inspect')).result.style.palette,before.result.style.palette)
   const copied=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset;for(const k of ['pivot','anchor','width','height','collision'])assert.deepEqual(copied[k],sourceMeta[k])
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   // One-part actual rock: explicit outline pin from inspected swatch.
   const r=await importPng('Heldout rock',rock),rb=await api('workspace.inspect'),rd=await open();await selectLayer(rd,0,r.layers[0].id)
   await rd.getByLabel(await t('Profile material'),{exact:true}).selectOption('stone')
   await rd.getByText(await t('Preserve source and outline colors'),{exact:true}).click()
   await rd.getByLabel((await t('Outline'))+' #020202',{exact:true}).check()
   const rpr=pending('reference_style.adapt_preview');await (await btn(rd,'Preview full material adaptation')).click();const rr=await done(rpr)
   assert.equal(rr.version,rb.version);assert.equal(rr.result.parts[0].outlineColors[0],'#020202');assert.ok(rr.result.parts[0].metrics.pinnedPixels>0)
   const X=decode(Buffer.from(rr.result.before,'base64')),Y=decode(Buffer.from(rr.result.after,'base64'));for(let i=0;i<X.data.length;i+=4)if(X.data.subarray(i,i+3).toString('hex')==='020202')assert.deepEqual(X.data.subarray(i,i+4),Y.data.subarray(i,i+4))
   await rd.getByAltText(await t('Material after'),{exact:true}).waitFor();await rd.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4');await rd.getByAltText(await t('Material after'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'rock-style-preview-'+width+'.png')})
   await writeFile(join(out,'rock-after-'+width+'.png'),Buffer.from(rr.result.after,'base64'))
   await rd.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check()
   const rs=pending('reference_style.adapt_apply');await (await btn(rd,'Save material-adapted editable copy')).click();const rockSaved=await done(rs);await rd.waitFor({state:'hidden'});assert.equal(rockSaved.version,rb.version+1)
   assert.equal((await api('render.preview',{assetId:rockSaved.result.assetId})).result.data,rr.result.after)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',treeExternal:true,rejectedPaleBarkReversals:rejected.result.reversedEdges.count,treeChangedPixels:reviewed.result.changedPixels,treeReversed:reviewed.result.reversedEdges,treeCollapsed:reviewed.result.collapseFraction,treeOutsidePalette:reviewed.result.outsideProjectPalettePixels,rockExternal:true,rockChangedPixels:rr.result.changedPixels,rockPinnedPixels:rr.result.parts[0].metrics.pinnedPixels,reviewConsent:true,reviewInvalidated:true,exactCopy:true,metadataPreserved:true,sourceAndPaletteUnchanged:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: real heldout tree and rock full material adaptation, EN1440 + AZ390.')
}finally{await browser.close()}
