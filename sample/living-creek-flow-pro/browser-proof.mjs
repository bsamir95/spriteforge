import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {testServer} from '../../scripts/test-server.js'
const root=resolve(process.argv[2]??'output/living-creek-proof'),dir=join(root,'phaser')
const server=createServer((req,res)=>{
 const file=req.url==='/'?'index.html':req.url?.slice(1)
 if(!/^[a-zA-Z0-9_.-]+$/.test(file)||!existsSync(join(dir,file))){res.writeHead(404).end();return}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'text/html')
 res.end(readFileSync(join(dir,file)))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const api=await testServer(),browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
const report={};const errors=[]
try{
 let page=await browser.newPage({viewport:{width:800,height:650}});page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.worldReady===true)
 const fs=JSON.parse(readFileSync(join(dir,'runtime.json')))
 assert.ok(fs.crossings.some(c=>c.connection))
 report.phaser=await page.evaluate(()=>window.verifyWorld())
 assert.ok(report.phaser.connectedBridges>0&&report.phaser.blockedPixels>0)
 await page.screenshot({path:join(root,'phaser-native.png')})
 await page.close()
 page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>errors.push(e.message))
 await page.goto(api.url)
 await page.getByRole('button',{name:'Environment',exact:true}).click()
 await page.getByRole('dialog').getByRole('button',{name:'Terrain World',exact:true}).click()
 const d=page.getByRole('dialog'),recipe=d.locator('[name=worldRecipe]')
 await page.waitForFunction(()=>document.querySelector('#world-status')?.textContent==='Validated preview.')
 const fixture=readFileSync('tests/fixtures/living-creek-flow-recipe.json','utf8')
 await d.getByText('Recipe controls (JSON)',{exact:true}).click()
 await recipe.fill(fixture)
 await d.locator('[data-world=recipe]').click()
 await page.waitForFunction(()=>JSON.parse(document.querySelector('[name=worldRecipe]').value).elevation.heights.length===10)
 await d.getByRole('button',{name:'Save world copy',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('#world-status')?.textContent==='World copy saved.')
 assert.ok(await d.locator('[data-world=scene]').isEnabled())
 await d.locator('[name=worldMotionProfile]').selectOption('mixed-flow-v1')
 await page.waitForFunction(()=>JSON.parse(document.querySelector('[name=worldRecipe]').value).water.motionProfile==='mixed-flow-v1')
 assert.ok(await d.locator('[data-world=scene]').isDisabled(),'same static fingerprint no longer bypasses saved motion recipe')
 await d.getByRole('button',{name:'Undo draft',exact:true}).click()
 await page.waitForFunction(()=>JSON.parse(document.querySelector('[name=worldRecipe]').value).water.motionProfile===undefined)
 assert.ok(await d.locator('[data-world=scene]').isEnabled())
 await d.getByRole('button',{name:'Redo draft',exact:true}).click()
 await page.waitForFunction(()=>JSON.parse(document.querySelector('[name=worldRecipe]').value).water.motionProfile==='mixed-flow-v1')
 await d.getByRole('button',{name:'Play water motion',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('#world-status')?.textContent==='Water motion preview playing.')
 assert.ok(await d.locator('#world-motion').isVisible())
 await page.screenshot({path:join(root,'world-ui-motion.png')})
 await d.getByRole('button',{name:'Stop motion',exact:true}).click()
 await d.getByRole('button',{name:'Save world copy',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('#world-status')?.textContent==='World copy saved.')
 assert.ok(await d.locator('[data-world=scene]').isEnabled())
 report.ui={legacySave:true,mixedRequiresNewSave:true,undoRedo:true,motionPlaying:true,mixedSave:true}
 assert.deepEqual(errors,[])
 writeFileSync(join(root,'browser-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(report)
}finally{await browser.close();await api.stop();await new Promise(r=>server.close(r))}
