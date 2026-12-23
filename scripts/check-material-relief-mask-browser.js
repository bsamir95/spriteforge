import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,get} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/material-relief-mask-browser');await mkdir(out,{recursive:true})
let server,browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const viewportWidth of [1440,390]){
  server=await testServer();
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
   const c=page.getByLabel(az?'Rəngin HEX kodu':'Color hex');await c.fill(value);await c.press('Tab');if(az)await click('toggleright')
  }
  async function drawRect(color,x,y,X,Y){
   await click('tool:rectangle');const filled=page.locator('[data-do=filled]');if(!await filled.evaluate(e=>e.classList.contains('active')))await filled.click()
   await setColor(color);await ready();const b=await page.locator('#canvas').boundingBox(),xy=(a,c)=>[b.x+(a+.5)*b.width/32,b.y+(c+.5)*b.height/32],req=pending('draw.stroke');await page.mouse.move(...xy(x,y));await page.mouse.down();await page.mouse.move(...xy(X,Y));await page.mouse.up();return completed(req)
  }
  async function nativePoint(view,x,y){
   await view.evaluate(e=>e.scrollIntoView({block:'center',inline:'center'}));const b=await view.boundingBox();await page.mouse.click(b.x+(x+.5)*b.width/32,b.y+(y+.5)*b.height/32)
  }
  async function nativeDrag(view,x,y,X,Y){
   await view.evaluate(e=>e.scrollIntoView({block:'center',inline:'center'}));const b=await view.boundingBox(),xy=(a,c)=>[b.x+(a+.5)*b.width/32,b.y+(c+.5)*b.height/32];await page.mouse.move(...xy(x,y));await page.mouse.down();await page.mouse.move(...xy(X,Y),{steps:6});await page.mouse.up()
  }
  const guide=await createCanvas('User grayscale height '+viewportWidth,32,32)
  await drawRect('#202020',0,0,9,31);await drawRect('#808080',10,0,19,31);await drawRect('#e0e0e0',20,0,31,31)
  const guideBefore=(await api('render.preview',{assetId:guide.assetId})).result.data
  const target=await createCanvas('User relief surface '+viewportWidth,32,32),assetId=target.assetId,layerId=target.asset.layers[0].id
  await drawRect('#997453',3,3,28,28)
  const original=(await api('render.preview',{assetId})).result.data,before=await api('workspace.inspect')
  await click('materialBrushToolbar')
  const d=page.getByRole('dialog',{name:az?'Material fırçası studiyası':'Material brush studio',exact:true}),f=(en,a)=>d.getByLabel(az?a:en,{exact:true}),btn=(en,a)=>d.getByRole('button',{name:az?a:en,exact:true})
  const sourceView=d.locator('.material-native-image').first();await sourceView.locator('img').evaluate(i=>i.decode());await nativePoint(sourceView,10,10)
  await f('Material mask name','Material maskasının adı').fill('Refinable material '+viewportWidth)
  const mp=pending('material_masks.preview');await btn('Preview material mask','Material maskasını önizlə').click();const mask=await completed(mp);assert.ok(mask.result.selectedPixels>600);assert.equal(mask.version,before.version)
  const ms=pending('material_masks.save');await btn('Save reviewed mask','Yoxlanmış maskanı saxla').click();const saved=await completed(ms);await page.waitForFunction(()=>!document.querySelector('dialog[open] section').inert)
  await f('Saved material masks','Saxlanmış material maskaları').selectOption(saved.result.maskId)
  const ma=pending('material_masks.activate');await btn('Activate mask selection','Maska seçimini aktiv et').click();const active=await completed(ma)
  await d.getByText(az?'Saxlanmış maskanı dəqiqləşdir və ya yenilə':'Refine or update saved mask',{exact:true}).click()
  const refine=d.locator('.material-native-refine-image').filter({has:page.locator('img[alt="'+(az?'Material maskasının dəyişiklik görüntüsü':'Named material mask delta overlay')+'"]')})
  // Native delta overlay is automatically read when refinement opens.
  await page.waitForFunction(()=>{const v=document.querySelector('dialog[open] details[open] .material-native-refine-image img');return !!v?.src&&!document.querySelector('dialog[open] section').inert})
  const remove=pending('selection.paint_mask');await nativeDrag(refine,15,10,15,15);const stroke=await completed(remove);assert.equal(stroke.version,active.version+1)
  await page.waitForFunction(()=>!document.querySelector('dialog[open] section').inert)
  await f('Mask refinement mode','Maska redaktə rejimi').selectOption('add')
  const add=pending('selection.paint_mask');await nativePoint(refine,1,1);const addStroke=await completed(add);assert.equal(addStroke.version,stroke.version+1)
  await page.waitForFunction(()=>!document.querySelector('dialog[open] section').inert)
  const mp2=pending('material_masks.update_preview');await btn('Preview saved mask update','Saxlanmış maska yeniləməsini önizlə').click();const delta=await completed(mp2)
  assert.equal(delta.result.addedPixels,1);assert.equal(delta.result.removedPixels,6);assert.equal(delta.version,addStroke.version)
  await refine.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'mask-delta-'+viewportWidth+'.png')})
  const up=pending('material_masks.update_apply');await btn('Apply saved mask update','Saxlanmış maska yeniləməsini tətbiq et').click();const updated=await completed(up)
  assert.equal(updated.version,addStroke.version+1);assert.equal(updated.result.maskId,saved.result.maskId)
  const stored=(await api('material_masks.list',{assetId})).result.masks.find(m=>m.id===saved.result.maskId);assert.equal(stored.pixels,mask.result.selectedPixels-5)
  assert.equal((await api('render.preview',{assetId})).result.data,original)
  await btn('3. Material relief','3. Material relyefi').click()
  await f('Height guide asset','Hündürlük bələdçisi obyekti').selectOption(guide.assetId)
  await f('Height guide layer','Hündürlük bələdçisi qatı').selectOption(guide.asset.layers[0].id)
  await f('Exact relief base colors','Dəqiq relyef baza rəngləri').fill('#997453')
  await f('Relief ramp colors (darkest to lightest)','Relyef tonları (tünddən açığa)').fill('#4f3629, #997453, #e0b484')
  await f('Light direction','İşığın istiqaməti').selectOption('left')
  await f('Relief depth','Relyef dərinliyi').fill('8');await f('Slope threshold (%)','Meyillik həddi (%)').fill('0')
  const args={assetId,layerId,guideAssetId:guide.assetId,guideLayerId:guide.asset.layers[0].id,baseColors:['#997453'],ramp:['#4f3629','#997453','#e0b484'],lightSource:'manual',light:'left',depth:8,radius:1,maxSteps:1,threshold:0,expectedVersion:updated.version}
  const expected=(await api('material_relief.preview',args)).result
  const rp=pending('material_relief.preview');await btn('Preview material relief','Material relyefini önizlə').click();const relief=await completed(rp);assert.equal(relief.result.after,expected.after);assert.ok(relief.result.changed)
  await f('Light direction','İşığın istiqaməti').selectOption('right');assert.ok(await btn('Apply material relief','Material relyefini tətbiq et').isDisabled())
  const reversed=(await api('material_relief.preview',{...args,light:'right'})).result
  const rp2=pending('material_relief.preview');await btn('Preview material relief','Material relyefini önizlə').click();const next=await completed(rp2)
  assert.equal(next.result.after,reversed.after);assert.notEqual(next.result.after,relief.result.after)
  await f('Material relief output zoom','Material relyefi nəticəsinin miqyası').selectOption('4')
  await d.locator('.modular-pictures').last().scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'relief-'+viewportWidth+'.png')})
  await writeFile(join(out,'relief-native-'+viewportWidth+'.png'),Buffer.from(next.result.after,'base64'))
  const ra=pending('material_relief.apply');await btn('Apply material relief','Material relyefini tətbiq et').click();const applied=await completed(ra);await d.waitFor({state:'hidden'})
  assert.equal(applied.version,updated.version+1);assert.equal((await api('render.preview',{assetId})).result.data,next.result.after)
  assert.equal((await api('render.preview',{assetId:guide.assetId})).result.data,guideBefore)
  const after=decode(Buffer.from(next.result.after,'base64')),base=decode(Buffer.from(original,'base64'))
  assert.deepEqual(get(after,1,1),get(base,1,1));assert.deepEqual(get(after,15,12),get(base,15,12))
  await change('history.undo');assert.equal((await api('render.preview',{assetId})).result.data,original)
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({viewportWidth,locale:az?'az':'en',manualGuideDrawn:true,maskStrokeAddRemove:true,savedMaskSameId:true,maskDelta:[delta.result.addedPixels,delta.result.removedPixels],exactReliefPreview:true,lightDirectionChange:true,guideUnchanged:true,undo:true,nativeChangedPixels:next.result.metrics.changedPixels,noHorizontalOverflow:true})
  await page.close();await server.stop();server=null
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: named mask native refinement, exact delta/save, real drawn height guide relief, directional native preview, one Undo; EN1440 + AZ390.')
}finally{await browser?.close();await server?.stop()}
