import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { studio } from '../sdk.js'
const out=resolve(process.argv[2]??'output/modular-sockets-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser
const guarded=process.env.SPRITEFORGE_CONTACT_GUARD==='1'
const report={surfaces:[],...(guarded?{contactGuard:true}:{})}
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
  const fixtures=[{name:'Wall '+viewportWidth,width:48,height:40,color:'#d8b58b',points:[[3,4],[44,4],[44,38],[3,38]],definition:{kind:'wall',sockets:[{name:'top',point:[24,4],accepts:['roof']}]}},{name:'Roof '+viewportWidth,width:32,height:18,color:'#a05e43',points:[[0,16],[16,1],[31,16]],definition:{kind:'roof',sockets:[{name:'base',point:[16,16],accepts:['wall']}]}}]
  const create=async(call,f,open=false)=>{const a=await call('asset.create',{name:f.name,width:f.width,height:f.height,category:'Props'},open),r=a.result??a;const args={assetId:r.assetId,layerId:r.asset.layers[0].id};await call('draw.stroke',{...args,kind:'polygon',filled:true,color:f.color,points:f.points});return args}
  const click=key=>page.locator('[data-do="'+key+'"]').click()
  const openProps=async()=>{if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright');await click('properties')}
  try{
   const native=[],actual=[]
   for(const [i,f] of fixtures.entries()){
    const n=await create(sdk.call,f),v=(await sdk.call('render.preview',{assetId:n.assetId})).version
    await sdk.call('modular_component.register',{assetId:n.assetId,definition:f.definition,expectedVersion:v});native.push(n)
    const a=await create(change,f,true);actual.push(a);const old=await api('render.preview',{assetId:a.assetId})
    await openProps();await click('modularComponent');const d=page.getByRole('dialog',{name:az?'Modul birləşmə nöqtələri':'Component sockets',exact:true});await d.getByLabel(az?'Modulun növü':'Component kind',{exact:true}).fill(f.definition.kind);await d.getByRole('button',{name:az?'Nöqtə əlavə et':'Add socket'}).click();const s=f.definition.sockets[0]
    await d.getByLabel(az?'Nöqtənin adı':'Socket name',{exact:true}).fill(s.name);await d.getByLabel(az?'Uyğun hissə növləri (vergüllə ayırın)':'Accepts component kinds (comma separated)',{exact:true}).fill(s.accepts[0])
    // Actual native source image and live coordinate click; direct numeric field for confirmation.
    await page.waitForFunction(()=>document.querySelector('dialog[open] .modular-source-canvas img')?.complete&&document.querySelector('dialog[open] .modular-source-canvas img')?.naturalWidth>0)
    const source=d.locator('.modular-source-canvas');await source.scrollIntoViewIfNeeded();const bounds=await source.boundingBox();assert.equal(bounds.width,f.width*4);await page.mouse.click(Math.ceil(bounds.x+s.point[0]*4+1),Math.ceil(bounds.y+s.point[1]*4+1))
    assert.equal(await d.getByLabel(az?'Nöqtə X (px)':'Socket X (px)',{exact:true}).inputValue(),String(s.point[0]));assert.equal(await d.getByLabel(az?'Nöqtə Y (px)':'Socket Y (px)',{exact:true}).inputValue(),String(s.point[1]))
    if(i===0)await page.screenshot({path:join(out,'socket-editor-'+viewportWidth+'.png')})
    const [resp]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_component.register'),d.getByRole('button',{name:az?'Birləşmə nöqtələrini saxla':'Save component sockets',exact:true}).click()])
    const result=await resp.json();assert.ok(result.ok,result.error?.message);await d.waitFor({state:'hidden'});const inspect=await api('asset.inspect',{assetId:a.assetId});assert.deepEqual(inspect.result.asset.modularComponent,f.definition);assert.equal((await api('render.preview',{assetId:a.assetId})).result.data,old.result.data);assert.equal(inspect.version,old.version+1)
   }
   const makeRecipe=(f)=>({name:'Attached house '+viewportWidth,width:72,height:64,category:'Props',pivot:[36,64],...(guarded?{contactGuard:{radius:3,minPixels:2}}:{}),parts:[{sourceAssetId:f[0].assetId,layerIds:[f[0].layerId],x:12,y:18,sourceAnchor:[0,0],name:'Wall'},{sourceAssetId:f[1].assetId,layerIds:[f[1].layerId],attachment:{parentPart:0,parentSocket:'top',socket:'base'},name:'Roof'}]})
   const expected=(await sdk.call('modular_assembly.preview',{recipe:makeRecipe(native),expectedVersion:(await sdk.call('workspace.inspect')).version})).result
   const recipe=makeRecipe(actual),before=await api('workspace.inspect')
   await openProps();await click('modularAssembly');const d=page.getByRole('dialog',{name:az?'Modul konstruksiyası':'Modular construction',exact:true})
   const field=(en,azLabel)=>d.getByLabel(az?azLabel:en,{exact:true});await field('Name','Ad').fill(recipe.name);await field('Canvas width (px)','Kətanın eni (px)').fill('72');await field('Canvas height (px)','Kətanın hündürlüyü (px)').fill('64')
   const rows=d.locator('.modular-part'),first=rows.nth(0);await first.locator('select').first().selectOption(actual[0].assetId);await first.locator('input[type=text]').fill('Wall');await first.getByLabel(az?'Hədəf X (px)':'Target X (px)',{exact:true}).fill('12');await first.getByLabel(az?'Hədəf Y (px)':'Target Y (px)',{exact:true}).fill('18')
   await d.getByRole('button',{name:az?'Hissə əlavə et':'Add part'}).click();const second=rows.nth(1);await second.locator('select').first().selectOption(actual[1].assetId);await second.locator('input[type=text]').fill('Roof');const attach=second.getByRole('checkbox',{name:az?'Əvvəlki hissəyə birləşdir':'Attach to an earlier part'});assert.ok(await attach.isEnabled());await attach.check()
   await second.getByLabel(az?'Üst hissə':'Parent part',{exact:true}).selectOption('1');await second.getByLabel(az?'Üst hissənin nöqtəsi':'Parent socket',{exact:true}).selectOption('top');await second.getByLabel(az?'Birləşən hissənin nöqtəsi':'Child socket',{exact:true}).selectOption('base')
   if(guarded){
    await d.getByRole('checkbox',{name:az?'Birləşmə nöqtəsində piksel təmasını yoxla':'Verify attachment pixel contact'}).check()
    await field('Socket contact radius (px)','Birləşmə təmas radiusu (px)').fill('3')
    await field('Minimum touching pixels','Minimum təmas pikselləri').fill('2')
   }
   assert.ok(await second.getByRole('button',{name:az?'Hissəni yuxarı keçir':'Move part up'}).isDisabled());assert.ok(await first.getByRole('button',{name:az?'Hissəni sil':'Remove part'}).isDisabled())
   const preview=d.getByRole('button',{name:az?'Modul obyektə önizlə':'Preview modular asset'}),apply=d.getByRole('button',{name:az?'Modul qaralama yarat':'Create modular draft'})
   async function doPreview(){const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_assembly.preview'),preview.click()]);const j=await res.json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled);return j}
   if(guarded){
    await field('Minimum touching pixels','Minimum təmas pikselləri').fill('64')
    const [reject]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_assembly.preview'),preview.click()])
    const failure=await reject.json();assert.equal(failure.ok,false);assert.match(failure.error.message,/contact too small/)
    await page.waitForFunction(expected=>document.querySelector('dialog[open] [role=status]').textContent.includes(expected),az?'birləşmə təması kifayət deyil':'Attachment contact too small')
    assert.ok(await apply.isDisabled());assert.equal((await api('workspace.inspect')).version,before.version)
    await field('Minimum touching pixels','Minimum təmas pikselləri').fill('2')
   }
   const actualPreview=await doPreview();assert.deepEqual(actualPreview.result.recipe,recipe);assert.equal(actualPreview.result.data,expected.data);assert.deepEqual(actualPreview.result.partPlacements[1].origin,[20,6]);assert.equal(actualPreview.version,before.version);assert.equal(await d.locator('.modular-resolved li').count(),guarded?2:1);if(guarded)assert.deepEqual(actualPreview.result.metrics.attachmentContacts,expected.metrics.attachmentContacts)
   await d.locator('.modular-resolved').first().scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'attachment-preview-'+viewportWidth+'.png')});assert.ok(await d.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   await d.locator('details summary').click();const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:az?'Yoxlanmış resepti endir':'Download reviewed recipe'}).click()]);const file=join(out,'attached-'+viewportWidth+'.recipe.json');await download.saveAs(file);const json=JSON.parse(await readFile(file,'utf8'));assert.deepEqual(json.recipe,recipe)
   await attach.uncheck();if(guarded)await d.getByRole('checkbox',{name:az?'Birləşmə nöqtəsində piksel təmasını yoxla':'Verify attachment pixel contact'}).uncheck();assert.ok(await apply.isDisabled());await field('Open recipe JSON','Resept JSON-unu aç').setInputFiles(file);await page.waitForFunction(expected=>document.querySelector('dialog[open] [role=status]').textContent===expected,az?'Resept yükləndi. Qaralama yaratmazdan əvvəl önizləməyə baxın.':'Recipe loaded. Preview before creating a draft.');assert.ok(await rows.nth(1).getByRole('checkbox',{name:az?'Əvvəlki hissəyə birləşdir':'Attach to an earlier part'}).isChecked())
   if(guarded)assert.ok(await d.getByRole('checkbox',{name:az?'Birləşmə nöqtəsində piksel təmasını yoxla':'Verify attachment pixel contact'}).isChecked());assert.equal((await doPreview()).result.data,expected.data)
   const [result]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_assembly.apply'),apply.click()]);const saved=await result.json();assert.ok(saved.ok,saved.error?.message);await d.waitFor({state:'hidden'});assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,expected.data);assert.equal(saved.version,before.version+1);await change('history.undo');await assert.rejects(api('render.preview',{assetId:saved.result.assetId}));assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.surfaces.push({viewportWidth,locale:az?'az':'en',registrationByPixelClick:true,sourceUnchanged:true,compatibleSockets:true,exactSdkPixels:true,resolvedOrigin:[20,6],parentOrderAndRemovalProtected:true,recipeDownloadReplay:true,oneUndo:true,noHorizontalOverflow:true,...(guarded?{contactGuardRoundTrip:true,insufficientContactRejectedInUi:true,contacts:actualPreview.result.metrics.attachmentContacts}:{})})
  }finally{sdk.close();await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: component socket registration by native pixel click, compatible attachment, reviewed recipe replay, exact SDK and one Undo, desktop + AZ390.')
}finally{await browser?.close();await server.stop()}
