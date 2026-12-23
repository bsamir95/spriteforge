import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import { chromium } from 'playwright'
import { decode,get } from '../core/raster.js'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/material-brush-presets-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const viewportWidth of [1440,390]){
  const az=viewportWidth===390,page=await browser.newPage({viewport:{width:viewportWidth,height:az?844:960},hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});page.setDefaultTimeout(20000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
  const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const completed=async event=>{const j=await(await event).json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version>=v),j.version);return j}
  const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
  async function createCanvas(name,w,h){
    if(az&&!await page.locator('[data-do=new]:visible').first().isVisible())await click('toggleleft')
    await click('new');await click('create');const d=page.locator('dialog[open]');await d.locator('[name=name]').fill(name);await d.locator('[name=width]').fill(String(w));await d.locator('[name=height]').fill(String(h))
    const p=pending('asset.create');await d.getByRole('button',{name:az?'Yarat':'Create',exact:true}).click();const data=await completed(p);await ready();return data.result
  }
  async function setColor(value){
    if(az&&!await page.getByLabel('Rəngin HEX kodu').isVisible())await click('toggleright')
    const c=page.getByLabel(az?'Rəngin HEX kodu':'Color hex');await c.fill(value);await c.press('Tab')
    if(az)await click('toggleright')
  }
  async function draw(points,w,h){
    await ready();const b=await page.locator('#canvas').boundingBox(),xy=([x,y])=>[b.x+(x+.5)*b.width/w,b.y+(y+.5)*b.height/h],req=pending('draw.stroke')
    await page.mouse.move(...xy(points[0]));await page.mouse.down();for(const p of points.slice(1))await page.mouse.move(...xy(p));await page.mouse.up();return completed(req)
  }
  async function nativeClick(view,x,y,w,h){
    await view.scrollIntoViewIfNeeded();const b=await view.boundingBox();await page.mouse.click(b.x+(x+.5)*b.width/w,b.y+(y+.5)*b.height/h)
  }
  const source=await createCanvas('User grain stamp '+viewportWidth,8,8)
  await click('tool:pencil');await setColor('#5d4030');await draw([[1,1],[2,1]],8,8);await setColor('#c28f60');await draw([[2,2],[3,2]],8,8)
  const sourceBefore=(await api('render.preview',{assetId:source.assetId})).result.data
  const target=await createCanvas('User material target '+viewportWidth,32,32),assetId=target.assetId,layerId=target.asset.layers[0].id
  await click('tool:rectangle');const filled=page.locator('[data-do=filled]');if(!await filled.evaluate(e=>e.classList.contains('active')))await filled.click()
  await setColor('#997453');await draw([[2,2],[29,29]],32,32)
  const original=(await api('render.preview',{assetId})).result.data,before=await api('workspace.inspect')
  if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright')
  await click('properties');if(az)await click('toggleright');await click('materialBrushToolbar')
  const d=page.getByRole('dialog',{name:az?'Material fırçası studiyası':'Material brush studio',exact:true}),f=(en,a)=>d.getByLabel(az?a:en,{exact:true}),btn=(en,a)=>d.getByRole('button',{name:az?a:en,exact:true})
  const sourceView=d.locator('.material-native-image').nth(0);await sourceView.locator('img').evaluate(i=>i.decode());await nativeClick(sourceView,10,10,32,32)
  assert.equal(await f('Exact material colors','Dəqiq material rəngləri').first().inputValue(),'#997453')
  await f('Material mask name','Material maskasının adı').fill('Native material region '+viewportWidth)
  const mp=pending('material_masks.preview');await btn('Preview material mask','Material maskasını önizlə').click();const mask=await completed(mp)
  assert.ok(mask.result.selectedPixels>600);assert.equal(mask.version,before.version)
  assert.equal((await api('render.preview',{assetId})).result.data,original)
  await d.locator('.modular-pictures').first().scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'mask-preview-'+viewportWidth+'.png')})
  const ms=pending('material_masks.save');await btn('Save reviewed mask','Yoxlanmış maskanı saxla').click();const saved=await completed(ms)
  assert.equal(saved.version,before.version+1);assert.equal((await api('asset.inspect',{assetId})).result.asset.hasSelection,false)
  await f('Saved material masks','Saxlanmış material maskaları').selectOption(saved.result.maskId)
  const ma=pending('material_masks.activate');await btn('Activate mask selection','Maska seçimini aktiv et').click();const active=await completed(ma)
  assert.equal(active.version,saved.version+1);assert.equal((await api('asset.inspect',{assetId})).result.asset.hasSelection,true)
  await btn('2. Material stamp','2. Material möhürü').click()
  await f('Stamp source asset','Möhürün mənbə obyekti').selectOption(source.assetId)
  await f('Crop width (px)','Kəsimin eni (px)').fill('5');await f('Crop height (px)','Kəsimin hündürlüyü (px)').fill('5')
  const targetView=d.locator('.material-native-image').nth(2);await nativeClick(targetView,8,8,32,32);await nativeClick(targetView,24,16,32,32)
  await f('Stamp spacing (px)','Möhür intervalı (px)').fill('7');await f('Stamp rotation','Möhür döndürülməsi').selectOption('90');await f('Stamp variation','Möhür variasiyası').selectOption('mirror-xy')
  await f('Seed','Toxum').fill('31')
  const presets=d.getByText(az?'Təkrar istifadə olunan material fırçası reseptləri':'Reusable material brush presets',{exact:true});await presets.click()
  await f('Brush preset name','Fırça reseptinin adı').fill('Grain '+viewportWidth)
  const ps=pending('material_brush_preset.save');await btn('Save new brush preset','Yeni fırça ayarını saxla').click();const presetSaved=await completed(ps),presetId=presetSaved.result.preset.id
  assert.equal(presetSaved.version,active.version+1);assert.equal((await api('render.preview',{assetId})).result.data,original)
  assert.equal(presetSaved.result.preset.status,'ready')
  const [download]=await Promise.all([page.waitForEvent('download'),btn('Export portable brush JSON','Daşına bilən fırça JSON-unu ixrac et').click()]);const file=join(out,'grain-'+viewportWidth+'.sfbrush.json');await download.saveAs(file)
  const doc=JSON.parse(await readFile(file,'utf8'));assert.equal(doc.format,'spriteforge-material-brush');assert.equal(doc.source.width,5);assert.equal(doc.source.height,5)
  await f('Portable brush file','Daşına bilən fırça faylı').setInputFiles(file);await f('Portable import name (optional)','İdxal adı (istəyə görə)').fill('Portable grain '+viewportWidth)
  const pi=pending('material_brush_preset.import');await btn('Import portable brush','Daşına bilən fırçanı idxal et').click();const imported=await completed(pi),importedPreset=imported.result.preset,importedSource=imported.result.assetId
  assert.equal(imported.version,presetSaved.version+1);assert.notEqual(importedSource,source.assetId)
  await page.waitForFunction(id=>document.querySelector('dialog[open] select[aria-label]')&&[...document.querySelectorAll('dialog[open] select')].some(e=>e.value===id),importedPreset.id)
  assert.equal(await f('Stamp source asset','Möhürün mənbə obyekti').inputValue(),importedSource)
  const sp=pending('material_brush_preset.preview');await btn('Preview material stamp','Material möhürünü önizlə').click();const reviewed=await completed(sp)
  assert.ok(reviewed.result.changed);assert.ok(reviewed.result.metrics.changedPixels>0);assert.equal(reviewed.version,imported.version)
  const independently=(await api('material_brush.preview',{assetId,layerId,baseColors:['#997453'],sourceAssetId:importedPreset.sourceAssetId,sourceLayerId:importedPreset.sourceLayerId,sourceRect:{x:0,y:0,width:5,height:5},points:[[8,8],[24,16]],spacing:7,rotation:90,variation:'mirror-xy',seed:31,margin:1,expectedVersion:imported.version})).result
  assert.equal(reviewed.result.after,independently.after)
  const beforeImage=decode(Buffer.from(reviewed.result.before,'base64')),afterImage=decode(Buffer.from(reviewed.result.after,'base64'));assert.deepEqual(get(beforeImage,0,0),get(afterImage,0,0));assert.deepEqual(get(beforeImage,2,2),get(afterImage,2,2))
  await f('Material stamp preview zoom','Material möhürü önizləməsinin miqyası').selectOption('4')
  assert.ok(await btn('Apply material stamp','Material möhürünü tətbiq et').isEnabled());await d.locator('.modular-pictures').nth(1).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'stamp-preview-'+viewportWidth+'.png')})
  const sa=pending('material_brush_preset.apply');await btn('Apply material stamp','Material möhürünü tətbiq et').click();const committed=await completed(sa);await d.waitFor({state:'hidden'})
  assert.equal(committed.version,imported.version+1);assert.equal((await api('render.preview',{assetId})).result.data,reviewed.result.after)
  assert.equal((await api('render.preview',{assetId:source.assetId})).result.data,sourceBefore)
  await writeFile(join(out,'native-'+viewportWidth+'.png'),Buffer.from(reviewed.result.after,'base64'))
  await change('history.undo');assert.equal((await api('render.preview',{assetId})).result.data,original)
  assert.equal((await api('material_masks.list',{assetId})).result.masks.length,1)
  // Modify the original source crop, reload the saved preset, and explicitly refresh it.
  await change('draw.stroke',{assetId:source.assetId,layerId:source.asset.layers[0].id,color:'#d4a47b',points:[[1,1]]})
  if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright')
  await click('properties');if(az)await click('toggleright');await click('materialBrushToolbar')
  await d.getByText(az?'Təkrar istifadə olunan material fırçası reseptləri':'Reusable material brush presets',{exact:true}).click()
  await f('Saved material brush preset','Saxlanmış material fırçası resepti').selectOption(presetId)
  const lp=pending('material_brush_preset.get');await btn('Load brush preset','Fırça ayarlarını yüklə').click();const loaded=await completed(lp)
  assert.equal(loaded.result.preset.status,'stale')
  await page.waitForFunction(()=>!document.querySelector('dialog[open] section').inert)
  const tv=d.locator('.material-native-image').nth(2);await nativeClick(tv,8,8,32,32);await nativeClick(tv,23,16,32,32)
  await btn('Preview material stamp','Material möhürünü önizlə').click()
  assert.match(await d.locator('.modular-status').textContent(),az?/köhnəlib/:/stale/)
  assert.ok(await btn('Apply material stamp','Material möhürünü tətbiq et').isDisabled())
  const rs=pending('material_brush_preset.save');await btn('Update selected brush preset','Seçilmiş fırça reseptini yenilə').click();const refreshed=await completed(rs);assert.equal(refreshed.result.preset.id,presetId);assert.equal(refreshed.result.preset.status,'ready');assert.notEqual(refreshed.result.preset.sourceFingerprint,presetSaved.result.preset.sourceFingerprint)
  const rp=pending('material_brush_preset.preview');await btn('Preview material stamp','Material möhürünü önizlə').click();assert.ok((await completed(rp)).result.changed)
  await btn('Close','Bağla').click();await d.waitFor({state:'hidden'})
  assert.equal((await api('render.preview',{assetId})).result.data,original)

  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({viewportWidth,locale:az?'az':'en',userDrawnStamp:true,userDrawnBase:true,maskClickPreview:true,maskSaveActivate:true,binarySelectionActive:true,stampExactNativeOutput:true,sourceUnchanged:true,oneUndo:true,pinnedPreset:true,portableRoundTrip:true,staleRejectedAndExplicitRefresh:true,changedPixels:reviewed.result.metrics.changedPixels,noHorizontalOverflow:true})
  await page.close()
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: user-drawn stamp presets, pinned replay, portable import/export, stale detection and explicit refresh, one Undo, EN1440 + AZ390.')
}finally{await browser?.close();await server.stop()}
