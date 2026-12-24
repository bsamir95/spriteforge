import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {studio} from '../sdk.js'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/reference-multiface-fit-browser')
await mkdir(out,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'spriteforge-fit-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try {
 for(const [fixture,width,frontW,rightW,height,depth] of [['v2',1440,24,10,22,8],['stone',390,20,12,12,8]]){
  const db=join(dir,fixture+'.db'),server=await testServer(db),sdk=studio({database:db})
  const page=await browser.newPage({viewport:{width,height:width===390?844:1050},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  try {
   if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const ids=[]
   for(const file of ['front',fixture==='stone'?'right':'side','top']){
    const imp=pending('image.import')
    await page.locator('#import').setInputFiles({name:file+'.png',mimeType:'image/png',buffer:await readFile(join('sample/reference-multiface',fixture,file+'.png'))})
    const imported=await (await imp).json();assert.ok(imported.ok)
    const id=imported.result.assetId;ids.push(id)
    await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id)
   }
   const ws=await api('workspace.inspect'),entry=page.locator('#reference-studio-entry')
   if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page)
   const label=await t('Assemble three visible faces')
   await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:label,exact:true}).click()
   const d=page.getByRole('dialog',{name:label,exact:true}),btn=async key=>d.getByRole('button',{name:await t(key),exact:true}),field=async key=>d.getByLabel(await t(key),{exact:true})
   const selectors=await field('Face source sprite')
   for(let i=0;i<3;i++)await selectors.nth(i).selectOption(ids[i])
   const get=async key=>Number(await (await field(key)).inputValue())
   const geomKeys=['Canvas width','Canvas height','Shared corner X','Shared corner Y','Left endpoint X','Left endpoint Y','Right endpoint X','Right endpoint Y','Common upright height']
   const geometryValues=()=>Promise.all(geomKeys.map(get))
   const before=await geometryValues(),fit=await btn('Fit geometry to selected face sizes')
   const rightH=(await field('Face source height')).nth(1)
   await rightH.fill(String(height-1));await fit.click()
   await d.getByText(await t('Fit requires front and right source rectangles of equal height.'),{exact:true}).waitFor()
   assert.deepEqual(await geometryValues(),before)
   await rightH.fill(String(height))
   await fit.click()
   const fitted=await geometryValues(),expected=[frontW+rightW+8,height+depth+8,frontW+4,depth+4,4,depth+4,frontW+rightW+4,4,height]
   assert.deepEqual(fitted,expected)
   await (await field('I confirm these are three visible flat faces')).check()
   const p=pending('reference_multiface.preview');await (await btn('Preview three-face assembly')).click()
   const res=await p,args=res.request().postDataJSON().args,body=await res.json();assert.ok(body.ok,body.error?.message)
   const sdkPreview=await sdk.call('reference_multiface.preview',args);assert.ok(sdkPreview.ok,sdkPreview.error?.message);assert.deepEqual(sdkPreview.result,body.result)
   const confirm=await field('I reviewed all three faces and spatial metadata')
   await confirm.check();assert.ok(await (await btn('Save assembled editable asset')).isEnabled())
   await (await field('Pixel comparison zoom')).selectOption('4');await confirm.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,fixture+'-fit.png')})
   await fit.click();assert.ok(await (await btn('Save assembled editable asset')).isDisabled())
   assert.equal((await api('workspace.inspect')).version,ws.version)
   assert.equal(body.result.metrics.transparentHoles,0);assert.deepEqual(errors,[])
   report.push({fixture,width,before,fitted,manualGeometryEntriesAvoided:fitted.filter((x,i)=>x!==before[i]).length,oneClick:true,inconsistentHeightRefused:true,reviewInvalidated:true,projectUnchanged:true,sdkPreviewExact:true,metrics:body.result.metrics})
  }finally{await page.close();await sdk.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: fitted geometry on V2 English and stone Azerbaijani; SDK parity.')
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
