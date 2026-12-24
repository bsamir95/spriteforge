import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

if(!process.env.SPRITEFORGE_TEST_PYTHON)throw Error('Set SPRITEFORGE_TEST_PYTHON to the optional dependency interpreter')
await mkdir('output/playwright/python-analysis',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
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
        await dialog.screenshot({path:'output/playwright/python-analysis/desktop.png'})
        assert.equal(response.result.analysis.frames.length,1)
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
        const box=await dialog.boundingBox();assert.ok(box.width<=390 && box.x>=0)
        await dialog.screenshot({path:'output/playwright/python-analysis/az390.png'})
      }
      assert.deepEqual(errors,[])
      console.log('Optional Python browser:',mode==='1'?'enabled: actual OpenCV report':'disabled: no extra UI', 'PASS')
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
