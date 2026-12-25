import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/native-region-volume-browser');await mkdir(out,{recursive:true})
let server,browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const [locale,width] of [['en',1440],['az',390],['ru',1024]]){
  server=await testServer();const page=await browser.newPage({viewport:{width,height:width===390?844:960},hasTouch:width===390})
  await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
  page.on('console',m=>console.error('CONSOLE',m.type(),m.text()));page.on('requestfailed',r=>console.error('FAILED',r.url(),r.failure()));page.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),r.url())});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});page.setDefaultTimeout(20000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
  async function create(name){const a=await change('asset.create',{name,width:32,height:32},true);return {assetId:a.assetId,layerId:a.asset.layers[0].id}}
  async function layer(assetId,name){const r=await change('layer.create',{assetId,name});return r.layerId??r.id??r.layer?.id}
  async function rect(ref,color,points){await change('draw.stroke',{...ref,kind:'rectangle',filled:true,points,color})}
  const guide=await create('Authored exact height')
  await rect(guide,'#202020',[[0,0],[9,31]]);await rect(guide,'#808080',[[10,0],[19,31]]);await rect(guide,'#e0e0e0',[[20,0],[31,31]])
  const planeId=await layer(guide.assetId,'Two explicit planes');assert.ok(planeId)
  await rect({...guide,layerId:planeId},'#404040',[[0,0],[9,31]]);await rect({...guide,layerId:planeId},'#c0c0c0',[[10,0],[31,31]])
  const guideBefore=(await api('render.preview',{assetId:guide.assetId})).result.data
  const target=await create('Visible authored material');await rect(target,'#997453',[[3,3],[28,28]])
  const topId=await layer(target.assetId,'Same RGB upper material');assert.ok(topId)
  await rect({...target,layerId:topId},'#997453',[[3,3],[28,28]])
  const original=(await api('render.preview',{assetId:target.assetId})).result.data
  const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
  await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
  await click('materialBrushToolbar')
  const d=page.getByRole('dialog',{name:await t('Material brush studio'),exact:true}),f=async key=>d.getByLabel(await t(key),{exact:true}),btn=async key=>d.getByRole('button',{name:await t(key),exact:true})
  const wait=()=>page.waitForFunction(()=>!document.querySelector('dialog[open] section')?.inert)
  const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  async function invoke(tool,label){const p=pending(tool);await(await btn(label)).click();const res=await p,j=await res.json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version>=v),j.version);await wait();return {j,request:res.request().postDataJSON()}}
  await wait();await(await f('Use connected seed pixels')).uncheck()
  // Use exact selected top layer, not underneath: contribution = 0, ownership = 676.
  await d.getByLabel('Same RGB upper material',{exact:true}).check()
  // The initial selected layer may be lower; ensure only the top layer selected.
  const boxes=d.locator('.modular-layers input')
  for(const box of await boxes.all()){if(await box.getAttribute('value')!==topId)await box.uncheck()}
  await(await f('Exact material colors')).filter({visible:true}).fill('#997453')
  const ownership=await f('Use topmost layer ownership');assert.ok(await ownership.isVisible());assert.equal(await ownership.isChecked(),false)
  const first=await invoke('material_masks.preview','Preview material mask');assert.equal(first.j.result.selectedPixels,0);assert.ok(await(await btn('Save reviewed mask')).isDisabled())
  await ownership.check()
  const second=await invoke('material_masks.preview','Preview material mask');assert.equal(second.j.result.selectedPixels,676)
  await ownership.uncheck();assert.ok(await(await btn('Save reviewed mask')).isDisabled())
  await ownership.check();await invoke('material_masks.preview','Preview material mask')
  await ownership.evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(out,'ownership-'+locale+'.png')})
  const saved=await invoke('material_masks.save','Save reviewed mask');assert.equal(saved.request.args.ownership,'topmost')
  await(await f('Saved material masks')).selectOption(saved.j.result.maskId)
  await invoke('material_masks.activate','Activate mask selection')
  await(await btn('3. Material relief')).click()
  await(await f('Height guide asset')).selectOption(guide.assetId);await wait()
  await(await f('Height guide layer')).selectOption(guide.layerId);await wait()
  const plane=await f('Plane label layer (optional)');assert.ok(await plane.isVisible());assert.equal(await plane.inputValue(),'')
  await(await f('Exact relief base colors')).fill('#997453')
  await(await f('Relief ramp colors (darkest to lightest)')).fill('#4f3629, #997453, #e0b484')
  await(await f('Light direction')).selectOption('left');await(await f('Relief depth')).fill('8');await(await f('Slope threshold (%)')).fill('0')
  const unbounded=await invoke('material_relief.preview','Preview material relief');assert.ok(unbounded.j.result.changed)
  await plane.selectOption(planeId);assert.ok(await(await btn('Apply material relief')).isDisabled())
  const withPlane=await invoke('material_relief.preview','Preview material relief')
  assert.equal(withPlane.request.args.guidePlaneLayerId,planeId)
  assert.equal(withPlane.j.result.metrics.planeCount,2);assert.ok(withPlane.j.result.metrics.planeBoundaryPixels>0)
  assert.ok(withPlane.j.result.metrics.changedPixels<unbounded.j.result.metrics.changedPixels)
  await plane.evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(out,'planes-'+locale+'.png')})
  const applied=await invoke('material_relief.apply','Apply material relief')
  assert.equal(applied.request.args.fingerprint,withPlane.j.result.fingerprint);assert.equal(applied.request.args.guidePlaneLayerId,planeId)
  assert.equal((await api('render.preview',{assetId:target.assetId})).result.data,withPlane.j.result.after)
  assert.equal((await api('render.preview',{assetId:guide.assetId})).result.data,guideBefore)
  await change('history.undo');assert.equal((await api('render.preview',{assetId:target.assetId})).result.data,original)
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({locale,width,defaultContributionPixels:0,topmostPixels:676,planeCount:2,planeBoundaryPixels:withPlane.j.result.metrics.planeBoundaryPixels,changedWithoutPlanes:unbounded.j.result.metrics.changedPixels,changedWithPlanes:withPlane.j.result.metrics.changedPixels,guideUnchanged:true,previewApplyExact:true,undo:true,invalidation:true,noHorizontalOverflow:true})
  await page.close();await server.stop();server=null
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{await browser?.close();await server?.stop()}
