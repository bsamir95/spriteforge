import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {unzipSync} from 'fflate'
import {testServer} from '../../test-server.js'
const input=resolve(process.argv[2]??'sample/pro-reference-intelligence-g/prepared/spinning-wheel-native.png')
const out=resolve(process.argv[3]??'output/reference-workflow-wheel')
await mkdir(out,{recursive:true})
const bytes=await readFile(input),src=PNG.sync.read(bytes),sha=b=>createHash('sha256').update(b).digest('hex')
assert.deepEqual([src.width,src.height],[56,56])
// Explicitly review one small upper-arc sample. This is not a semantic whole-wheel prediction.
const rect={x:29,y:3,width:18,height:10},colors=new Set(),gold=Buffer.alloc(src.data.length)
let count=0
for(let y=rect.y;y<rect.y+rect.height;y++)for(let x=rect.x;x<rect.x+rect.width;x++){
 const at=(y*56+x)*4
 if(src.data[at+3]===255){colors.add('#'+src.data.subarray(at,at+3).toString('hex'));gold.fill(255,at,at+4);count++}
}
assert.ok(count>0&&colors.size<=256)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const proof=[]
try{
for(const [width,locale] of [[1440,'en'],[390,'az']]){
 const server=await testServer(),page=await browser.newPage({viewport:{width,height:width===390?844:1050},hasTouch:width===390})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
 try{
  await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
  await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
  const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const btn=async(scope,k)=>scope.getByRole('button',{name:await t(k),exact:true})
  const fld=async(scope,k)=>scope.getByLabel(await t(k),{exact:true})
  const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const done=async ev=>{const j=await(await ev).json();assert.ok(j.ok,j.error?.message);return j}
  const open=async()=>{const e=page.locator('#reference-studio-entry');if(!await e.isVisible())await page.locator('[data-do=toggleleft]').click();await e.click();return page.getByRole('dialog',{name:await t('Reference Studio'),exact:true})}
  const ready=()=>page.waitForFunction(()=>!document.querySelector('dialog[open] section')?.inert)
  const download=async fn=>{const [d]=await Promise.all([page.waitForEvent('download'),fn()]);return readFile(await d.path())}
  await(await btn(page,'Start here')).click();await(await btn(page,'Start a blank project')).click()
  const blank=page.getByRole('dialog',{name:await t('New project')})
  await blank.locator('[name=name]').fill('Wheel reference '+locale);await(await btn(blank,'Create')).click();await blank.waitFor({state:'hidden'})
  const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'Spinning wheel native.png',mimeType:'image/png',buffer:bytes})
  const imported=(await done(imp)).result,assetId=imported.assetId
  await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),assetId)
  const original=(await api('render.preview',{assetId})).result.data,decoded=PNG.sync.read(Buffer.from(original,'base64'))
  for(let i=0;i<src.data.length;i+=4){assert.equal(decoded.data[i+3],src.data[i+3]);if(src.data[i+3])assert.equal(decoded.data.readUInt32BE(i),src.data.readUInt32BE(i))}
  let d=await open();await d.locator('[data-reference-stage=select]').click();await d.locator('[data-reference-route=referenceSelect]').click()
  const canvas=page.locator('#canvas');await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
  const box=await canvas.boundingBox(),position=(x,y)=>[box.x+(x+.5)*box.width/56,box.y+(y+.5)*box.height/56]
  const sel=pending('selection.create_mask');await page.mouse.move(...position(rect.x,rect.y));await page.mouse.down();await page.mouse.move(...position(rect.x+rect.width-1,rect.y+rect.height-1),{steps:10});await page.mouse.up();await done(sel)
  d=await open();await d.locator('[data-reference-all]').click();await d.getByRole('searchbox').fill(await t('Saved material masks'));const route=d.locator('[data-reference-route=materialBrushStudio]');assert.ok(await route.isEnabled());await route.click()
  const panel=page.getByRole('dialog',{name:await t('Material brush studio'),exact:true});await panel.waitFor();await ready()
  await panel.locator('textarea').first().fill([...colors].join(', '));await(await fld(panel,'Use connected seed pixels')).uncheck()
  await(await fld(panel,'Selection update')).selectOption('intersect')
  await(await fld(panel,'Material mask name')).fill('Upper wheel arc · reviewed visible sample')
  const before=(await api('workspace.inspect')).version
  const p=pending('material_masks.preview');await(await btn(panel,'Preview material mask')).click();const candidate=await done(p);await ready()
  assert.equal(candidate.version,before);assert.equal(candidate.result.selectedPixels,count)
  assert.deepEqual(PNG.sync.read(Buffer.from(candidate.result.mask,'base64')).data,gold)
  await panel.getByAltText(await t('Material mask overlay'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'wheel-mask-'+locale+'.png')})
  const sp=pending('material_masks.save');await(await btn(panel,'Save reviewed mask')).click();const saved=await done(sp);await ready();assert.equal(saved.version,before+1)
  const masks=(await api('material_masks.list',{assetId})).result.masks;assert.equal(masks[0].pixels,count)
  assert.equal((await api('render.preview',{assetId})).result.data,original);await(await btn(panel,'Close')).click()
  d=await open();await d.locator('[data-reference-stage=review]').click();await d.locator('[data-reference-route=referenceStyleFit]').click()
  const fitPanel=page.getByRole('dialog',{name:await t('Inspect project style fit'),exact:true})
  const fp=pending('reference_style.fit');await(await btn(fitPanel,'Review project style fit')).click();const fit=await done(fp)
  assert.equal(fit.version,saved.version);assert.equal(fit.result.declarations.perspective.status,'unknown');assert.equal(fit.result.declarations.lighting.status,'unknown')
  await fitPanel.locator('[data-fit-field=visibleColors]').waitFor();await page.screenshot({path:join(out,'wheel-fit-'+locale+'.png')});await(await btn(fitPanel,'Close')).click()
  d=await open();await d.locator('[data-reference-stage=export]').click();const archive=await download(()=>d.locator('[data-reference-route=saveProjectFile]').click())
  await writeFile(join(out,'wheel-'+locale+'.spriteforge'),archive)
  d=await open();await d.locator('[data-reference-stage=export]').click();await d.locator('[data-reference-route=export]').click()
  const exp=page.getByRole('dialog');await exp.getByRole('heading',{name:await t('Export Center')}).waitFor()
  await exp.getByLabel(await t('Format')).selectOption('reusable');const pack=unzipSync(await download(()=>btn(exp,'Download').then(b=>b.click())))
  const native=PNG.sync.read(Buffer.from(pack['asset.png']));assert.deepEqual(native.data,decoded.data)
  const meta=JSON.parse(Buffer.from(pack['asset.json']));assert.equal(meta.sha256.rgba,sha(decoded.data))
  await exp.waitFor({state:'hidden'})
  await page.locator('#project').click();await(await btn(page,'Open editable project')).click()
  const dialog=page.getByRole('dialog');await(await fld(dialog,'Spriteforge project file')).setInputFiles({name:'wheel.spriteforge',mimeType:'application/json',buffer:archive})
  const reopen=pending('project.import_file');await(await btn(dialog,'Open project')).click();const restored=await done(reopen),projectId=restored.result.id
  const assets=(await api('workspace.inspect',{projectId})).result.assets,asset=assets.find(a=>a.id===assetId);assert.ok(asset)
  assert.deepEqual((await api('material_masks.list',{projectId,assetId})).result.masks,masks)
  assert.equal((await api('render.preview',{projectId,assetId})).result.data,original)
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await writeFile(join(out,'wheel-mask.png'),Buffer.from(candidate.result.mask,'base64'))
  proof.push({width,locale,inputSha:sha(bytes),sourceRGBA:sha(decoded.data),rect,exactColors:colors.size,reviewedPixels:count,independentGoldExact:true,native:fit.result.native,palette:fit.result.palette,sourceUnchanged:true,archiveReopened:true,nativePNGExact:true,maskExact:true,unknownCameraAndLight:true,noOverflow:true,errors})
  console.log('PASS wheel',locale,width)
 }finally{await page.close();await server.stop()}
}
await writeFile(join(out,'report.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
