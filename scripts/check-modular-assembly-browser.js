import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { studio } from '../sdk.js'
const out=resolve(process.argv[2]??'output/modular-assembly-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser
const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const viewportWidth of [1440,390]){
  const az=viewportWidth===390,page=await browser.newPage({viewport:{width:viewportWidth,height:az?844:960},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const sdk=studio({database:':memory:'})
  const fixture=async(call,open=false)=>{
   const create=async(name,width,height,color,points,openCurrent)=>{
    const a=await call('asset.create',{name,width,height,category:'Props'},openCurrent),r=a.result??a
    const args={assetId:r.assetId,layerId:r.asset.layers[0].id}
    await call('draw.stroke',{...args,kind:'polygon',filled:true,color,points})
    return args
   }
   // Three independent source sizes. Real overlap means order matters.
   const roof=await create('Native roof '+viewportWidth,32,18,'#a05e43',[[0,16],[16,1],[31,16]],false)
   const door=await create('Native door '+viewportWidth,12,18,'#76523c',[[0,0],[11,0],[11,17],[0,17]],false)
   const wall=await create('Native wall '+viewportWidth,48,40,'#d8b58b',[[3,2],[44,2],[44,38],[3,38]],open)
   return {roof,door,wall}
  }
  const recipeFor=f=>({name:'Native modular house '+viewportWidth,width:72,height:64,category:'Props',pivot:[36,60],collision:{x:15,y:32,width:42,height:24},parts:[
    {sourceAssetId:f.wall.assetId,layerIds:[f.wall.layerId],x:12,y:16,sourceAnchor:[0,0],name:'Wall'},
    {sourceAssetId:f.roof.assetId,layerIds:[f.roof.layerId],x:36,y:15,sourceAnchor:[16,9],name:'Roof'},
    {sourceAssetId:f.door.assetId,layerIds:[f.door.layerId],x:30,y:34,sourceAnchor:[0,0],name:'Door'}]})
  try{
   const native=await fixture(sdk.call);const version=(await sdk.call('render.preview',{assetId:native.wall.assetId})).version
   const expected=(await sdk.call('modular_assembly.preview',{recipe:recipeFor(native),expectedVersion:version})).result
   const actual=await fixture(change,true),recipe=recipeFor(actual)
   const originals={};for(const f of Object.values(actual))originals[f.assetId]=await api('render.preview',{assetId:f.assetId})
   const before=originals[actual.wall.assetId],click=key=>page.locator('[data-do="'+key+'"]').click()
   if(az)await click('toggleright');await click('properties');await click('modularAssembly')
   const d=page.getByRole('dialog',{name:az?'Modul konstruksiyası':'Modular construction',exact:true}),field=(en,azLabel)=>d.getByLabel(az?azLabel:en,{exact:true})
   await field('Name','Ad').fill(recipe.name)
   await field('Canvas width (px)','Kətanın eni (px)').fill('72');await field('Canvas height (px)','Kətanın hündürlüyü (px)').fill('64')
   await d.getByRole('checkbox',{name:az?'Çıxış üçün xüsusi dayaq nöqtəsi':'Custom output pivot'}).check();await field('Pivot X (px)','Dayaq nöqtəsi X (px)').fill('36');await field('Pivot Y (px)','Dayaq nöqtəsi Y (px)').fill('60')
   await d.getByRole('checkbox',{name:az?'Toqquşma düzbucağı təyin et':'Set collision rectangle'}).check()
   for(const [en,azLabel,value] of [['Collision X (px)','Toqquşma X (px)','15'],['Collision Y (px)','Toqquşma Y (px)','32'],['Collision width (px)','Toqquşma eni (px)','42'],['Collision height (px)','Toqquşma hündürlüyü (px)','24']])await field(en,azLabel).fill(value)
   const add=d.getByRole('button',{name:az?'Hissə əlavə et':'Add part',exact:true});await add.click();await add.click()
   const rows=d.locator('.modular-part')
   for(let i=0;i<recipe.parts.length;i++){
    const row=rows.nth(i),part=recipe.parts[i];await row.locator('select').first().selectOption(part.sourceAssetId)
    await row.locator('input[type=text]').fill(part.name)
    for(const [j,value] of [...part.sourceAnchor,part.x,part.y].entries())await row.locator('input[type=number]').nth(j).fill(String(value))
   }
   const preview=d.getByRole('button',{name:az?'Modul obyektə önizlə':'Preview modular asset',exact:true}),apply=d.getByRole('button',{name:az?'Modul qaralama yarat':'Create modular draft',exact:true})
   const previewOnce=async()=>{const r=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_assembly.preview');await preview.click();const response=await (await r).json();assert.ok(response.ok,response.error?.message);await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled);return response}
   assert.ok(await apply.isDisabled());const first=await previewOnce();assert.deepEqual(first.result.recipe,recipe)
   assert.equal(await d.locator('img').last().getAttribute('src'),'data:image/png;base64,'+expected.data)
   assert.equal((await d.locator('img').last().boundingBox()).width,72)
   assert.equal((await d.locator('img').last().boundingBox()).height,64)
   assert.equal((await api('render.preview',{assetId:actual.wall.assetId})).version,before.version)
   await rows.nth(2).getByRole('button',{name:az?'Hissəni yuxarı keçir':'Move part up'}).click();assert.ok(await apply.isDisabled());const reordered=await previewOnce();assert.deepEqual(reordered.result.recipe.parts.map(p=>p.name),['Wall','Door','Roof'])
   await rows.nth(1).getByRole('button',{name:az?'Hissəni yuxarı keçir':'Move part up'}).click();const behind=await previewOnce();assert.notEqual(behind.result.data,expected.data,'Door behind wall must change the native pixels')
   await rows.nth(0).getByRole('button',{name:az?'Hissəni aşağı keçir':'Move part down'}).click();await rows.nth(1).getByRole('button',{name:az?'Hissəni aşağı keçir':'Move part down'}).click()
   await previewOnce();assert.equal(await d.locator('img').last().getAttribute('src'),'data:image/png;base64,'+expected.data)
   await d.locator('details summary').click();const downloadPromise=page.waitForEvent('download');await d.getByRole('button',{name:az?'Yoxlanmış resepti endir':'Download reviewed recipe'}).click();const download=await downloadPromise,file=join(out,'reviewed-'+viewportWidth+'.recipe.json');await download.saveAs(file)
   const json=JSON.parse(await readFile(file,'utf8'));assert.equal(json.format,'spriteforge.modular-assembly.recipe.v1');assert.equal(typeof json.projectId,'string');assert.deepEqual(json.recipe,recipe)
   const textarea=d.locator('textarea');await textarea.fill(JSON.stringify({...json,projectId:'unknown-project'}));await d.getByRole('button',{name:az?'Resepti yüklə':'Load recipe',exact:true}).click();assert.ok(await apply.isDisabled());assert.match(await d.locator('[role=status]').textContent(),az?/başqa layihə/:/different project/)
   await d.getByLabel(az?'Resept JSON-unu aç':'Open recipe JSON',{exact:true}).setInputFiles(file);await page.waitForFunction(expected=>document.querySelector('dialog[open] [role=status]').textContent===expected,az?'Resept yükləndi. Qaralama yaratmazdan əvvəl önizləməyə baxın.':'Recipe loaded. Preview before creating a draft.')
   await previewOnce();assert.equal(await d.locator('img').last().getAttribute('src'),'data:image/png;base64,'+expected.data)
   await d.evaluate(e=>e.scrollTop=0);await page.screenshot({path:join(out,'modular-controls-'+viewportWidth+'.png')})
   assert.ok(await d.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   await d.locator('.modular-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'modular-preview-'+viewportWidth+'.png')})
   const reply=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_assembly.apply')
   await apply.click();const applied=await (await reply).json();assert.ok(applied.ok,applied.error?.message);await d.waitFor({state:'hidden'})
   const id=applied.result.assetId,render=await api('render.preview',{assetId:id})
   assert.equal(render.version,before.version+1);assert.equal(render.result.data,expected.data)
   assert.equal(applied.result.asset.layers.length,3);assert.deepEqual(applied.result.asset.collision,recipe.collision)
   assert.deepEqual(applied.result.asset.pivot,[36/72,60/64])
   for(const [sourceId,old] of Object.entries(originals))assert.equal((await api('render.preview',{assetId:sourceId})).result.data,old.result.data)
   await change('history.undo');await assert.rejects(api('render.preview',{assetId:id}))
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.surfaces.push({viewportWidth,locale:az?'az':'en',nativePreviewExact:true,orderMatters:true,recipeDownloadRestore:true,wrongProjectRejected:true,previewReadOnly:true,sourceUnchanged:true,oneUndo:true,noHorizontalOverflow:true,pixels:expected.metrics.visiblePixels})
  }finally{sdk.close();await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: modular construction desktop + AZ390, three native source dimensions, exact SDK preview, recipe download/load, project identity, order, metadata, no source edits and one Undo.')
}finally{await browser?.close();await server.stop()}
