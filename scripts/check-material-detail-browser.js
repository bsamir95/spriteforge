import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,bitmap,png} from '../core/raster.js'
import {oklab,rgbNumber} from '../core/adaptive-palette.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/material-detail-browser');await mkdir(out,{recursive:true})
const tree=await readFile('sample/reference-to-game-holdouts/crawl-tree.png')
const ramps={leaves:['#28483d','#3e6548','#58804d','#79a15a'],bark:['#342a32','#503c42','#694936','#896047']}
const detail=[...ramps.leaves,'#a9bc72','#203a31','#32573f','#496f4a','#689052'].sort((a,b)=>oklab(rgbNumber(a))[0]-oklab(rgbNumber(b))[0])
const palette=[...detail,...ramps.bark]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1050},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
   const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
   const importPng=async(name,bytes)=>{const imp=pending('image.import');await page.locator('#import').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:bytes});const imported=await done(imp),id=imported.result.assetId;await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id);return imported.result.asset}
   const open=async()=>{const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click();await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Adapt full material tones'),exact:true}).click();const d=page.getByRole('dialog',{name:await t('Adapt full material tones'),exact:true});await d.waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));return d}
   const selectLayer=async(d,index,layerId)=>{const req=pending('reference_style.swatches');await d.getByLabel(await t('Layer'),{exact:true}).nth(index).selectOption(layerId);await done(req);await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'))}
   const btn=async(d,key)=>d.getByRole('button',{name:await t(key),exact:true})
   const imported=await importPng('Credited Crawl mangrove',tree),im=decode(tree)
   const maskFor=barkMask=>{const m=bitmap(im.w,im.h);for(let i=0;i<im.w*im.h;i++){
    const x=i%im.w,y=Math.floor(i/im.w),opaque=im.data[i*4+3]===255,ink=im.data.readUIntBE(i*4,3)===0
    const trunk=y>=22||(y>=16&&y<22&&x>=14&&x<=19)
    if(opaque&&!ink&&trunk===barkMask)m.data.writeUInt32BE(0xffffffff,i*4)
   }return png(m).toString('base64')}
   const splitArgs={assetId:imported.id,layerId:imported.layers[0].id,parts:[{name:'Canopy mask',mask:maskFor(false)},{name:'Bark mask',mask:maskFor(true)}],expectedVersion:(await api('workspace.inspect')).version}
   const splitPreview=await api('reference_component.multi_preview',splitArgs)
   const split=await change('reference_component.multi_apply',{...splitArgs,fingerprint:splitPreview.result.fingerprint},true)
   const sourceId=split.assetId,original=(await api('render.preview',{assetId:sourceId})).result.data
   await change('style.update',{patch:{palette,materials:ramps,locked:true}})
   const before=await api('workspace.inspect'),d=await open()
   await selectLayer(d,0,split.parts[0].layerId);await d.getByLabel(await t('Profile material'),{exact:true}).nth(0).selectOption('leaves')
   await (await btn(d,'Add another part')).click();await selectLayer(d,1,split.parts[1].layerId);await d.getByLabel(await t('Profile material'),{exact:true}).nth(1).selectOption('bark')
   const capture=async()=>{const request=pending('reference_style.adapt_preview');await (await btn(d,'Preview full material adaptation')).click();const response=await done(request);await d.getByAltText(await t('Material after'),{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.reference-style-adapt-dialog').hasAttribute('aria-busy'));return response}
   const baseline=await capture();assert.equal(baseline.version,before.version);assert.equal(baseline.result.before,original);assert.equal(baseline.result.parts[0].detailContrast,undefined)
   const checkbox=d.getByLabel(await t('Use extra material shades'),{exact:true}).first();await checkbox.check()
   const apply=await btn(d,'Save material-adapted editable copy');assert.ok(await apply.isDisabled())
   const ordered=d.getByLabel(await t('Ordered detail palette HEX colors'),{exact:true})
   await d.getByLabel(await t('Choose a project palette color'),{exact:true}).selectOption('#203a31');await (await btn(d,'Add chosen shade')).click();assert.equal((await ordered.inputValue()).split(', ')[0],'#203a31')
   await ordered.fill([...detail].reverse().join(', '));await (await btn(d,'Sort selected tones dark to light')).click();assert.equal(await ordered.inputValue(),detail.join(', '));const reviewed=await capture(),m=reviewed.result.parts[0].detailContrast
   assert.deepEqual(reviewed.result.parts[0].detailPalette,detail);assert.equal(reviewed.version,before.version);assert.equal(baseline.result.before,reviewed.result.before)
   assert.ok(m.proposed.collapsedStrongEdges<m.baseline.collapsedStrongEdges*.7);assert.equal(m.proposed.reversedStrongEdges,0);assert.ok(await apply.isDisabled())
   const A=decode(Buffer.from(original,'base64')),B=decode(Buffer.from(reviewed.result.after,'base64'));assert.equal(A.w,B.w);assert.equal(A.h,B.h)
   for(let i=0;i<A.data.length;i+=4)assert.equal(A.data[i+3],B.data[i+3])
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4');await d.getByAltText(await t('Material before'),{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'detail-preview-'+width+'.png')})
   const counts=d.getByText(await t('Four tones versus detail palette'),{exact:true});await counts.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'detail-metrics-'+width+'.png')});assert.ok(!(await d.innerText()).includes('{before}'))
   for(const [k,p] of [['source',original],['four-tone',baseline.result.after],['detail',reviewed.result.after]])await writeFile(join(out,k+'-'+width+'.png'),Buffer.from(p,'base64'))
   await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check();assert.ok(await apply.isEnabled());await checkbox.uncheck();assert.ok(await apply.isDisabled())
   const again=await capture();assert.equal(again.result.after,baseline.result.after);assert.equal(again.result.fingerprint,baseline.result.fingerprint)
   await checkbox.check();const rereview=await capture();assert.equal(rereview.result.fingerprint,reviewed.result.fingerprint)
   await d.getByLabel(await t('I reviewed the color changes and warnings'),{exact:true}).check();const sv=pending('reference_style.adapt_apply');await apply.click();const saved=await done(sv);await d.waitFor({state:'hidden'});assert.equal(saved.version,before.version+1)
   assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.after)
   assert.equal((await api('render.preview',{assetId:sourceId})).result.data,original);assert.deepEqual((await api('workspace.inspect')).result.style,before.result.style)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',fixture:'Credited Crawl mangrove, explicit masks',detail,m,globalReversals:reviewed.result.reversedEdges.count,outsidePalette:reviewed.result.outsideProjectPalettePixels,sortDraftVerified:true,exactCopy:true,alphaExact:true,profileAndSourceUnchanged:true,defaultFingerprintUnchanged:true,consentInvalidated:true,oneUndo:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: real Crawl mangrove material detail adaptation, EN1440 + AZ390.')
}finally{await browser.close()}
