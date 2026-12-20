import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const browser = await chromium.launch({
  channel: process.env.SPRITEFORGE_BROWSER || undefined,
  executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
})
async function check(run) {
  const server = await testServer(), context = await browser.newContext({ viewport: { width:390,height:844 } })
  try {
    const page = await context.newPage()
    const call = async (tool,args={}) => {
      const result = await (await page.request.post(server.url + '/api/call', { data:{tool,args} })).json()
      assert.ok(result.ok, result.error?.message)
      return result
    }
    const before = await call('workspace.inspect')
    const start = page.locator('#first-use').getByRole('button',{name:'Start here',exact:true})
    const dialog = page.getByRole('dialog')
    const button = name => dialog.getByRole('button',{name,exact:true})
    await page.goto(server.url)
    await start.waitFor()
    assert.equal(await dialog.count(),0,'first-use notice must not auto-open a modal')
    await start.click()
    await dialog.getByRole('heading',{name:'Start here',exact:true}).waitFor()
    await run({page,server,call,before,dialog,button,start})
  } finally {
    await context.close()
    await server.stop()
  }
}
try {
  await check(async ({page,call,before,dialog,button,start}) => {
    await button('Keep exploring the sample').click()
    await dialog.waitFor({state:'hidden'})
    const after = await call('workspace.inspect')
    assert.equal(after.version,before.version)
    assert.deepEqual(after.result.assets.map(a=>a.id),before.result.assets.map(a=>a.id))
    await page.reload()
    await page.locator('#top [data-do=project]').getByText('Woodland Tales',{exact:true}).waitFor()
    assert.ok(await start.isHidden())
    await page.locator('#top').getByRole('button',{name:'Help',exact:true}).click()
    await button('Start here').click()
    await dialog.getByRole('heading',{name:'Start here',exact:true}).waitFor()
    await button('Close').click()
  })
  await check(async ({page,call,before,dialog,button,start}) => {
    await button('Start a blank project').click()
    await dialog.getByLabel('Project name').fill('Brand new canvas project')
    const create=page.waitForResponse(r=>r.request().postDataJSON()?.tool==='project.create')
    await button('Create').click()
    const result=(await (await create).json()).result
    await dialog.waitFor({state:'hidden'})
    assert.equal((await call('workspace.inspect',{projectId:result.id})).result.assets.length,0)
    assert.equal((await call('workspace.inspect')).version,before.version)
    await page.reload()
    await page.locator('#top [data-do=project]').getByText('Brand new canvas project',{exact:true}).waitFor()
    assert.ok(await start.isHidden())
  })
  await check(async ({page,call,before,dialog,button}) => {
    const {data}= (await call('project.export_file')).result
    await button('Open editable project').click()
    await dialog.getByRole('heading',{name:'Open editable project',exact:true}).waitFor()
    await dialog.getByLabel('Spriteforge project file').setInputFiles({name:'sample-copy.spriteforge',
      mimeType:'application/json',buffer:Buffer.from(data,'base64')})
    const imported=page.waitForResponse(r=>r.request().postDataJSON()?.tool==='project.import_file')
    await button('Open project').click()
    const {result} = await (await imported).json()
    await dialog.waitFor({state:'hidden'})
    assert.notEqual(result.id,'woodland')
    assert.equal((await call('workspace.inspect',{projectId:result.id})).result.assets.length,before.result.assets.length)
    assert.equal((await call('workspace.inspect')).version,before.version)
  })
  console.log('First-use Chromium 390px: optional prompt; sample preserved, blank & editable-open each reach correct form in 2 clicks; returning prompt hidden.')
} finally { await browser.close() }
