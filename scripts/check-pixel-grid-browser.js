import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,set,color,decode,png} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/pixel-grid-browser');await mkdir(out,{recursive:true})
const lines=['..aa.....','.abca....','aabbca...','a.bcca..d','aaabbc.dd','.abbddddd','...dd.d..']
const inks={a:'#724d32',b:'#778a59',c:'#e1ad62',d:'#4a6c7980'}
const native=bitmap(9,7),scaled=bitmap(39,33)
for(let y=0;y<7;y++)for(let x=0;x<9;x++)if(lines[y][x]!=='.')set(native,x,y,color(inks[lines[y][x]]))
for(let y=0;y<28;y++)for(let x=0;x<36;x++){const off=(Math.floor(y/4)*9+Math.floor(x/4))*4;scaled.data.set(native.data.subarray(off,off+4),((y+2)*39+x+1)*4)}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:950},hasTouch:az})
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});page.setDefaultTimeout(15000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForSelector('#reference-studio-entry', {state:'attached'});await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p));console.log('ready',width)
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
   const open=async()=>{
    const entry=page.locator('#reference-studio-entry')
    if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Recover native pixel grid'),exact:true}).click()
    return page.getByRole('dialog',{name:await t('Recover native pixel grid'),exact:true})
   }
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
   const before=await api('workspace.inspect'),panel=await open(),button=async key=>panel.getByRole('button',{name:await t(key),exact:true})
   await panel.getByLabel(await t('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:'exact-upscaled.png',mimeType:'image/png',buffer:png(scaled)})
   const r1=pending('pixel_refinement.grid_inspect');await (await button('Inspect pixel grid')).click();const r=await done(r1)
   assert.equal(r.result.status,'ambiguous');assert.deepEqual(r.result.candidates.map(c=>c.scale),[4,2]);assert.equal(r.version,before.version)
   await panel.getByRole('radio').first().waitFor()
   assert.equal(await panel.locator('input[type=radio]:checked').count(),0);assert.ok(await (await button('Create recovered editable copy')).isDisabled())
   await panel.getByRole('radio').first().check()
   const r2=pending('pixel_refinement.grid_preview');await (await button('Preview selected grid')).click();const reviewed=await done(r2)
   assert.equal(reviewed.version,before.version);assert.deepEqual(decode(Buffer.from(reviewed.result.data,'base64')),native)
   await panel.getByAltText(await t('Recovered native pixel sprite'),{exact:true}).waitFor()
   await panel.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('4')
   await panel.getByAltText(await t('Recovered native pixel sprite'),{exact:true}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'grid-reviewed-'+width+'.png')})
   await writeFile(join(out,'native-'+width+'.png'),Buffer.from(reviewed.result.data,'base64'))
   // Re-selecting another valid candidate invalidates reviewed commit.
   await panel.getByRole('radio').nth(1).check();assert.ok(await (await button('Create recovered editable copy')).isDisabled())
   await panel.getByRole('radio').first().check()
   const r3=pending('pixel_refinement.grid_preview');await (await button('Preview selected grid')).click();await done(r3)
   await panel.getByLabel(await t('Asset name'),{exact:true}).fill('Browser recovery '+width)
   const r4=pending('pixel_refinement.grid_create_copy');await (await button('Create recovered editable copy')).click();const saved=await done(r4);await panel.waitFor({state:'hidden'})
   assert.equal(saved.version,before.version+1);assert.equal(saved.result.asset.pixelScale,1);assert.equal(saved.result.asset.layers.length,1);assert.equal((await api('render.preview',{assetId:saved.result.assetId})).result.data,reviewed.result.data)
   await change('history.undo');assert.equal((await api('workspace.inspect')).result.assets.length,before.result.assets.length)
   const second=await open()
   const bad=bitmap(20,20);for(let y=0;y<20;y++)for(let x=0;x<20;x++)set(bad,x,y,[x*7,y*9,(x+y)*3,255])
   await second.getByLabel(await t('Reference PNG or JPEG file'),{exact:true}).setInputFiles({name:'non-exact.png',mimeType:'image/png',buffer:png(bad)})
   const r5=pending('pixel_refinement.grid_inspect');await second.getByRole('button',{name:await t('Inspect pixel grid'),exact:true}).click();const refused=await done(r5);assert.equal(refused.result.status,'abstain')
   await second.getByRole('status').waitFor()
   assert.ok(await second.getByRole('button',{name:await t('Create recovered editable copy'),exact:true}).isDisabled())
   await page.screenshot({path:join(out,'grid-abstain-'+width+'.png')})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',ambiguousExplicit:true,readOnlyPreview:true,exactNative:true,reviewInvalidated:true,oneUndo:true,abstain:true,noOverflow:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS: desktop + AZ390 exact grid recovery browser workflow.')
}finally{await browser.close()}
