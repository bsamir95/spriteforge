import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { studio } from '../sdk.js'

const out=resolve(process.argv[2]??'output/modular-span-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser;const report={surfaces:[]}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const viewportWidth of [1440,390]){
  const az=viewportWidth===390,page=await browser.newPage({viewport:{width:viewportWidth,height:az?844:960},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});page.setDefaultTimeout(15000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const sdk=studio({database:':memory:'})
  const fixtures=[
   {name:'Start '+viewportWidth,width:12,height:16,color:'#a05e43',points:[[0,1],[11,1],[11,15],[0,15]],definition:{kind:'wall',sockets:[{name:'out',point:[12,8],accepts:['wall']}]}},
   {name:'Repeat '+viewportWidth,width:16,height:16,color:'#d8b58b',points:[[0,1],[15,1],[15,15],[0,15]],definition:{kind:'wall',sockets:[{name:'in',point:[0,8],accepts:['wall']},{name:'out',point:[16,8],accepts:['wall']}]}},
   {name:'End '+viewportWidth,width:12,height:16,color:'#a05e43',points:[[0,1],[11,1],[11,15],[0,15]],definition:{kind:'wall',sockets:[{name:'in',point:[0,8],accepts:['wall']}]}},
   {name:'Sign '+viewportWidth,width:10,height:6,color:'#40322a',points:[[0,1],[9,1],[9,5],[0,5]]}
  ]
  const create=async(call,f,open=false)=>{const a=await call('asset.create',{name:f.name,width:f.width,height:f.height,category:'Props'},open),r=a.result??a;const args={assetId:r.assetId,layerId:r.asset.layers[0].id};await call('draw.stroke',{...args,kind:'polygon',filled:true,color:f.color,points:f.points});return args}
  const click=key=>page.locator('[data-do="'+key+'"]').click()
  const openProps=async()=>{if(az&&!await page.locator('[data-do=properties]').isVisible())await click('toggleright');await click('properties')}
  try{
   const actual=[],native=[]
   for(const f of fixtures){
    for(const [call,inspect,list] of [[sdk.call,sdk.call,native],[change,api,actual]]){
      const a=await create(call,f,call===change);list.push(a)
      if(f.definition)await call('modular_component.register',{assetId:a.assetId,definition:f.definition,expectedVersion:(await inspect('workspace.inspect')).version})
    }
   }
   const seg=(f,i,role)=>({sourceAssetId:f[i].assetId,layerIds:[f[i].layerId],...(role!=='start'?{inSocket:'in'}:{}),...(role!=='end'?{outSocket:'out'}:{})})
   const recipe=(f,count=3)=>({name:'Span '+viewportWidth,width:112,height:64,category:'Props',count,pivot:[56,64],tracks:[{origin:[8,8],step:[16,0],start:seg(f,0,'start'),repeat:seg(f,1,'repeat'),end:seg(f,2,'end')},{origin:[8,32],step:[16,0],count:2,repeat:seg(f,1,'repeat')}],overlays:[{sourceAssetId:f[3].assetId,layerIds:[f[3].layerId],x:32,y:10,sourceAnchor:[0,0],name:'Sign'}]})
   const expected=(await sdk.call('modular_span.preview',{recipe:recipe(native),expectedVersion:(await sdk.call('workspace.inspect')).version})).result
   const before=await api('workspace.inspect')
   await openProps();await click('modularSpan');const d=page.getByRole('dialog',{name:az?'Modul sırasını təkrarla':'Repeat modular span',exact:true})
   const field=(en,azLabel)=>d.getByLabel(az?azLabel:en,{exact:true});await field('Name','Ad').fill('Span '+viewportWidth);await field('Canvas width (px)','Kətanın eni (px)').fill('112');await field('Canvas height (px)','Kətanın hündürlüyü (px)').fill('64')
   const rows=d.locator('.modular-part:has(.span-segment)')
   const first=rows.nth(0),setField=(row,en,a)=>row.getByLabel(az?a:en,{exact:true})
   const fillOrigin=async(row,x,y)=>{await setField(row,'Track origin X (px)','Sıranın başlanğıcı X (px)').fill(String(x));await setField(row,'Track origin Y (px)','Sıranın başlanğıcı Y (px)').fill(String(y))}
   const fillSeg=async(row,i,role)=>{const segment=row.locator('.span-segment').nth(role==='repeat'?0:role==='start'?1:2);await setField(segment,'Source asset','Mənbə obyekti').selectOption(actual[i].assetId);if(role!=='start')await setField(segment,'Input socket','Giriş nöqtəsi').selectOption('in');if(role!=='end')await setField(segment,'Output socket','Çıxış nöqtəsi').selectOption('out')}
   await fillOrigin(first,8,8);await fillSeg(first,1,'repeat');await fillSeg(first,0,'start');await fillSeg(first,2,'end')
   await d.getByRole('button',{name:az?'Sıra əlavə et':'Add track',exact:true}).click();const second=rows.nth(1);await fillOrigin(second,8,32);await fillSeg(second,1,'repeat')
   await second.getByRole('checkbox',{name:az?'Fərdi təkrar sayı təyin et':'Set individual repeat count'}).check();await setField(second,'Track repeat count','Sıranın təkrar sayı').fill('2')
   await d.getByRole('button',{name:az?'Üst hissə əlavə et':'Add overlay',exact:true}).click()
   const over=d.locator('.modular-part:not(:has(.span-segment))');await setField(over,'Source asset','Mənbə obyekti').selectOption(actual[3].assetId);await setField(over,'Optional part name','Hissənin adı (istəyə bağlı)').fill('Sign');await setField(over,'Target X (px)','Hədəf X (px)').fill('32');await setField(over,'Target Y (px)','Hədəf Y (px)').fill('10')
   const preview=d.getByRole('button',{name:az?'Təkrarlanan sıraya önizlə':'Preview repeated span'}),apply=d.getByRole('button',{name:az?'Sıra qaralaması yarat':'Create span draft'})
   async function doPreview(){const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_span.preview'),preview.click()]);const j=await res.json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled);return j}
   const result=await doPreview();assert.deepEqual(result.result.recipe,recipe(actual));assert.equal(result.result.data,expected.data);assert.equal(result.version,before.version);assert.equal(result.result.tracks[0].count,3);assert.equal(result.result.tracks[1].count,2)
   const count=field('Repeat count','Təkrar sayı');await count.fill('4');assert.ok(await apply.isDisabled());const wide=await doPreview();assert.notEqual(wide.result.data,result.result.data);assert.equal(wide.result.expandedRecipe.parts.length,result.result.expandedRecipe.parts.length+1)
   await count.fill('3');assert.equal((await doPreview()).result.data,expected.data)
   await d.locator('.modular-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'span-preview-'+viewportWidth+'.png')});assert.ok(await d.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   await d.locator('details summary').click();const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:az?'Yoxlanmış resepti endir':'Download reviewed recipe'}).click()]);const file=join(out,'span-'+viewportWidth+'.recipe.json');await download.saveAs(file);assert.deepEqual(JSON.parse(await readFile(file,'utf8')).recipe,recipe(actual))
   await count.fill('4');await field('Open recipe JSON','Resept JSON-unu aç').setInputFiles(file);await page.waitForFunction(expected=>document.querySelector('dialog[open] [role=status]').textContent===expected,az?'Resept yükləndi. Qaralama yaratmazdan əvvəl önizləməyə baxın.':'Recipe loaded. Preview before creating a draft.')
   assert.equal((await doPreview()).result.data,expected.data)
   const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='modular_span.apply'),apply.click()]);const saved=await res.json();assert.ok(saved.ok,saved.error?.message);await d.waitFor({state:'hidden'});assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,expected.data);assert.equal(saved.version,before.version+1);await change('history.undo');await assert.rejects(api('render.preview',{assetId:saved.result.assetId}));assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.surfaces.push({viewportWidth,locale:az?'az':'en',nativeExact:true,tracks:2,caps:2,overlays:1,changingCountChangesPixels:true,recipeReplay:true,oneUndo:true,noHorizontalOverflow:true})
  }finally{sdk.close();await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: native span UI, two rows, end caps, overlay, exact SDK, changed count, recipe replay, undo, desktop + AZ390')
}finally{await browser?.close();await server.stop()}
