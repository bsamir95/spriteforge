import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const s=await testServer()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:940}})
 const api=async(tool,args={})=>{
   const r=await(await page.request.post(s.url+'/api/call',{data:{tool,args}})).json()
   assert.ok(r.ok,JSON.stringify(r.error));return r.result
 }
 const draw=async(name)=>(await api('style_family.create',{name,layers:[{name:'Basin',paths:[{id:'body',d:'M13 14 H50 V48 H13 Z',role:'base'}]}]})).assetId
 const a=await draw('Basin one'),b=await draw('Basin two')
 const px=async(assetId,style='cartoon')=>(await api('style_family.preview',{assetId,style})).data
 const old=await px(a),oldFlat=await px(a,'flat')
 await page.goto(s.url)
 await page.locator('#project').click()
 await page.getByRole('button',{name:'Linked style palettes',exact:true}).click()
 const dialog=page.getByRole('dialog')
 const command=(name)=>dialog.getByRole('button',{name,exact:true})
 const paint=dialog.locator('[data-role=base]')
 await paint.fill('#224477')
 assert.ok(await command('Download palette recipe').isDisabled())
 assert.equal(await px(a),old)
 await command('Save project palettes').click()
 await dialog.getByText('Project palettes saved.',{exact:true}).waitFor()
 const newPaint=await px(a)
 assert.notEqual(newPaint,old)
 assert.equal(await px(b),newPaint)
 assert.equal(await px(a,'flat'),oldFlat)
 const [d]=await Promise.all([page.waitForEvent('download'),command('Download palette recipe').click()])
 const recipe=JSON.parse(await readFile(await d.path(),'utf8'))
 assert.deepEqual(recipe.palettes,{cartoon:{base:'#224477'}})
 await command('Reset this palette').click()
 await command('Save project palettes').click()
 await dialog.getByText('Project palettes saved.',{exact:true}).waitFor()
 assert.equal(await px(a),old)
 await dialog.locator('#family-palette-file').setInputFiles({
   name:'used.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(recipe))})
 await dialog.getByText('Palette recipe loaded. Save to apply it to this project.',{exact:true}).waitFor()
 await command('Save project palettes').click()
 await dialog.getByText('Project palettes saved.',{exact:true}).waitFor()
 assert.equal(await px(a),newPaint)
 await page.reload()
 assert.deepEqual((await api('style_family.palette_export')).recipe,recipe)
 console.log('Chromium: project palette updates two assets, preserves other styles, and exports/reimports the exact recipe.')
} finally {await browser?.close();await s.stop()}
