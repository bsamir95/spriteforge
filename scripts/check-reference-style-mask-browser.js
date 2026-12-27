// Actual EN desktop/AZ mobile viewport test of the existing adaptation dialog.
import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-style-mask-browser');await mkdir(out,{recursive:true})
const original=await readFile('sample/pro-reference-environment-fit/forge-64color.png')
const src=decode(original),colors=[...new Set(Array.from({length:src.w*src.h},(_,i)=>i*4).filter(i=>src.data[i+3]===255).map(i=>'#'+src.data.subarray(i,i+3).toString('hex')))]
const ramps={wood:['#342a32','#694936','#b47b52','#eac58a'],stone:['#342a32','#51505b','#8a8580','#d1c5b0']}
const palette=[...new Set(Object.values(ramps).flat())]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const reports=[]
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
   const waitReady=()=>page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog')?.hasAttribute('aria-busy'))
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'forge-reference.png',mimeType:'image/png',buffer:original});const {asset}= (await done(imp)).result,assetId=asset.id,layerId=asset.layers[0].id
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),assetId)
   await change('style.update',{patch:{palette,materials:ramps,locked:true}})
   const saveMask=async(name,polygon)=>{
    await change('selection.polygon',{assetId,points:polygon})
    const recipe={assetId,layerIds:[layerId],colors,ownership:'topmost',combine:'intersect'}
    const p=(await api('material_masks.preview',recipe)).result
    return (await change('material_masks.save',{...recipe,name,fingerprint:p.fingerprint})).maskId
   }
   const roof=await saveMask('Slate roof',[[35,19],[88,19],[92,23],[72,48],[23,48],[31,32]])
   const door=await saveMask('Timber door',[[38,62],[50,62],[50,81],[38,81]])
   await change('selection.create_mask',{assetId,mode:'rectangle',x:54,y:25,width:2,height:2})
   await change('protected_regions.save',{assetId,name:'Slate fixed detail'})
   await change('selection.create_mask',{assetId,mode:'clear'})
   const source=(await api('render.preview',{assetId})).result.data,sourceMasks=(await api('material_masks.list',{assetId})).result.masks
   const baseline=await api('workspace.inspect')
   const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page)
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Adapt full material tones'),exact:true}).click()
   const dialog=page.getByRole('dialog',{name:await t('Adapt full material tones'),exact:true});await dialog.waitFor();await waitReady()
   const fld=async(key,index=0)=>dialog.getByLabel(await t(key),{exact:true}).nth(index)
   const btn=async key=>dialog.getByRole('button',{name:await t(key),exact:true})
   const select=async(key,index,value)=>{const req=pending('reference_style.swatches');await (await fld(key,index)).selectOption(value);const r=await done(req);await waitReady();return r.result}
   const entire=await select('Layer',0,layerId)
   const scoped=await select('Material mask scope',0,roof)
   assert.ok(scoped.uniqueColors<entire.uniqueColors)
   await (await fld('Profile material')).selectOption('stone')
   await (await btn('Add another part')).click()
   await select('Layer',1,layerId);await select('Material mask scope',1,door);await (await fld('Profile material',1)).selectOption('wood')
   const pr=pending('reference_style.adapt_preview');await (await btn('Preview full material adaptation')).click();const reviewed=await done(pr);await waitReady()
   assert.equal(reviewed.version,baseline.version);assert.equal(reviewed.result.before,source)
   assert.deepEqual(reviewed.result.parts.map(r=>r.materialMaskId),[roof,door])
   assert.ok(reviewed.result.parts[0].metrics.protectedPixels>0)
   await dialog.getByAltText(await t('Material after'),{exact:true}).waitFor()
   const apply=await btn('Save material-adapted editable copy')
   assert.ok(await apply.isDisabled());await (await fld('I reviewed the color changes and warnings')).check();assert.ok(await apply.isEnabled())
   // Changing the chosen scope invalidates the reviewed fingerprint. A
   // duplicated named role is rejected before any write.
   await select('Material mask scope',1,roof);assert.ok(await apply.isDisabled())
   await (await btn('Preview full material adaptation')).click();await waitReady()
   assert.equal((await api('workspace.inspect')).version,baseline.version);assert.ok(await apply.isDisabled())
   await select('Material mask scope',1,door)
   const againP=pending('reference_style.adapt_preview');await (await btn('Preview full material adaptation')).click();const again=await done(againP);await waitReady()
   assert.equal(again.result.fingerprint,reviewed.result.fingerprint)
   await dialog.getByAltText(await t('Material after'),{exact:true}).waitFor()
   await dialog.getByAltText(await t('Material before'),{exact:true}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'scope-preview-'+width+'.png')})
   await (await fld('I reviewed the color changes and warnings')).check()
   const save=pending('reference_style.adapt_apply');await apply.click();const saved=await done(save);await dialog.waitFor({state:'hidden'})
   assert.equal(saved.version,baseline.version+1)
   const copied=saved.result.assetId
   assert.equal((await api('render.preview',{assetId:copied})).result.data,reviewed.result.after)
   assert.equal((await api('render.preview',{assetId})).result.data,source)
   assert.deepEqual((await api('material_masks.list',{assetId:copied})).result.masks,sourceMasks)
   const a=(await api('asset.inspect',{assetId:copied})).result.asset;assert.equal(a.layers.length,1)
   await change('history.undo')
   assert.equal((await api('workspace.inspect')).result.assets.length,baseline.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   reports.push({width,locale:az?'az':'en',source:'forge native 64-color reference',parts:reviewed.result.parts.map(p=>({name:p.materialMaskName,pixels:p.materialMaskPixels,protected:p.metrics.protectedPixels})),changedPixels:reviewed.result.changedPixels,scopedSwatches:scoped.uniqueColors,wholeLayerSwatches:entire.uniqueColors,exactPreviewCopy:true,sourceAndMasksPreserved:true,oneUndo:true,duplicateRejected:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(reports,null,2)+'\n')
 console.log('PASS: existing Adapt dialog, same layer two named material roles, EN1440 + AZ390')
}finally{await browser.close()}
