import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,png} from '../core/raster.js'
import {fixture,geometry} from './reference-region-h-fixture.mjs'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-h/region/browser');await mkdir(out,{recursive:true})
const f=fixture(),sourcePng=png(f.source),browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const [locale,width,height]of [['en',1440,1000],['az',390,844]]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   await page.addInitScript(locale=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:locale})),locale)
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const response=await p;const r=await response.json();assert.ok(r.ok,r.error?.message);return r}
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Native crank.png',mimeType:'image/png',buffer:sourcePng});const imported=await done(imp),a=imported.result.asset
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),a.id)
   await change('selection.create_mask',{assetId:a.id,mode:'rectangle',...geometry.roi})
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.p.assets.find(a=>a.id===id)?.hasSelection),a.id)
   const before=await api('workspace.inspect'),entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page)
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Suggest a sprite part'),exact:true}).click()
   const d=page.getByRole('dialog',{name:await t('Suggest a sprite part'),exact:true})
   const btn=async key=>d.getByRole('button',{name:await t(key),exact:true}),field=async(key,args={})=>d.getByLabel(await t(key,args),{exact:true})
   const bound=await field('Limit to current canvas selection'),shape=await field('Follow connected shape inside selection'),accept=await btn('Use as canvas selection')
   assert.ok(await shape.isDisabled());await bound.check();assert.ok(await shape.isEnabled())
   await(await field('Seed X · px')).fill(String(geometry.anchor[0]));await(await field('Seed Y · px')).fill(String(geometry.anchor[1]))
   const preview=async()=>{const p=pending('reference_part.preview');await(await btn('Preview suggested part')).click();const r=await done(p);await page.waitForFunction(()=>!document.querySelector('dialog[aria-busy]'));return r}
   const old=await preview();assert.equal(old.result.candidate.pixels,33)
   await shape.check();assert.ok(await accept.isDisabled());assert.ok(await(await field('Guidance mode')).locator('option[value=additional]').isDisabled())
   const reviewed=await preview();assert.equal(reviewed.result.candidate.pixels,313);assert.equal(reviewed.version,before.version)
   const mask=decode(Buffer.from(reviewed.result.mask,'base64'));for(let i=3;i<mask.data.length;i+=4)assert.equal(mask.data[i],f.gear.data[i])
   const overlay=d.getByAltText(await t('Suggested part overlay'),{exact:true});await overlay.waitFor();await overlay.scrollIntoViewIfNeeded()
   assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:join(out,locale+'-shape-overlay.png')});await writeFile(join(out,locale+'-native-overlay.png'),Buffer.from(reviewed.result.data,'base64'))
   await bound.uncheck();assert.ok(await shape.isDisabled());assert.equal(await shape.isChecked(),false);assert.ok(await accept.isDisabled())
   await bound.check();await shape.check();const final=await preview();assert.equal(final.result.fingerprint,reviewed.result.fingerprint)
   const ap=pending('reference_part.select');await accept.click();const saved=await done(ap);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   const cap=await api('reference_component.capture_selection',{assetId:a.id,layerId:a.layers[0].id,expectedVersion:saved.version});assert.equal(cap.result.data,reviewed.result.mask)
   assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:a.id})).result.data,'base64')).data,f.source.data)
   await change('history.undo');const roi=(await api('render.preview',{assetId:a.id,selection:true})).result
   const roiAlpha=decode(Buffer.from(roi.data,'base64')).data.filter((_,i)=>i%4===3).filter(x=>x===255).length
   assert.equal(roiAlpha,geometry.roi.width*geometry.roi.height);assert.deepEqual(errors,[])
   report.push({locale,width,oldPixels:33,shapePixels:313,shapeRequiresROI:true,disablesExtraColorMarks:true,explicitRepreview:true,sourceUnchanged:true,exactCapturedMask:true,oneUndo:true,noHorizontalOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS ROI silhouette EN1440 AZ390')
}finally{await browser.close()}
