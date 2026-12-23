import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/editable-native-contour-browser');await mkdir(out,{recursive:true})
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
  const ready=()=>page.waitForFunction(()=>{let c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
  if(az&&!await page.locator('[data-do=new]:visible').first().isVisible())await click('toggleleft')
  await click('new');await click('create');const create=page.locator('dialog[open]');await create.locator('[name=name]').fill('Editable contour '+viewportWidth);await create.locator('[name=width]').fill('32');await create.locator('[name=height]').fill('32')
  const made=pending('asset.create');await create.getByRole('button',{name:az?'Yarat':'Create',exact:true}).click();const created=(await completed(made)).result,assetId=created.assetId,baseLayer=created.asset.layers[0].id
  await change('draw.stroke',{assetId,layerId:baseLayer,color:'#654330',points:[[2,2],[5,2]]});await ready()
  const base=(await api('render.preview',{assetId,layerId:baseLayer})).result.data
  await click('nativePath')
  const d=page.getByRole('dialog',{name:az?'Piksel-dəqiq çoxbucaqlı və cığır':'Native polygon and path',exact:true}),f=(en,a)=>d.getByLabel(az?a:en,{exact:true}),btn=(en,a)=>d.getByRole('button',{name:az?a:en,exact:true})
  const src=d.locator('.native-path-source')
  async function point(x,y){await src.scrollIntoViewIfNeeded();const b=await src.boundingBox();await page.mouse.click(b.x+(x+.5)*b.width/32,b.y+(y+.5)*b.height/32)}
  async function drag(x,y,X,Y){await src.evaluate(e=>e.scrollIntoView({block:'center',inline:'center'}));const b=await src.boundingBox(),xy=(a,c)=>[b.x+(a+.5)*b.width/32,b.y+(c+.5)*b.height/32];await page.mouse.move(...xy(x,y));await page.mouse.down();await page.mouse.move(...xy(X,Y),{steps:4});await page.mouse.up()}
  await d.locator('.native-path-source img').evaluate(i=>i.decode())
  const mode=f('Native contour mode','Piksel-dəqiq kontur rejimi');await mode.selectOption('create')
  await f('Contour layer name','Kontur qatının adı').fill('User editable curve')
  for(const p of [[7,8],[24,10],[21,25],[8,24]])await point(...p)
  await f('Fill color','Doldurma rəngi').fill('#a05e43')
  await d.locator('.native-path-segment summary').first().click();await f('Segment type','Seqment növü').first().selectOption('quadratic')
  await f('Control point X (px)','İdarə nöqtəsi X (px)').fill('17');await f('Control point Y (px)','İdarə nöqtəsi Y (px)').fill('4')
  const initialRecipe={assetId,name:'User editable curve',contours:[{start:[7,8],segments:[{kind:'quadratic',control:[17,4],to:[24,10]},{kind:'line',to:[21,25]},{kind:'line',to:[8,24]}],closed:true}],fill:'#a05e43'}
  const v=(await api('workspace.inspect')).version,expected=(await api('native_contour.preview',{...initialRecipe,expectedVersion:v})).result
  const pp=pending('native_contour.preview');await btn('Preview native path','Piksel-dəqiq cığırı önizlə').click();const reviewed=await completed(pp)
  assert.equal(reviewed.result.data,expected.data);assert.equal(reviewed.version,v)
  const sa=pending('native_contour.apply');await btn('Create editable contour layer','Redaktə olunan kontur qatı yarat').click();const createdContour=await completed(sa);await d.waitFor({state:'hidden'})
  const layerId=createdContour.result.layerId;assert.notEqual(layerId,baseLayer);assert.equal(createdContour.version,v+1);assert.equal((await api('render.preview',{assetId,layerId:baseLayer})).result.data,base)
  const initial=(await api('render.preview',{assetId,layerId})).result.data;assert.equal(initial,expected.layerData)
  const reopen=async()=>{
   if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright');await click('properties');await click('editNativeContour');await d.locator('.native-path-source img').evaluate(i=>i.decode());await page.waitForFunction(()=>!document.querySelector('dialog[open] section').inert)
  }
  await reopen();assert.equal(await mode.inputValue(),'edit');assert.equal(await f('Point editing mode','Nöqtə redaktə rejimi').inputValue(),'move')
  await d.locator('.native-path-segment summary').first().click();assert.equal(await f('Control point Y (px)','İdarə nöqtəsi Y (px)').inputValue(),'4')
  await page.screenshot({path:join(out,'before-drag-'+viewportWidth+'.png')});await drag(17,4,18,1);await page.screenshot({path:join(out,'after-drag-'+viewportWidth+'.png')})
  await d.locator('.native-path-segment summary').first().click()
  assert.equal(await f('Control point X (px)','İdarə nöqtəsi X (px)').inputValue(),'18')
  assert.equal(await f('Control point Y (px)','İdarə nöqtəsi Y (px)').inputValue(),'1')
  const editRecipe=structuredClone(initialRecipe);editRecipe.layerId=layerId;editRecipe.contours[0].segments[0].control=[18,1]
  const editExpected=(await api('native_contour.preview',{...editRecipe,expectedVersion:createdContour.version})).result
  const ep=pending('native_contour.preview');await btn('Preview native path','Piksel-dəqiq cığırı önizlə').click();const edited=await completed(ep)
  assert.equal(edited.result.data,editExpected.data);assert.notEqual(edited.result.data,reviewed.result.data);assert.equal((await api('render.preview',{assetId,layerId})).result.data,initial)
  await d.locator('.modular-pictures').scrollIntoViewIfNeeded();await f('Native path output zoom','Piksel-dəqiq cığır nəticəsinin miqyası').selectOption('4');await page.screenshot({path:join(out,'edited-contour-'+viewportWidth+'.png')})
  const ea=pending('native_contour.apply');await btn('Update editable contour','Redaktə olunan konturu yenilə').click();const applied=await completed(ea);await d.waitFor({state:'hidden'})
  assert.equal(applied.result.layerId,layerId);assert.equal(applied.version,createdContour.version+1);assert.equal((await api('render.preview',{assetId,layerId})).result.data,editExpected.layerData)
  assert.equal((await api('render.preview',{assetId,layerId:baseLayer})).result.data,base)
  await change('history.undo');assert.equal((await api('render.preview',{assetId,layerId})).result.data,initial)
  await change('draw.stroke',{assetId,layerId,color:'#dfab59',points:[[6,6],[7,6]]});await ready()
  const manual=(await api('render.preview',{assetId,layerId})).result.data;assert.notEqual(manual,initial)
  await reopen();await page.waitForFunction(()=>document.querySelector('dialog[open] .modular-status').textContent.length>0)
  assert.equal(await mode.inputValue(),'create');assert.equal(await mode.locator('option[value=edit]').count(),0)
  assert.equal((await api('render.preview',{assetId,layerId})).result.data,manual)
  await btn('Close','Bağla').click();await d.waitFor({state:'hidden'});assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({viewportWidth,locale:az?'az':'en',independentNativeLayer:true,exactReadOnlyPreview:true,draggedSavedControl:true,updatedSameLayer:true,oneUndo:true,manualRasterPreserved:true,staleFallback:true,noHorizontalOverflow:true})
  await page.close()
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: native contour independent layer, saved-path control drag, exact review and re-edit, one Undo, stale-manual fallback; EN1440 + AZ390')
}finally{await browser?.close();await server.stop()}
