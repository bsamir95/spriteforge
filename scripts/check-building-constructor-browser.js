import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
import {studio} from '../sdk.js'

const out=resolve(process.argv[2]??'output/building-constructor-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const viewportWidth of [1440,390]){
  const az=viewportWidth===390,page=await browser.newPage({viewport:{width:viewportWidth,height:az?844:960},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});page.setDefaultTimeout(20000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
  const sdk=studio({database:':memory:'})
  try{
   const baseline=await api('workspace.inspect'),title=az?'Bina konstruktoru':'Building Constructor'
   const open=async()=>{if(az&&!await page.locator('[data-do=new]:visible').first().isVisible())await click('toggleleft');await click('new');await click('buildingConstructor')}
   await open()
   const d=page.getByRole('dialog',{name:title,exact:true}),f=(en,a)=>d.getByLabel(az?a:en,{exact:true})
   await f('Name','Ad').fill('Unseen corner house '+viewportWidth)
   const cell=(x,y)=>d.locator('.building-plan-cell[data-x="'+x+'"][data-y="'+y+'"]')
   const draw=d.getByRole('button',{name:az?'Düzbucaqlı çək':'Draw rectangle',exact:true})
   async function rect(x,y,X,Y){await draw.click();await cell(x,y).click();await cell(X,Y).click()}
   assert.equal(await d.locator('.building-room').count(),0)
   await rect(0,0,2,1)
   await f('New roof form','Yeni dam forması').selectOption('gable-y')
   await f('New wall height (px)','Yeni divarın hündürlüyü (px)').fill('30')
   await rect(0,2,0,3)
   const rooms=d.locator('.building-room'),second=rooms.nth(1)
   assert.equal(await rooms.count(),2)
   await f('Seed','Toxum').fill('73')
   await f('Cell size (px)','Xana ölçüsü (px)').selectOption('16')
   await f('Roof pitch (px)','Damın mailliyi (px)').fill('9')
   await f('Facade material','Fasad materialı').selectOption('stone')
   const recipe={name:'Unseen corner house '+viewportWidth,plan:{width:5,height:5,rooms:[
      {id:'room-1',x:0,y:0,width:3,height:2,roof:'gable-x',kind:'room',wallHeight:34},
      {id:'room-2',x:0,y:2,width:1,height:2,roof:'gable-y',kind:'room',wallHeight:30}]},
    appearance:{seed:73,cellSize:16,roofPitch:9,facade:'stone'}}
   const preview=d.getByRole('button',{name:az?'Binaya önizlə':'Preview building',exact:true}),apply=d.getByRole('button',{name:az?'Bina qaralaması yarat':'Create building draft',exact:true})
   async function doPreview(expectOk=true){const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='building_constructor.preview'),preview.click()]);const j=await res.json();assert.equal(j.ok,expectOk,j.error?.message);if(expectOk)await page.waitForFunction(()=>!document.querySelector('dialog[open].building-dialog button.primary').disabled);return j}
   const expected=(await sdk.call('building_constructor.preview',{recipe,expectedVersion:(await sdk.call('workspace.inspect')).version})).result
   const initial=await doPreview();assert.deepEqual(initial.result.recipe,recipe);assert.equal(initial.result.data,expected.data);assert.equal(initial.version,baseline.version)
   await d.locator('.building-plan-grid').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'footprint-'+viewportWidth+'.png')})
   // A disconnected rectangle must be rejected without saving or enabling Apply.
   await rect(4,4,4,4);assert.equal(await rooms.count(),3);const rejected=await doPreview(false);assert.match(rejected.error.message,/connected/i);assert.ok(await apply.isDisabled());assert.equal((await api('workspace.inspect')).version,baseline.version)
   await rooms.nth(2).getByRole('button',{name:az?'Otağı sil':'Remove room',exact:true}).click()
   // Extend the exact same plan with another cell width; preview must change.
   const expanded=structuredClone(recipe);expanded.plan.rooms[1].width=2
   await second.getByLabel(az?'Otağın eni (xana)':'Room width (cells)',{exact:true}).fill('2')
   await second.getByLabel(az?'Dam forması':'Roof form',{exact:true}).selectOption('barrel-y')
   await second.getByLabel(az?'Otağın dam örtüyü':'Room roof covering',{exact:true}).selectOption('wood-shake')
   await second.getByLabel(az?'Otağın fasad materialı':'Room facade material',{exact:true}).selectOption('timber')
   await f('Roof covering','Dam örtüyü').selectOption('slate')
   await f('Window style','Pəncərə forması').selectOption('pointed')
   await f('Door style','Qapı forması').selectOption('double')
   await f('Facade ornament','Fasad bəzəyi').selectOption('stone-band')
   await f('Gable detail','Damüstü fasad bəzəyi').selectOption('oculus')
   await f('Chimney','Baca').selectOption('none')
   await f('Entrance wall','Giriş divarı').selectOption('s')
   await f('Entrance cell X','Giriş xanası X').fill('1')
   await f('Entrance cell Y','Giriş xanası Y').fill('4')
   Object.assign(expanded.plan.rooms[1],{roof:'barrel-y',roofCover:'wood-shake',facade:'timber'})
   Object.assign(expanded.appearance,{roofCover:'slate',windowStyle:'pointed',doorStyle:'double',ornament:'stone-band',gableDetail:'oculus',chimney:'none',entrance:{x:0,y:3,side:'s'}})
   await f('Character clearance','Personaj üçün giriş boşluğu').selectOption('on')
   const cramped=await doPreview(false);assert.match(cramped.error.message,/does not fit/);assert.ok(await apply.isDisabled())
   await f('Character width (px)','Personaj eni (px)').fill('10')
   await f('Character height (px)','Personaj hündürlüyü (px)').fill('18')
   expanded.appearance.doorClearance={width:10,height:18,margin:1}
   const next=await doPreview();assert.equal(next.result.metadata.openings.find(o=>o.kind==='door').clearance.visiblePixels,240);assert.deepEqual(next.result.recipe,expanded);assert.notEqual(next.result.data,initial.result.data)
   const nextExpected=(await sdk.call('building_constructor.preview',{recipe:expanded,expectedVersion:(await sdk.call('workspace.inspect')).version})).result
   assert.equal(next.result.data,nextExpected.data)
   await d.locator('.modular-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'preview-'+viewportWidth+'.png')});await writeFile(join(out,'native-'+viewportWidth+'.png'),Buffer.from(next.result.data,'base64'))
   const zoom=f('Building preview zoom','Bina önizləməsinin miqyası');await zoom.selectOption('2');assert.ok(await apply.isEnabled());assert.equal(await d.locator('.modular-pictures img').evaluate(i=>i.style.width),String(next.result.width*2)+'px');await zoom.selectOption('1')
   assert.ok(await d.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   await d.locator('details summary').click();const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:az?'Yoxlanmış resepti endir':'Download reviewed recipe'}).click()]);const file=join(out,'building-'+viewportWidth+'.recipe.json');await download.saveAs(file);assert.deepEqual(JSON.parse(await readFile(file,'utf8')).recipe,expanded)
   await f('Seed','Toxum').fill('95');assert.ok(await apply.isDisabled());await f('Open recipe JSON','Resept JSON-unu aç').setInputFiles(file)
   await page.waitForFunction(expected=>document.querySelector('dialog[open] .modular-status').textContent===expected,az?'Resept yükləndi. Qaralama yaratmazdan əvvəl önizləməyə baxın.':'Recipe loaded. Preview before creating a draft.')
   assert.equal((await doPreview()).result.data,nextExpected.data)
   const [resp]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='building_constructor.apply'),apply.click()]);const saved=await resp.json();assert.ok(saved.ok,saved.error?.message);await d.waitFor({state:'hidden'});assert.equal(saved.version,baseline.version+1)
   const assetId=saved.result.assetId,actual=(await api('render.preview',{assetId})).result;assert.equal(actual.data,nextExpected.data)
   const inspect=(await api('asset.inspect',{assetId})).result.asset;assert.deepEqual(inspect.buildingConstruction.recipe,expanded)
   if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright')
   await click('properties');await click('editBuildingPlan')
   assert.equal(await d.locator('.building-room').count(),2);assert.equal(await doPreview().then(r=>r.result.data),nextExpected.data)
   await d.getByRole('button',{name:az?'Bağla':'Close',exact:true}).click();await d.waitFor({state:'hidden'})
   assert.equal((await api('workspace.inspect')).version,saved.version);await change('history.undo');await assert.rejects(api('render.preview',{assetId}))
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.surfaces.push({viewportWidth,locale:az?'az':'en',shape:'L',createdByGrid:true,disconnectedRejected:true,extendedRoomWidth:true,explicitArchitectureProfile:true,characterClearanceRejectedAndVerified:true,nativeSdkParity:true,oneUndo:true,reviewedRecipeDownloadReload:true,reopenSavedPlan:true,noHorizontalOverflow:true})
  }finally{sdk.close();await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: native building constructor from empty grid, L footprint, extension, exact SDK, invalid topology, recipe replay, saved-plan reopen, one Undo; desktop + AZ390')
}finally{await browser?.close();await server.stop()}
