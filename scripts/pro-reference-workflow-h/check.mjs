import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {unzipSync} from 'fflate'
import {testServer} from '../test-server.js'
const srcBytes=await readFile('sample/pro-reference-workflow-h/bell-stand.png')
const src=PNG.sync.read(srcBytes),out=resolve(process.argv[2]??'output/reference-workflow-h')
await mkdir(out,{recursive:true})
const base=execFileSync('git',['show','12d79154fe012e011dc5ef34463a5fa11af4710c:public/reference-multipart-panel.js'],{encoding:'utf8'})
const hash=b=>createHash('sha256').update(b).digest('hex')
const extract=([x,y,w,h])=>{const pixels=Buffer.alloc(src.data.length);let n=0;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const i=(yy*48+xx)*4;if(src.data[i+3]){src.data.copy(pixels,i,i,i+4);n++}}return{pixels,n}}
const rects={wrong:[15,15,19,27],roof:[3,2,42,16],correct:[15,26,19,16],empty:[0,0,2,2]}
const wrong=extract(rects.wrong),roof=extract(rects.roof),correct=extract(rects.correct)
const rest=Buffer.from(src.data);let residual=0
for(let i=0;i<rest.length;i+=4){if(roof.pixels[i+3]||correct.pixels[i+3])rest.fill(0,i,i+4);if(rest[i+3])residual++}
let overlap=0;for(let i=3;i<wrong.pixels.length;i+=4)if(wrong.pixels[i]&&roof.pixels[i])overlap++
assert.ok(overlap>0)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const [width,locale] of [[1440,'en'],[390,'az']])for(const variant of ['baseline','improved']){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height:width===390?844:1050},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
   if(variant==='baseline')await page.route('**/reference-multipart-panel.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:base}))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(m=>!!m.s.p))
   const t=(key,params={})=>page.evaluate(async ([key,params])=>(await import('/i18n.js')).t(key,params),[key,params])
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const btn=async(scope,k)=>scope.getByRole('button',{name:await t(k),exact:true})
   const fld=async(scope,k)=>scope.getByLabel(await t(k),{exact:true})
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async ev=>{const j=await(await ev).json();assert.ok(j.ok,j.error?.message);await page.waitForFunction(v=>import('/app.js').then(m=>m.s.version>=v),j.version);return j}
   const waitPanel=()=>page.waitForFunction(()=>!document.querySelector('dialog[open]')?.hasAttribute('aria-busy'))
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();return page.getByRole('dialog',{name:await t('Reference Studio'),exact:true})}
   const capturePanel=async()=>{const d=await open();await d.locator('[data-reference-stage=select]').click();await d.locator('[data-reference-route=referenceMultiCapture]').click();return page.getByRole('dialog',{name:await t('Separate captured selections'),exact:true})}
   const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
   const select=async ([x,y,w,h])=>{const d=await open();await d.locator('[data-reference-stage=select]').click();await d.locator('[data-reference-route=referenceSelect]').click();await ready()
    const box=await page.locator('#canvas').boundingBox(),pos=(xx,yy)=>[box.x+(xx+.5)*box.width/48,box.y+(yy+.5)*box.height/56]
    const p=pending('selection.create_mask');await page.mouse.move(...pos(x,y));await page.mouse.down();await page.mouse.move(...pos(x+w-1,y+h-1),{steps:8});await page.mouse.up();const r=await done(p);await ready();return r}
   const snap=async panel=>await panel.getByAltText(await t('Captured selection mask'),{exact:true}).evaluateAll(ns=>ns.map(n=>n.parentElement.textContent))
   const capture=async(panel,name,n)=>{await(await fld(panel,'New layer name')).fill(name);const p=pending('reference_component.capture_selection');await(await btn(panel,'Capture current canvas selection')).click();const r=await done(p);await waitPanel();assert.equal(r.result.pixels,n);return r}
   const expectFail=async(panel,tool,action,pattern)=>{const p=pending(tool);await action();const r=await(await p).json();assert.equal(r.ok,false);assert.match(r.error.message,pattern);await waitPanel();return r}
   await(await btn(page,'Start here')).click();await(await btn(page,'Start a blank project')).click()
   const blank=page.getByRole('dialog',{name:await t('New project')})
   await blank.locator('[name=name]').fill('Bell correction '+locale+' '+variant);const creating=pending('project.create');await(await btn(blank,'Create')).click();const projectId=(await done(creating)).result.id;await blank.waitFor({state:'hidden'})
   const importing=pending('image.import');await page.locator('#import').setInputFiles({name:'New bell stand.png',mimeType:'image/png',buffer:srcBytes})
   const imported=(await done(importing)).result,assetId=imported.assetId
   await page.waitForFunction(id=>import('/app.js').then(m=>m.s.id===id),assetId)
   const original=(await api('render.preview',{assetId})).result.data;assert.deepEqual(PNG.sync.read(Buffer.from(original,'base64')).data,src.data)
   await select(rects.wrong);let panel=await capturePanel();await capture(panel,'Lower bronze bell',wrong.n);await(await btn(panel,'Close')).click()
   await select(rects.roof);panel=await capturePanel();await capture(panel,'Roof canopy',roof.n)
   const two=await snap(panel);assert.equal(two.length,2)
   const beforeBad=(await api('workspace.inspect')).version
   await expectFail(panel,'reference_component.multi_preview',()=>btn(panel,'Preview separated parts').then(b=>b.click()),/overlap/)
   assert.equal((await api('workspace.inspect')).version,beforeBad);assert.ok(await(await btn(panel,'Save multipart editable copy')).isDisabled())
   await(await btn(panel,'Close')).click()
   await select(rects.empty);panel=await capturePanel()
   // Baseline requires removing the earlier mask; attempting the same name is
   // explicitly rejected. A failed new capture leaves only the second part.
   if(variant==='baseline'){
    assert.equal(await panel.getByRole('button',{name:await t('Replace captured part: {name}',{name:'Lower bronze bell'})}).count(),0)
    await(await fld(panel,'New layer name')).fill('Lower bronze bell')
    await(await btn(panel,'Capture current canvas selection')).click()
    await panel.getByRole('status').filter({hasText:await t('Part names must be unique')}).waitFor()
    await(await btn(panel,'Remove part')).first().click()
    await(await fld(panel,'New layer name')).fill('Lower bronze bell')
    await expectFail(panel,'reference_component.capture_selection',()=>btn(panel,'Capture current canvas selection').then(b=>b.click()),/visible source pixel/)
    assert.equal((await snap(panel)).length,1);assert.ok(await(await btn(panel,'Preview separated parts')).isDisabled())
   }else{
    const replace=panel.getByRole('button',{name:await t('Replace captured part: {name}',{name:'Lower bronze bell'}),exact:true})
    const oldMasks=await panel.getByAltText(await t('Captured selection mask'),{exact:true}).evaluateAll(ns=>ns.map(n=>n.src))
    const v=(await api('workspace.inspect')).version
    await expectFail(panel,'reference_component.capture_selection',()=>replace.click(),/visible source pixel/)
    assert.equal((await api('workspace.inspect')).version,v)
    assert.deepEqual(await panel.getByAltText(await t('Captured selection mask'),{exact:true}).evaluateAll(ns=>ns.map(n=>n.src)),oldMasks)
    assert.equal((await snap(panel)).length,2)
    assert.ok(await(await btn(panel,'Save multipart editable copy')).isDisabled())
   }
   await panel.screenshot({path:join(out,variant+'-rejected-'+locale+'.png')})
   await(await btn(panel,'Close')).click()
   await select(rects.correct);panel=await capturePanel()
   if(variant==='baseline')await capture(panel,'Lower bronze bell',correct.n)
   else{
    const v=(await api('workspace.inspect')).version
    const p=pending('reference_component.capture_selection')
    await panel.getByRole('button',{name:await t('Replace captured part: {name}',{name:'Lower bronze bell'}),exact:true}).click()
    const r=await done(p);await waitPanel();assert.equal(r.version,v);assert.equal(r.result.pixels,correct.n)
   }
   assert.equal((await snap(panel)).length,2)
   const p=pending('reference_component.multi_preview');await(await btn(panel,'Preview separated parts')).click();const review=await done(p);await waitPanel()
   assert.equal(review.result.selectedPixels,roof.n+correct.n);assert.equal(review.result.residualPixels,residual)
   const order=review.result.parts.map(x=>x.name)
   assert.deepEqual(order,variant==='baseline'?['Roof canopy','Lower bronze bell']:['Lower bronze bell','Roof canopy'])
   await panel.getByAltText(await t('Proposed separate layers')).waitFor()
   await panel.screenshot({path:join(out,variant+'-corrected-'+locale+'.png')})
   const q=pending('reference_component.multi_apply');await(await btn(panel,'Save multipart editable copy')).click();const saved=await done(q);await panel.waitFor({state:'hidden'})
   assert.equal(saved.version,review.version+1);const copy=saved.result.assetId
   const rb=async(assetId,layerId)=>(await api('render.preview',{assetId,...(layerId?{layerId}:{})})).result.data
   assert.equal(await rb(copy),original);assert.equal(await rb(assetId),original)
   const layerMap=Object.fromEntries(saved.result.parts.map(r=>[r.name,r.layerId]))
   const beforeLayers={residual:await rb(copy,saved.result.residualLayerId),roof:await rb(copy,layerMap['Roof canopy']),bell:await rb(copy,layerMap['Lower bronze bell'])}
   for(const [key,gold] of [['residual',rest],['roof',roof.pixels],['bell',correct.pixels]])assert.deepEqual(PNG.sync.read(Buffer.from(beforeLayers[key],'base64')).data,gold)
   // Real manual paint edit on exactly one separated bronze texel.
   await page.waitForFunction(id=>import('/app.js').then(m=>m.s.id===id),copy)
   const layerSelector=page.locator('[data-layer="'+layerMap['Lower bronze bell']+'"]')
   if(!await layerSelector.isVisible()){if(!await page.locator('[data-do=layers]').isVisible())await page.locator('[data-do=toggleright]').click();await page.locator('[data-do=layers]').click()}
   await layerSelector.click()
   if(!await page.locator('#hex').isVisible())await page.locator('[data-do=toggleleft]').click()
   await page.locator('#hex').fill('#daa85d');await page.locator('#hex').press('Tab')
   // Close mobile palette/right drawer before interacting with the canvas.
   if(width===390){
    if(await page.evaluate(()=>document.body.classList.contains('mobile-left')))await page.locator('[data-do=toggleleft]').click()
    if(await page.evaluate(()=>document.body.classList.contains('mobile-right')))await page.locator('[data-do=toggleright]').click()
   }
   await page.locator('[data-do="tool:pencil"]:visible').first().click();await ready()
   const box=await page.locator('#canvas').boundingBox(),draw=pending('draw.stroke')
   await page.mouse.click(box.x+22.5*box.width/48,box.y+32.5*box.height/56)
   await done(draw);await ready()
   const finalGold=Buffer.from(src.data),target=(32*48+22)*4;finalGold.set(Buffer.from('daa85dff','hex'),target)
   const finalBell=Buffer.from(correct.pixels);finalBell.set(Buffer.from('daa85dff','hex'),target)
   const actual=PNG.sync.read(Buffer.from(await rb(copy),'base64'))
   assert.deepEqual(actual.data,finalGold)
   assert.deepEqual(PNG.sync.read(Buffer.from(await rb(copy,layerMap['Lower bronze bell']),'base64')).data,finalBell)
   assert.equal(await rb(copy,saved.result.residualLayerId),beforeLayers.residual);assert.equal(await rb(copy,layerMap['Roof canopy']),beforeLayers.roof);assert.equal(await rb(assetId),original)
   const download=async fn=>{const [d]=await Promise.all([page.waitForEvent('download'),fn()]);return readFile(await d.path())}
   let d=await open();await d.locator('[data-reference-stage=export]').click()
   const archive=await download(()=>d.locator('[data-reference-route=saveProjectFile]').click())
   const portable=JSON.parse(archive);assert.equal(Object.keys(portable.project.assets).length,2)
   d=await open();await d.locator('[data-reference-stage=export]').click();await d.locator('[data-reference-route=export]').click()
   const exp=page.getByRole('dialog');await exp.getByRole('heading',{name:await t('Export Center')}).waitFor()
   await exp.getByLabel(await t('Format')).selectOption('reusable');const pack=unzipSync(await download(()=>btn(exp,'Download').then(b=>b.click())))
   assert.deepEqual(PNG.sync.read(Buffer.from(pack['asset.png'])).data,finalGold);assert.equal(JSON.parse(Buffer.from(pack['asset.json'])).sha256.rgba,hash(finalGold));await exp.waitFor({state:'hidden'})
   await page.locator('#project').click();await(await btn(page,'Open editable project')).click()
   const dialog=page.getByRole('dialog');await(await fld(dialog,'Spriteforge project file')).setInputFiles({name:'bell.spriteforge',mimeType:'application/json',buffer:archive})
   const reopen=pending('project.import_file');await(await btn(dialog,'Open project')).click();const reopened=await done(reopen);assert.notEqual(reopened.result.id,projectId)
   const reopenedAssets=(await api('workspace.inspect',{projectId:reopened.result.id})).result.assets
   assert.equal(reopenedAssets.find(a=>a.id===copy).layers.length,3)
   assert.deepEqual(PNG.sync.read(Buffer.from((await api('render.preview',{projectId:reopened.result.id,assetId:copy})).result.data,'base64')).data,finalGold)
   const pcopy=JSON.parse(Buffer.from((await api('project.export_file',{projectId:reopened.result.id})).result.data,'base64'))
   assert.deepEqual(pcopy.project.assets[copy].layers,portable.project.assets[copy].layers)
   for(const l of pcopy.project.assets[copy].layers)assert.equal(pcopy.blobs[l.pixels],portable.blobs[l.pixels])
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   if(variant==='improved'){await writeFile(join(out,'bell-'+locale+'.spriteforge'),archive);await writeFile(join(out,'bell-'+locale+'-edited.png'),pack['asset.png'])}
   report.push({width,locale,variant,initialWrong:wrong.n,overlap,roof:roof.n,corrected:correct.n,remaining:residual,draftAfterRejectedRetry:variant==='baseline'?1:2,partOrder:order,oneManualEdit:true,sourceUnchanged:true,allLayersExact:true,portableExact:true,exportRGBA:hash(finalGold),errors})
   console.log('PASS',width,locale,variant)
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
