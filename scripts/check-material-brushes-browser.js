import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { studio } from '../sdk.js'

const server=await testServer();let browser
const palette=['#21331f','#395337','#64834d','#91ab64','#c4d88b']
const foliage={tool:'draw.foliage_clusters',name:['Foliage clusters','Yarpaq topaları'],apply:['Apply foliage clusters','Yarpaq topalarını tətbiq et'],
  args:{shadow:palette[0],mid:palette[2],highlight:palette[4],size:11,density:65,seed:0,light:'upper-left'},seed:true}
const spec=[
  foliage,{...foliage,args:{...foliage.args,volume:70}},
  {tool:'draw.stone_facets',name:['Stone facets','Daş səthləri'],apply:['Apply stone facets','Daş səthlərini tətbiq et'],
    args:{ramp:[palette[0],palette[1],palette[3],palette[4]],scale:16,fractures:1,seed:0,light:'upper-left'},seed:true},
]
async function fixture(call,name,open=false){
  const a=await call('asset.create',{name,width:64,height:64},open),asset=a.result??a,args={assetId:asset.assetId,layerId:asset.asset.layers[0].id}
  await call('draw.stroke',{...args,kind:'polygon',filled:true,color:palette[2],points:[[7,26],[17,13],[37,8],[55,21],[56,47],[36,55],[12,49]]})
  await call('selection.create_mask',{assetId:args.assetId,mode:'rectangle',x:10,y:10,width:43,height:43})
  return args
}
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  for(const width of [1440,390]){
    const az=width===390,lang=Number(az),page=await browser.newPage({viewport:{width,height:az?844:960}})
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000)
    if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
    await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
    const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
    const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
    await change('style.update',{patch:{palette,locked:true}})
    const sdk=studio({database:':memory:'})
    try{
      await sdk.call('style.update',{patch:{palette,locked:true}})
      for(const brush of spec.filter(b=>!process.env.BRUSH||b.tool.endsWith(process.env.BRUSH))){
        const expected=await fixture(sdk.call,'SDK '+brush.name[0])
        await sdk.call(brush.tool,{...expected,baseColors:[palette[2]],...brush.args})
        const native=(await sdk.call('render.preview',{assetId:expected.assetId})).result.data
        const actual=await fixture(change,'Browser '+brush.name[0],true)
        const read=()=>api('render.preview',{assetId:actual.assetId})
        const before=await read()
        await page.waitForFunction(id=>document.querySelector('#canvas').dataset.ready?.includes(id),actual.assetId)
        const click=key=>page.locator('[data-do="'+key+'"]').click()
        if(az&&!(await page.locator('[data-do="properties"]').isVisible()))await click('toggleright')
        await click('properties');await click('pixelEffects')
        await page.getByRole('button',{name:brush.name[lang],exact:true}).click()
        const dialog=page.getByRole('dialog',{name:brush.name[lang],exact:true})
        await dialog.getByRole('checkbox',{name:palette[2],exact:true}).check()
        const apply=dialog.getByRole('button',{name:brush.apply[lang],exact:true})
        assert.ok(await apply.isDisabled())
        const preview=dialog.getByRole('button',{name:az?'Effektə bax':'Preview effect',exact:true})
        await preview.click()
        await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
        assert.equal((await read()).version,before.version)
        assert.equal((await read()).result.data,before.result.data)
        if(brush.tool==='draw.foliage_clusters'){
          const volume=dialog.getByLabel(az?'Həcmli işıq-kölgə (%)':'Volumetric light and shade (%)',{exact:true})
          assert.equal(await volume.inputValue(),'0')
          if(brush.args.volume){
            const images=dialog.locator('figure img')
            const initial=await images.last().getAttribute('src')
            await volume.fill(String(brush.args.volume));assert.ok(await apply.isDisabled())
            await preview.click();await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
            assert.notEqual(await images.last().getAttribute('src'),initial)
            assert.equal((await read()).version,before.version)
          }
        }
        const seed=dialog.locator('input[type=number]').last()
        // Fractures appears before seed, as do size and density.
        await seed.fill('1');assert.ok(await apply.isDisabled());await seed.fill('0')
        await preview.click();await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
        assert.equal(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true)
        if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+brush.tool.split('.')[1]+(brush.args.volume?'_volume'+brush.args.volume:'')+'-'+width+'.png'})
        await apply.click();await dialog.waitFor({state:'hidden'})
        const after=await read();assert.equal(after.version,before.version+1);assert.equal(after.result.data,native);assert.notEqual(after.result.data,before.result.data)
        await change('history.undo');assert.equal((await read()).result.data,before.result.data)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
    } finally { sdk.close() }
    assert.deepEqual(errors,[]);await page.close()
  }
  console.log('PASS: material brush desktop/AZ 390, exact native SDK parity, preview does not write, changed parameters invalidate approval, one Undo.')
} finally { await browser?.close();await server.stop() }
