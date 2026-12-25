import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/material-mask-plane-browser');await mkdir(out,{recursive:true})
let server,browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 for(const [locale,width] of [['en',1440],['az',390],['ru',1024]]){
  server=await testServer();const page=await browser.newPage({viewport:{width,height:width===390?844:960},hasTouch:width===390})
  await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
  const create=async name=>{const a=await change('asset.create',{name,width:32,height:32},true);return {assetId:a.assetId,layerId:a.asset.layers[0].id}}
  const rect=(ref,color,points)=>change('draw.stroke',{...ref,kind:'rectangle',filled:true,points,color})
  const guide=await create('Authored exact height')
  await rect(guide,'#202020',[[3,3],[9,28]]);await rect(guide,'#808080',[[10,3],[19,28]]);await rect(guide,'#e0e0e0',[[20,3],[28,28]])
  const guideBefore=(await api('render.preview',{assetId:guide.assetId})).result.data
  const target=await create('Visible authored material');await rect(target,'#997453',[[3,3],[28,28]])
  const original=(await api('render.preview',{assetId:target.assetId})).result.data
  const area=async(x,y,w,h)=>change('selection.create_mask',{assetId:target.assetId,mode:'rectangle',x,y,width:w,height:h})
  const masks=[]
  for(const [name,x,w] of [['Left face',3,7],['Right face',10,19]]){
   await area(x,3,w,26)
   const recipe={assetId:target.assetId,layerIds:[target.layerId],colors:['#997453'],combine:'intersect'}
   const preview=await api('material_masks.preview',recipe)
   assert.equal(preview.result.selectedPixels,w*26)
   const saved=await change('material_masks.save',{...recipe,name,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
   masks.push(saved.maskId)
  }
  await area(3,3,26,26)
  const referenceEntry=page.locator('#reference-studio-entry')
  if(!await referenceEntry.isVisible())await page.locator('[data-do=toggleleft]').click()
  await referenceEntry.click()
  let refDialog=page.getByRole('dialog',{name:await t('Reference Studio'),exact:true})
  await refDialog.locator('[data-reference-all]').click()
  const keys=await refDialog.locator('[data-reference-route]').evaluateAll(ns=>ns.map(n=>n.dataset.referenceRoute))
  assert.equal(keys.length,35);assert.equal(new Set(keys).size,35)
  await refDialog.locator('[data-reference-back]').click()
  await refDialog.locator('[data-reference-stage=edit]').click()
  const shortcut=refDialog.locator('[data-reference-shortcut=materialBrushStudio]')
  assert.ok(await shortcut.isVisible())
  await shortcut.click()
  const d=page.getByRole('dialog',{name:await t('Material brush studio'),exact:true}),f=async key=>d.getByLabel(await t(key),{exact:true}),btn=async key=>d.getByRole('button',{name:await t(key),exact:true})
  const wait=()=>page.waitForFunction(()=>!document.querySelector('dialog[open] section')?.inert)
  const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  async function invoke(tool,label){const p=pending(tool);await(await btn(label)).click();const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version>=v),j.version);await wait();return {j,request:res.request().postDataJSON()}}
  await wait();await(await btn('3. Material relief')).click();await(await f('Height guide asset')).selectOption(guide.assetId);await wait()
  await(await f('Height guide layer')).selectOption(guide.layerId);await wait()
  await(await f('Exact relief base colors')).fill('#997453')
  await(await f('Relief ramp colors (darkest to lightest)')).fill('#4f3629, #997453, #e0b484')
  await(await f('Light direction')).selectOption('left');await(await f('Relief depth')).fill('8');await(await f('Slope threshold (%)')).fill('0')
  const mode=await f('Use saved material masks as planes');assert.ok(await mode.isVisible());assert.equal(await mode.isChecked(),false)
  const unbounded=await invoke('material_relief.preview','Preview material relief');assert.ok(unbounded.j.result.changed)
  await mode.check();assert.ok(await(await btn('Apply material relief')).isDisabled());assert.ok(await(await btn('Preview material relief')).isDisabled())
  await d.getByLabel('Right face',{exact:true}).check();assert.ok(await(await btn('Preview material relief')).isDisabled())
  await d.getByLabel('Left face',{exact:true}).check();assert.ok(await(await btn('Preview material relief')).isEnabled())
  const bounded=await invoke('material_relief.preview','Preview material relief')
  assert.deepEqual(bounded.request.args.guidePlaneMaskIds,[...masks].sort());assert.ok(!Object.hasOwn(bounded.request.args,'guidePlaneLayerId'))
  assert.equal(bounded.j.result.metrics.planeCount,2);assert.ok(bounded.j.result.metrics.planeBoundaryPixels>0)
  assert.ok(bounded.j.result.metrics.changedPixels<unbounded.j.result.metrics.changedPixels)
  await mode.evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(out,'named-planes-'+locale+'.png')})
  await mode.uncheck();assert.ok(await(await btn('Apply material relief')).isDisabled())
  await mode.check();assert.ok(await(await btn('Apply material relief')).isDisabled())
  const checked=await invoke('material_relief.preview','Preview material relief');assert.equal(checked.j.result.fingerprint,bounded.j.result.fingerprint)
  const applied=await invoke('material_relief.apply','Apply material relief');assert.equal(applied.request.args.fingerprint,checked.j.result.fingerprint)
  assert.deepEqual(applied.request.args.guidePlaneMaskIds,[...masks].sort())
  assert.equal((await api('render.preview',{assetId:target.assetId})).result.data,checked.j.result.after)
  assert.equal((await api('render.preview',{assetId:guide.assetId})).result.data,guideBefore)
  await change('history.undo');assert.equal((await api('render.preview',{assetId:target.assetId})).result.data,original)
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({locale,width,referenceStageShortcut:true,routeInventory:keys.length,planeCount:2,planeBoundaryPixels:bounded.j.result.metrics.planeBoundaryPixels,changedWithoutPlanes:unbounded.j.result.metrics.changedPixels,changedWithPlanes:bounded.j.result.metrics.changedPixels,guideUnchanged:true,previewApplyExact:true,undo:true,invalidation:true,noHorizontalOverflow:true})
  await page.close();await server.stop();server=null
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{await browser?.close();await server?.stop()}
