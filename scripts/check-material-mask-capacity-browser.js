import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/material-mask-capacity-browser');await mkdir(out,{recursive:true})
const fixture=await readFile('sample/reference-visible-surface/mangrove2.png')
const known=JSON.parse(await readFile('sample/reference-visible-surface/organic-proof.json','utf8')),colors=known.reviewedColors
assert.equal(colors.length,149)
const server=await testServer();let browser;const report=[]
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 for(const width of [1440,390]){
  const az=width===390,page=await browser.newPage({viewport:{width,height:az?844:960},hasTouch:az})
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
   await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const completed=async event=>{const j=await(await event).json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version>=v),j.version);return j}
   const input=pending('image.import');await page.locator('#import').setInputFiles({name:'CC0 mangrove.png',mimeType:'image/png',buffer:fixture});const imported=await completed(input),assetId=imported.result.assetId
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),assetId)
   const original=(await api('render.preview',{assetId})).result.data,before=await api('workspace.inspect'),raw=decode(Buffer.from(original,'base64'))
   const source=decode(fixture);for(let i=0;i<source.data.length;i+=4){assert.equal(raw.data[i+3],source.data[i+3]);if(source.data[i+3])assert.equal(raw.data.readUInt32BE(i),source.data.readUInt32BE(i))}
   if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright')
   await click('properties');await click('materialBrushStudio')
   const d=page.getByRole('dialog',{name:await t('Material brush studio'),exact:true}),f=async key=>d.getByLabel(await t(key),{exact:true}),button=async key=>d.getByRole('button',{name:await t(key),exact:true})
   const field=d.locator('textarea').first(),preview=await button('Preview material mask'),save=await button('Save reviewed mask')
   await field.fill(colors.slice(0,80).join(', ')+'\n'+colors.slice(80).join('\n'));assert.equal((await field.inputValue()).split(/[\s,;]+/).length,149)
   await (await f('Use connected seed pixels')).uncheck()
   await (await f('Material mask name')).fill('Reviewed foliage all colors')
   const bad=Array.from({length:257},(_,i)=>'#'+i.toString(16).padStart(6,'0')).join('\n')
   await field.fill(bad);await preview.click();await d.getByText(await t('Choose 1–256 exact mask colors.'),{exact:true}).waitFor();assert.ok(await save.isDisabled())
   await field.fill(colors.join('\n'))
   const p=pending('material_masks.preview');await preview.click();const mask=await completed(p)
   assert.equal(mask.result.selectedPixels,384);assert.equal(mask.version,before.version)
   const binary=decode(Buffer.from(mask.result.mask,'base64'));let selected=0
   for(let i=0;i<raw.data.length;i+=4){const [r,g,b,a]=raw.data.subarray(i,i+4),eligible=a===255&&g>r&&r>b;assert.equal(!!binary.data[i+3],eligible);if(eligible)selected++}
   assert.equal(selected,384);assert.equal((await api('render.preview',{assetId})).result.data,original)
   await d.getByAltText(await t('Material mask overlay'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'mask-preview-'+width+'.png')})
   const ms=pending('material_masks.save');await save.click();const saved=await completed(ms);assert.equal(saved.version,before.version+1)
   await (await f('Saved material masks')).selectOption(saved.result.maskId)
   const ma=pending('material_masks.activate');await (await button('Activate mask selection')).click();const active=await completed(ma);assert.equal(active.version,saved.version+1)
   assert.equal((await api('asset.inspect',{assetId})).result.asset.hasSelection,true)
   await (await button('2. Material stamp')).click();const brush=(await f('Exact material colors')).filter({visible:true});assert.equal(await brush.inputValue(),'')
   await (await button('3. Material relief')).click();assert.equal(await (await f('Exact relief base colors')).inputValue(),'')
   assert.equal((await api('render.preview',{assetId})).result.data,original)
   assert.equal((await api('material_masks.list',{assetId})).result.masks.length,1)
   await writeFile(join(out,'mask-'+width+'.png'),Buffer.from(mask.result.mask,'base64'))
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({width,locale:az?'az':'en',colors:149,selectedPixels:384,foreignPixels:0,missingEligiblePixels:0,combinedPasses:1,sourceUnchanged:true,previewReadOnly:true,saveActivate:true,tooManyRejected:true,stampReliefNotPopulated:true,noHorizontalOverflow:true})
  }finally{await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: 149-color reviewed mangrove, one mask preview/save/activate, EN1440 + AZ390.')
}finally{await browser?.close();await server.stop()}
