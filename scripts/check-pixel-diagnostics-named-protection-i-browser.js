import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,png} from '../core/raster.js'
import {fixture,coords} from './reference-matte-i-fixture.mjs'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-i/matte/browser');await mkdir(out,{recursive:true})
const source=fixture(),input=png(source),browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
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
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Native mixed-alpha shrub.png',mimeType:'image/png',buffer:input});const a=(await done(imp)).result.asset
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),a.id)
   await change('asset.update',{assetId:a.id,patch:{pivot:[.5,.9],anchor:[.5,.875],collision:{x:13,y:24,width:6,height:5}}})
   for(const [k,[x,y]]of [...coords.highlight,coords.hole].entries()){
    await change('selection.create_mask',{assetId:a.id,mode:'rectangle',x,y,width:1,height:1})
    await change('protected_regions.save',{assetId:a.id,name:'Preserve '+k})
   }
   await change('selection.create_mask',{assetId:a.id,mode:'rectangle',x:5,y:4,width:23,height:20})
   const before=await api('workspace.inspect'),meta=(await api('asset.inspect',{assetId:a.id})).result.asset
   const guard=(await api('protected_regions.list',{assetId:a.id})).result,selection=(await api('render.preview',{assetId:a.id,selection:true})).result.data
   const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page)
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Inspect pixel defects'),exact:true}).click()
   const d=page.getByRole('dialog',{name:await t('Inspect pixel defects'),exact:true}),btn=async key=>d.getByRole('button',{name:await t(key),exact:true}),field=async key=>d.getByLabel(await t(key),{exact:true})
   const cur=await btn('Use current native asset');assert.ok(await cur.isEnabled())
   const scan=pending('pixel_refinement.diagnostic_inspect');await cur.click();const d0=await done(scan)
   await page.waitForFunction(()=>!document.querySelector('dialog[aria-busy]'));assert.equal(d0.result.savedProtectedPixels,4);assert.equal(d0.result.selectionPreserved,true)
   const index=([x,y])=>y*32+x
   assert.ok(!d0.result.candidateIndices.partialAlpha.includes(index(coords.highlight[0])))
   const set=async([x,y])=>{await(await field('Native X coordinate')).fill(String(x));await(await field('Native Y coordinate')).fill(String(y))}
   await set(coords.highlight[0]);await(await btn('Toggle selected candidate')).click();assert.ok(await(await btn('Preview selected cleanup')).isDisabled())
   // Temporary UI toggle cannot remove the named guard.
   const p1=pending('pixel_refinement.diagnostic_inspect');await(await btn('Toggle protection at coordinate')).click();const tmp=await done(p1)
   await page.waitForFunction(()=>!document.querySelector('dialog[aria-busy]'));assert.equal(tmp.result.counts.protected.total,4)
   const p2=pending('pixel_refinement.diagnostic_inspect');await(await btn('Toggle protection at coordinate')).click();const tmp2=await done(p2)
   await page.waitForFunction(()=>!document.querySelector('dialog[aria-busy]'));assert.equal(tmp2.result.counts.protected.total,4);assert.ok(!tmp2.result.candidateIndices.partialAlpha.includes(index(coords.highlight[0])))
   for(const m of coords.matte.slice(0,3)){await set(m);await(await btn('Toggle selected candidate')).click()}
   const pr=pending('pixel_refinement.diagnostic_preview');await(await btn('Preview selected cleanup')).click();const reviewed=await done(pr)
   await page.waitForFunction(()=>!document.querySelector('dialog[aria-busy]'));assert.equal(reviewed.result.changedPixels,3);assert.equal(reviewed.version,before.version);assert.equal(reviewed.result.protectedPixels,4)
   const expected=Buffer.from(source.data);for(const m of coords.matte.slice(0,3))expected.fill(0,index(m)*4,index(m)*4+4)
   assert.deepEqual(decode(Buffer.from(reviewed.result.data,'base64')).data,expected)
   const overlay=d.getByAltText(await t('Reviewed pixel cleanup result'),{exact:true});await overlay.waitFor();await overlay.scrollIntoViewIfNeeded();assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
   await page.screenshot({path:join(out,locale+'-review.png')});await writeFile(join(out,locale+'-native-result.png'),Buffer.from(reviewed.result.data,'base64'))
   const sv=pending('pixel_refinement.diagnostic_create_copy');await(await btn('Save reviewed pixel cleanup copy')).click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   const copied=(await api('asset.inspect',{assetId:saved.result.assetId})).result.asset
   for(const k of ['pivot','anchor','collision','pixelScale','width','height'])assert.deepEqual(copied[k],meta[k])
   assert.deepEqual((await api('protected_regions.list',{assetId:copied.id})).result,guard);assert.equal((await api('render.preview',{assetId:copied.id,selection:true})).result.data,selection)
   assert.equal((await api('render.preview',{assetId:copied.id})).result.data,reviewed.result.data);assert.deepEqual(decode(Buffer.from((await api('render.preview',{assetId:a.id})).result.data,'base64')).data,source.data)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length);assert.deepEqual(errors,[])
   report.push({locale,width,namedProtection:4,protectedCandidateBlocked:true,temporaryToggleCannotRemoveSavedProtection:true,changedPixels:3,copyGuardExact:true,selectionExact:true,sourceUnchanged:true,oneUndo:true,noHorizontalOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS protected current asset EN1440 AZ390')
}finally{await browser.close()}
