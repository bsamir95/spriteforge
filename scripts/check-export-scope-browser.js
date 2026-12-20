import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const server=await testServer()
let browser
try{
  browser=await chromium.launch({channel:process.env.SPRITEFORGE_BROWSER||undefined,
    executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:390,height:780}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(server.url)
  const dialog=page.getByRole('dialog')
  await page.getByRole('button',{name:'Export asset',exact:true}).click()
  const format=dialog.locator('[name=format]')
  await format.selectOption('sheet')
  assert.match(await dialog.locator('#export-format-scope').innerText(),/layers and rig are not included/)
  const download=page.waitForEvent('download')
  await dialog.getByRole('button',{name:'Save editable project',exact:true}).click()
  const file=await download
  assert.match(file.suggestedFilename(),/\.spriteforge$/)
  assert.ok(JSON.parse(await readFile(await file.path(),'utf8')).project.assets)
  assert.equal(await format.inputValue(),'sheet','editable save must not start a sheet export')
  await dialog.getByRole('button',{name:'Backup & recovery',exact:true}).click()
  await dialog.getByRole('button',{name:'Download workspace backup',exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Export scope in Chromium: sheet guidance, independent editable project file, and separate workspace backup.')
} finally {
  await browser?.close()
  await server.stop()
}
