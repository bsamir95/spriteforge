import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { studio } from '../sdk.js'
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 for(const width of [1440,390]){
  const az=width===390,page=await browser.newPage({viewport:{width,height:az?844:960}})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000)
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  const sdk=studio({database:':memory:'})
  const fixture=async(call,open=false)=>{
   const create=async(name,color,points,openCurrent)=>{
    const a=await call('asset.create',{name,width:64,height:64},openCurrent),r=a.result??a
    const args={assetId:r.assetId,layerId:r.asset.layers[0].id}
    await call('draw.stroke',{...args,kind:'polygon',filled:true,color,points})
    return args
   }
   const source=await create('Native source '+width,'#64834d',[[6,6],[26,6],[26,20],[6,20]],false)
   const target=await create('Native target '+width,'#614837',[[10,30],[36,30],[36,50],[10,50]],open)
   return {source,target}
  }
  try{
   const native=await fixture(sdk.call)
   const version=(await sdk.call('render.preview',{assetId:native.target.assetId})).version
   const args={assetId:native.target.assetId,sourceAssetId:native.source.assetId,layerIds:[native.source.layerId],dx:8,dy:4,insertIndex:1,expectedVersion:version}
   const expected=(await sdk.call('component_assembly.preview',args)).result
   const actual=await fixture(change,true)
   const before=await api('render.preview',{assetId:actual.target.assetId}),sourceBefore=await api('render.preview',{assetId:actual.source.assetId})
   const click=key=>page.locator('[data-do="'+key+'"]').click()
   if(az)await click('toggleright')
   await click('properties');await click('componentAssembly')
   const d=page.getByRole('dialog',{name:az?'Hissələrin birləşdirilməsi':'Component assembly',exact:true})
   await d.locator('select').selectOption(actual.source.assetId)
   await d.locator('fieldset input[type=checkbox]').first().check()
   const nums=d.locator('input[type=number]')
   await nums.nth(0).fill('8');await nums.nth(1).fill('4')
   const preview=d.getByRole('button',{name:az?'Birləşməyə bax':'Preview assembly',exact:true})
   const apply=d.getByRole('button',{name:az?'Birləşdirilmiş qaralama yarat':'Create assembled draft',exact:true})
   assert.ok(await apply.isDisabled());await preview.click()
   await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
   assert.equal(await d.locator('img').last().getAttribute('src'),'data:image/png;base64,'+expected.after)
   assert.equal((await api('render.preview',{assetId:actual.target.assetId})).version,before.version)
   await nums.nth(0).fill('9');assert.ok(await apply.isDisabled());await nums.nth(0).fill('8');await preview.click()
   await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
   assert.ok(await d.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+width+'.png'})
   const reply=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='component_assembly.apply')
   await apply.click();const r=await (await reply).json();assert.ok(r.ok,r.error?.message);await d.waitFor({state:'hidden'})
   const id=r.result.assetId;assert.notEqual(id,actual.target.assetId)
   const output=await api('render.preview',{assetId:id})
   assert.equal(output.version,before.version+1);assert.equal(output.result.data,expected.after)
   assert.equal((await api('render.preview',{assetId:actual.target.assetId})).result.data,before.result.data)
   assert.equal((await api('render.preview',{assetId:actual.source.assetId})).result.data,sourceBefore.result.data)
   await change('history.undo')
   await assert.rejects(api('render.preview',{assetId:id}))
   assert.equal((await api('render.preview',{assetId:actual.target.assetId})).result.data,before.result.data)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[])
  }finally{sdk.close();await page.close()}
 }
 console.log('PASS: component assembly desktop + AZ390; SDK pixels, unchanged originals, preview no write, stale parameter guard and single Undo.')
}finally{await browser?.close();await server.stop()}
