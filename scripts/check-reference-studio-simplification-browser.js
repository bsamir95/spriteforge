import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

// The actual previous UI module is served only to the baseline page; no
// working-tree rollback or replacement of the application core.
const base=execFileSync('git',['show','e9f24c2:public/reference-studio-panel.js'],{encoding:'utf8'})
const out=resolve(process.argv[2]??'output/reference-studio-simplification')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const input=new PNG({width:16,height:16}),colors=[[35,28,35,255],[106,70,52,255],[218,178,132,255]]
for(let y=0;y<16;y++)for(let x=0;x<16;x++)input.data.set(colors[Math.min(2,Math.floor(x/6))],4*(y*16+x))
input.data.fill(0,0,4)
const fixture=PNG.sync.write(input),hash=b=>createHash('sha256').update(b).digest('hex'),report=[]
try{
 for(const width of [1440,390])for(const phase of ['before','after']){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  const requestSizes=[],responseSizes=[];let navigationClicks=0,operationClicks=0,record=false
  page.on('request',r=>{if(record&&r.url().endsWith('/api/call'))requestSizes.push(Buffer.byteLength(r.postData()??''))})
  page.on('response',async r=>{if(record&&r.url().endsWith('/api/call')){try{responseSizes.push((await r.body()).length)}catch{}}})
  try{
   if(phase==='before')await page.route('**/reference-studio-panel.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:base}))
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const b=async(scope,key)=>scope.getByRole('button',{name:await t(key),exact:true})
   const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry')
    if(!await entry.isVisible()){await page.locator('[data-do=toggleleft]').click();if(record)navigationClicks++}
    await entry.click();if(record)navigationClicks++
    const d=page.getByRole('dialog',{name:await t('Reference Studio'),exact:true});await d.waitFor()
    assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
    return d
   }
   const go=async(d,key,stage)=>{
    const target=await b(d,key)
    if(!await target.isVisible()){
     assert.equal(phase,'after')
     await d.locator('[data-reference-stage="'+stage+'"]').click();if(record)navigationClicks++
    }
    await target.click();if(record)operationClicks++
   }
   const inventory=async(d,selection)=>{
    const count=await d.evaluate(n=>n.querySelectorAll('button.outline').length),stageCount=await d.locator('[data-reference-stage]').count()
    const actionCount=phase==='after'?await d.locator('[data-reference-route]').count():count
    const rendered=await d.evaluate(n=>({scrollHeight:n.scrollHeight,clientHeight:n.clientHeight,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}))
    await d.screenshot({path:join(out,phase+'-'+selection+'-'+width+'.png')})
    if(phase==='before')return {actionCount,stageCount,rendered,buttons:await d.locator('button.outline').evaluateAll(ns=>ns.map(n=>({label:n.textContent,enabled:!n.disabled})))}
    assert.equal(stageCount,5);assert.ok(actionCount<=3)
    const all=d.locator('[data-reference-all]');await all.focus();await page.keyboard.press('Enter')
    const search=d.getByRole('searchbox',{name:await t('Search Reference Studio tools')})
    assert.ok(await search.evaluate(n=>document.activeElement===n))
    const buttons=await d.locator('[data-reference-route]').evaluateAll(ns=>ns.map(n=>({label:n.textContent,enabled:!n.disabled,key:n.dataset.referenceRoute})))
    assert.equal(buttons.length,36);assert.equal(new Set(buttons.map(b=>b.key)).size,36)
    await search.fill(await t('Separate several reviewed parts'))
    assert.equal(await d.locator('[data-reference-route]').count(),1)
    assert.equal(await d.locator('[data-reference-route]').getAttribute('data-reference-route'),'materialRegions')
    await search.fill(await t('Saved material masks'));assert.equal(await d.locator('[data-reference-route]').count(),1);assert.equal(await d.locator('[data-reference-route]').getAttribute('data-reference-route'),'materialBrushStudio')
    await search.fill('no-such-tool-zxq');assert.equal(await d.locator('[data-reference-route]').count(),0)
    await search.fill('');assert.equal(await d.locator('[data-reference-route]').count(),36)
    assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
    await d.screenshot({path:join(out,'all-tools-'+selection+'-'+width+'.png')})
    await d.locator('[data-reference-back]').click()
    // The five stage views collectively expose the exact same route set;
    // keyboard-trigger a stage and verify its complete inventory.
    const stageIds=await d.locator('[data-reference-stage]').evaluateAll(ns=>ns.map(n=>n.dataset.referenceStage))
    const byStage=[]
    for(const id of stageIds){
     const stage=d.locator('[data-reference-stage="'+id+'"]');await stage.focus();await page.keyboard.press('Enter')
     byStage.push(...await d.locator('[data-reference-route]').evaluateAll(ns=>ns.map(n=>n.dataset.referenceRoute)))
     assert.ok(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
     await d.locator('[data-reference-back]').click()
    }
    assert.deepEqual(byStage.sort(),buttons.map(b=>b.key).sort())
    return {actionCount,stageCount,rendered,buttons,allToolsCount:buttons.length,keyboardStageAndSearch:true}
   }
   await (await b(page,'Start here')).click();await (await b(page,'Start a blank project')).click()
   const project=page.getByRole('dialog',{name:await t('New project')})
   await project.locator('[name=name]').fill('Reference workflow');await (await b(project,'Create')).click();await project.waitFor({state:'hidden'})
   const blank=await open(),blankMetrics=await inventory(blank,'blank')
   await (await b(blank,'Close')).click()
   record=true
   let d=await open();await go(d,'Prepare reference image','prepare')
   const prep=page.getByRole('dialog',{name:await t('Prepare reference image')})
   await prep.locator('input[type=file]').setInputFiles({name:'local-test.png',mimeType:'image/png',buffer:fixture})
   await prep.locator('[name=name]').fill('Native sprite')
   for(const k of ['width','height'])await prep.locator('[name='+k+']').fill('16')
   await prep.locator('[name=padding]').fill('0')
   const pp=wait('reference.prepare_preview');await (await b(prep,'Preview')).click();operationClicks++;await done(pp)
   const ss=wait('reference.prepare_asset');await (await b(prep,'Save editable sprite')).click();operationClicks++;const original=await done(ss);await prep.waitFor({state:'hidden'})
   const assetId=original.result.assetId,originalImage=(await api('render.preview',{assetId})).result.data
   const u=await open();record=false;const unselectedMetrics=await inventory(u,'unselected');record=true
   await go(u,'Select on canvas','select')
   const canvas=page.locator('#canvas'),box=await canvas.boundingBox();assert.ok(box.width>16)
   const mask=wait('selection.create_mask')
   await page.mouse.move(box.x+.5*box.width/16,box.y+.5*box.height/16);await page.mouse.down()
   await page.mouse.move(box.x+15.5*box.width/16,box.y+15.5*box.height/16,{steps:8});await page.mouse.up();await done(mask);operationClicks++
   d=await open();record=false;const selectedMetrics=await inventory(d,'selected');record=true
   await go(d,'Material tones','edit')
   const tones=page.getByRole('dialog',{name:await t('Material tones')})
   const colorsBox=tones.getByRole('region',{name:await t('Colors in selection')})
   const buttons=colorsBox.locator('[data-source-swatch]');await buttons.first().waitFor()
   const swatches=(await buttons.allTextContents()).filter(x=>/^#[0-9a-f]{6}/i.test(x)).map(s=>s.slice(0,7))
   assert.equal(swatches.length,3)
   const luma=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0)
   swatches.sort((a,b)=>luma(a)-luma(b))
   for(const color of swatches){await colorsBox.locator('[data-source-swatch="'+color+'"]').click();operationClicks++}
   const cp=wait('material_ramp.preview');await (await b(tones,'Compare material tones')).click();operationClicks++;const reviewed=await done(cp)
   const beforeSave=await api('workspace.inspect')
   assert.equal((await api('render.preview',{assetId})).result.data,originalImage)
   const ap=wait('material_ramp.apply');await (await b(tones,'Save tones as editable copy')).click();operationClicks++;const applied=await done(ap);await tones.waitFor({state:'hidden'})
   assert.equal(applied.version,beforeSave.version+1)
   d=await open();await go(d,'Export asset','export')
   const exporter=page.getByRole('dialog',{name:await t('Export Center')})
   const download=page.waitForEvent('download');await (await b(exporter,'Download')).click();operationClicks++
   const bytes=await readFile(await (await download).path()),output=PNG.sync.read(bytes),expected=PNG.sync.read(Buffer.from(reviewed.result.after,'base64'))
   assert.deepEqual(output.data,expected.data);assert.equal((await api('render.preview',{assetId})).result.data,originalImage)
   assert.equal(output.width,16);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   record=false
   await change('history.undo')
   assert.equal((await api('workspace.inspect')).result.assets.length,beforeSave.result.assets.length)
   assert.equal((await api('render.preview',{assetId})).result.data,originalImage)
   report.push({phase,width,locale:az?'az':'en',blankMetrics,unselectedMetrics,selectedMetrics,navigationClicks,operationClicks,apiRequests:requestSizes.length,requestBodyBytes:requestSizes.reduce((a,b)=>a+b,0),responseBodyBytes:responseSizes.reduce((a,b)=>a+b,0),rgbaHash:hash(output.data),pngHash:hash(bytes),aliasLabel:await t('Separate several reviewed parts'),includesAuditReads:true,sourceUnchanged:true,oneUndo:true,editableCopy:true,exportExact:true})
  }finally{await page.close();await server.stop()}
 }
 for(const width of [1440,390]){
  const prior=report.find(r=>r.width===width&&r.phase==='before'),next=report.find(r=>r.width===width&&r.phase==='after')
  assert.equal(prior.rgbaHash,next.rgbaHash)
  assert.equal(prior.pngHash,next.pngHash)
  for(const key of ['blankMetrics','unselectedMetrics','selectedMetrics']){
   const routes=new Map(next[key].buttons.map(b=>[b.label,b.enabled]))
   for(const old of prior[key].buttons){
    if(!routes.has(old.label)){assert.equal(old.label,prior.aliasLabel);continue}
    assert.equal(routes.get(old.label),old.enabled,old.label)
   }
   assert.equal(prior[key].buttons.filter(b=>!routes.has(b.label)).length,1)
  }
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: e9f24c2 baseline and simplified Studio real EN1440/AZ390 workflow')
}finally{await browser.close()}
