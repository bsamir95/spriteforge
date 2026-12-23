import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,get} from '../core/raster.js'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/native-path-ink-browser');await mkdir(out,{recursive:true})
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
  if(az&&!await page.locator('[data-do=new]:visible').first().isVisible())await click('toggleleft')
  await click('new');await page.locator('[data-do=create]:visible').click()
  const create=page.locator('dialog[open]');await create.locator('[name=name]').fill('Native contour '+viewportWidth);await create.locator('[name=width]').fill('24');await create.locator('[name=height]').fill('24')
  const made=pending('asset.create');await create.getByRole('button',{name:az?'Yarat':'Create',exact:true}).click();const created=await completed(made),assetId=created.result.assetId,layerId=created.result.asset.layers[0].id
  await page.waitForFunction(id=>document.querySelector('#canvas').dataset.ready?.includes(id),assetId)
  const nativeBefore=(await api('render.preview',{assetId})).result.data
  await click('nativePath')
  const d=page.getByRole('dialog',{name:az?'Piksel-dəqiq çoxbucaqlı və cığır':'Native polygon and path',exact:true})
  const f=(en,a)=>d.getByLabel(az?a:en,{exact:true}),btn=(en,a)=>d.getByRole('button',{name:az?a:en,exact:true})
  await d.locator('.native-path-source img').evaluate(i=>i.decode())
  const src=d.locator('.native-path-source')
  async function point(x,y){await src.scrollIntoViewIfNeeded();const b=await src.boundingBox();await page.mouse.click(b.x+(x+.5)*b.width/24,b.y+(y+.5)*b.height/24)}
  const outer=[[2,2],[18,2],[18,18],[2,18]],hole=[[7,7],[13,7],[13,13],[7,13]]
  for(const p of outer)await point(...p)
  await btn('Add contour','Kontur əlavə et').click()
  for(const p of hole)await point(...p)
  await f('Fill color','Doldurma rəngi').fill('#633c2c')
  const contours=[outer,hole].map(pts=>({start:pts[0],segments:pts.slice(1).map(to=>({kind:'line',to})),closed:true}))
  const args={assetId,layerId,contours,fill:'#633c2c'}
  const expected=(await api('draw.native_path_preview',args)).result,base=await api('workspace.inspect')
  const pp=pending('draw.native_path_preview');await btn('Preview native path','Piksel-dəqiq cığırı önizlə').click();const shown=await completed(pp)
  assert.equal(shown.result.data,expected.data);assert.equal(shown.version,base.version);assert.equal((await api('render.preview',{assetId})).result.data,nativeBefore)
  const bmp=decode(Buffer.from(shown.result.data,'base64'));assert.equal(get(bmp,3,3)[3],255);assert.equal(get(bmp,9,9)[3],0)
  const outputZoom=f('Native path output zoom','Piksel-dəqiq cığır nəticəsinin miqyası');await outputZoom.selectOption('4');assert.equal(await d.locator('.modular-pictures img').evaluate(i=>i.style.width),'96px');assert.ok(await btn('Apply native path','Piksel-dəqiq cığırı tətbiq et').isEnabled());assert.equal((await api('workspace.inspect')).version,base.version)
  await d.locator('.modular-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'native-polygon-'+viewportWidth+'.png')})
  const apply=pending('draw.native_path');await btn('Apply native path','Piksel-dəqiq cığırı tətbiq et').click();const saved=await completed(apply)
  assert.equal(saved.version,base.version+1);await d.waitFor({state:'hidden'});assert.equal((await api('render.preview',{assetId})).result.data,expected.data)
  // Real user writes a quadratic open, tapered path on a new layer through vertex controls.
  const newer=await change('layer.create',{assetId,name:'Open curve'});const curveLayer=newer.layerId
  await click('nativePath');await d.locator('.native-path-source img').evaluate(i=>i.decode())
  await f('Closed contour','Qapalı kontur').uncheck();await f('Fill contour','Konturu doldur').uncheck();await f('Stroke contour','Kontur xətti').check()
  await f('Stroke color','Xətt rəngi').fill('#a05e43');await f('Start width (px)','Başlanğıc eni (px)').fill('1');await f('End width (px)','Son eni (px)').fill('3')
  await point(3,20);await point(20,3)
  await d.locator('.native-path-segment summary').click();await f('Segment type','Seqment növü').selectOption('quadratic')
  await f('Control point X (px)','İdarə nöqtəsi X (px)').fill('20');await f('Control point Y (px)','İdarə nöqtəsi Y (px)').fill('20')
  const curveArgs={assetId,layerId:curveLayer,contours:[{start:[3,20],segments:[{kind:'quadratic',control:[20,20],to:[20,3]}],closed:false}],stroke:{color:'#a05e43',startWidth:1,endWidth:3}}
  const curveExpected=(await api('draw.native_path_preview',curveArgs)).result
  const cp=pending('draw.native_path_preview');await btn('Preview native path','Piksel-dəqiq cığırı önizlə').click();assert.equal((await completed(cp)).result.data,curveExpected.data)
  const cb=pending('draw.native_path');await btn('Apply native path','Piksel-dəqiq cığırı tətbiq et').click();await completed(cb);await d.waitFor({state:'hidden'})
  assert.equal((await api('render.preview',{assetId})).result.data,curveExpected.data)
  await change('history.undo');assert.equal((await api('render.preview',{assetId})).result.data,expected.data)
  let ink=false
  {
    if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright')
    await page.locator('[data-do="selectLayer:'+layerId+'"]').click();await click('tool:pencil')
    const setColor=async value=>{const c=page.getByLabel(az?'Rəngin HEX kodu':'Color hex');await c.fill(value);await c.press('Tab')}
    await setColor('#a05e43');if(az)await click('toggleright');await click('inkMenu');await click('inkMode:alpha-lock')
    const canvas=page.locator('#canvas')
    async function stroke(points,right=false){const b=await canvas.boundingBox(),xy=([x,y])=>[b.x+(x+.5)*b.width/24,b.y+(y+.5)*b.height/24];const req=pending('draw.stroke');await page.mouse.move(...xy(points[0]));await page.mouse.down({button:right?'right':'left'});for(const p of points.slice(1))await page.mouse.move(...xy(p));await page.mouse.up({button:right?'right':'left'});const event=await req;const payload=event.request().postDataJSON().args;await completed(event);return payload}
    await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready===c?.dataset.url})
    const sent=await stroke([[0,0],[4,4]]);assert.equal(sent.inkMode,'alpha-lock')
    const alpha=decode(Buffer.from((await api('render.preview',{assetId})).result.data,'base64'));assert.deepEqual(get(alpha,4,4),[160,94,67,255]);assert.deepEqual(get(alpha,0,0),[0,0,0,0])
    await click('inkMenu');await click('shadeRampSettings')
    const shades=page.getByRole('dialog',{name:az?'Ton pilləli fırça':'Shade-ramp ink',exact:true});await shades.getByLabel(az?'Ton rəngləri (tünddən açığa)':'Ramp colors (darkest to lightest)').fill('#633c2c, #a05e43, #d9a87a')
    await shades.getByRole('button',{name:az?'Ton sırasını istifadə et':'Use shade ramp',exact:true}).click();await shades.waitFor({state:'hidden'})
    const light=await stroke([[4,4]]);assert.equal(light.inkMode,'shade-ramp');assert.equal(light.shadeStep,1)
    let shaded=decode(Buffer.from((await api('render.preview',{assetId})).result.data,'base64'));assert.deepEqual(get(shaded,4,4),[217,168,122,255])
    await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready===c?.dataset.url})
    if(az)await click('shadeStep');const dark=await stroke([[4,4]],!az);assert.equal(dark.shadeStep,-1);shaded=decode(Buffer.from((await api('render.preview',{assetId})).result.data,'base64'));assert.deepEqual(get(shaded,4,4),[160,94,67,255])
    await page.screenshot({path:join(out,'ink-mode-'+viewportWidth+'.png')})
    await click('inkMenu');await click('inkMode:normal')
    ink=true
  }
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.surfaces.push({viewportWidth,locale:az?'az':'en',blankCanvas:true,compoundHoleNative:true,exactReadOnlyPreview:true,oneUndo:true,openQuadraticTaper:true,alphaLockAndShadeRamp:ink,mobileShadeDirection:az?ink:undefined,noHorizontalOverflow:true})
  await page.close()
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: native path UI compound polygon with hole, open quadratic taper, exact read-only native preview, one Undo; EN+AZ390; alpha-lock/shade ink both desktop and mobile.')
}finally{await browser?.close();await server.stop()}
