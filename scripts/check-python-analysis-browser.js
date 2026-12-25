import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

if(!process.env.SPRITEFORGE_TEST_PYTHON)throw Error('Set SPRITEFORGE_TEST_PYTHON to the optional dependency interpreter')
const out=process.argv[2]??'output/playwright/python-analysis'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
try{
  for(const mode of ['0','1']){
    process.env.SPRITEFORGE_PYTHON_ANALYSIS=mode
    process.env.SPRITEFORGE_PYTHON_EXECUTABLE=process.env.SPRITEFORGE_TEST_PYTHON
    const server=await testServer();const page=await browser.newPage({viewport:{width:1440,height:900}})
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    try{
      await page.goto(server.url);await page.getByRole('button',{name:'Settings',exact:true}).waitFor()
      await page.keyboard.press('Control+k')
      const dialog=page.getByRole('dialog')
      await dialog.getByLabel('Search').fill('AI Control Center')
      await dialog.getByRole('button',{name:'AI Control Center',exact:true}).click()
      await dialog.getByRole('heading',{name:'AI Control Center'}).waitFor()
      const action=dialog.getByRole('button',{name:'Python analysis (optional)',exact:true})
      if(mode==='0')assert.equal(await action.count(),0)
      else{
        await action.click();await dialog.getByRole('heading',{name:'Python analysis (optional)'}).waitFor()
        const request=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.inspect')
        await dialog.getByRole('button',{name:'Analyze frames'}).click()
        const response=await (await request).json();assert.ok(response.ok);assert.equal(response.result.analysis.backend,'opencv')
        await dialog.getByText('Enclosed holes:',{exact:false}).waitFor()
        await dialog.getByText('Detailed measurements',{exact:true}).click()
        await dialog.screenshot({path:out+'/desktop.png'})
        assert.equal(response.result.analysis.frames.length,1)
        const scope=dialog.locator('[name=analysisLayer]')
        assert.ok(await scope.locator('option').count()>1)
        const layer=await scope.locator('option').nth(1).getAttribute('value')
        await scope.selectOption(layer)
        const isolatedPending=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.inspect')
        await dialog.getByRole('button',{name:'Analyze frames'}).click()
        const isolated=await (await isolatedPending).json()
        assert.ok(isolated.ok,isolated.error?.message);assert.equal(isolated.result.scope,'isolated-layer');assert.equal(isolated.result.layerId,layer)
        await dialog.locator('#python-analysis-result strong').filter({hasText:'Frame 1'}).waitFor()
        await dialog.screenshot({path:out+'/isolated-desktop.png'})
        await scope.selectOption('')
        async function review(mode, configure, label){
          await dialog.locator('[name=mode]').selectOption(mode)
          await configure?.()
          const pending=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.review')
          await dialog.getByRole('button',{name:'Analyze frames'}).click()
          const r=await (await pending).json();assert.ok(r.ok,r.error?.message);assert.equal(r.result.analysis.mode,mode)
          await dialog.locator('#python-analysis-result strong').filter({hasText:label}).waitFor();return r
        }
        await review('grid',null,'Grid compatibility:')
        await review('motion',null,'Review candidates:')
        await review('terrain',()=>dialog.locator('[name=tileSize]').fill('16'),'Grid edge candidates:')
        await dialog.screenshot({path:out+'/terrain-desktop.png'})
        // The existing authored campfire is a real animation, not a synthetic UI stub.
        await dialog.getByRole('button',{name:'Close',exact:true}).click()
        await page.locator('#assets [data-do="open:campfire"]').click()
        await page.locator('[data-do="center"]').first().click()
        await dialog.getByRole('button',{name:'Python analysis (optional)',exact:true}).click()
        await review('palette',async()=>{await dialog.locator('[name=count]').fill('3');await dialog.locator('[name=palette]').fill('#ffffff #000000')},'Out-of-palette pixels:')
        await dialog.screenshot({path:out+'/palette-desktop.png'})
        await dialog.getByRole('button',{name:'Close',exact:true}).click()
        await page.getByRole('button',{name:'Settings',exact:true}).click()
        await dialog.getByLabel('Interface language').selectOption('az')
        await dialog.getByRole('button',{name:'Save settings'}).click()
        await page.getByRole('button',{name:'Parametrlər',exact:true}).waitFor()
        await dialog.getByRole('button',{name:'Bağla',exact:true}).click()
        await page.waitForFunction(()=>!document.querySelector('dialog').open)
        await page.setViewportSize({width:390,height:844})
        await page.keyboard.press('Control+k')
        await dialog.locator('[name=query]').fill('AI idarəetmə mərkəzi')
        await dialog.getByRole('button',{name:'AI idarəetmə mərkəzi',exact:true}).click()
        await dialog.getByRole('button',{name:'Python analizi (istəyə bağlı)',exact:true}).click()
        await dialog.getByRole('heading',{name:'Python analizi (istəyə bağlı)'}).waitFor()
        await dialog.getByRole('button',{name:'Kadrları analiz et'}).click()
        await dialog.getByText('Qapalı boşluqlar:',{exact:false}).waitFor()
        const mobileScope=dialog.getByLabel('Analiz mənbəyi')
        const mobileLayer=await mobileScope.locator('option').nth(1).getAttribute('value')
        await mobileScope.selectOption(mobileLayer)
        const mobilePending=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.inspect')
        await dialog.getByRole('button',{name:'Kadrları analiz et'}).click()
        const mobileIsolated=await (await mobilePending).json()
        assert.ok(mobileIsolated.ok,mobileIsolated.error?.message);assert.equal(mobileIsolated.result.layerId,mobileLayer)
        await dialog.getByText('Qapalı boşluqlar:',{exact:false}).waitFor()
        await dialog.screenshot({path:out+'/isolated-az390.png'})
        await mobileScope.selectOption('')
        await dialog.locator('[name=mode]').selectOption('motion')
        await dialog.locator('[name=count]').fill('3')
        const req2=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.review')
        await dialog.getByRole('button',{name:'Kadrları analiz et'}).click()
        const rr=await (await req2).json();assert.ok(rr.ok,rr.error?.message)
        await dialog.getByText('Yoxlama namizədləri:',{exact:false}).waitFor()
        const box=await dialog.boundingBox();assert.ok(box.width<=390 && box.x>=0)
        await dialog.screenshot({path:out+'/az390.png'})
      }
      assert.deepEqual(errors,[])
      console.log('Optional Python browser:',mode==='1'?'enabled: actual OpenCV report':'disabled: no extra UI', 'PASS')
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
