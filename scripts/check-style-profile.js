import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'

const temp=mkdtempSync(join(tmpdir(),'spriteforge-style-profile-'))
const db=join(temp,'proof.sqlite')
const server=await testServer(db)
const client=new Client({name:'style-profile-proof',version:'1'})
let browser
const out=process.argv[2]?resolve(process.argv[2]):null
if(out)mkdirSync(out,{recursive:true})
try {
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
    env:{...process.env,SPRITEFORGE_DB:db}}))
  async function mcp(tool,args={},extra={}){
    const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...extra}})
    assert.equal(r.isError??false,false,JSON.stringify(r.structuredContent?.error))
    return r.structuredContent
  }
  const before=await mcp('style.get')
  const seed=await mcp('style_profile.export')
  const profile=structuredClone(seed.result.profile)
  Object.assign(profile.style,{name:'Marsh evening',pixelScale:2,palette:['#102c38','#657463','#c09861'],
    lighting:'Upper right', locked:true,materials:{wood:['#3a2825','#66513c','#976d4b','#d0a461']}})
  const reviewed=await mcp('style_profile.preview',{profile})
  assert.equal(reviewed.version,before.version)
  assert.ok(reviewed.result.changes.some(x=>x.field==='materials'))
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
  const page=await browser.newPage({viewport:{width:1280,height:920}})
  await page.goto(server.url)
  const menu=async()=>{
    await page.getByRole('button',{name:'Palette options',exact:true}).click()
    await page.getByRole('button',{name:'Portable style profile',exact:true}).click()
    return page.getByRole('dialog',{name:'Portable style profile'})
  }
  let dialog=await menu()
  const file=dialog.getByLabel('Choose style profile JSON')
  const btn=dialog.getByRole('button',{name:'Apply reviewed profile',exact:true})
  assert.ok(await btn.isDisabled())
  await file.setInputFiles({name:'marsh.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(profile))})
  await dialog.getByRole('table').waitFor()
  assert.equal((await mcp('style.get')).version,before.version,'Browser preview is read-only')
  assert.ok(await btn.isEnabled())
  if(out) await dialog.screenshot({path:join(out,'SpriteForge-Uslub-Profili.png')})
  const applyResponse=page.waitForResponse(r=>r.request().postDataJSON()?.tool==='style_profile.apply')
  await btn.click()
  const applied=await (await applyResponse).json()
  assert.equal(applied.ok,true,JSON.stringify(applied.error))
  assert.deepEqual(applied.result.changes,reviewed.result.changes)
  assert.equal(applied.version,before.version+1)
  await dialog.waitFor({state:'hidden'})
  dialog=await menu()
  const getting=page.waitForEvent('download')
  await dialog.getByRole('button',{name:'Export style profile',exact:true}).click()
  const download=await getting
  const got=JSON.parse(readFileSync(await download.path(),'utf8'))
  const exported=(await mcp('style_profile.export')).result
  assert.deepEqual(got,reviewed.result.profile)
  assert.deepEqual(got,exported.profile)
  if(out)writeFileSync(join(out,'marsh-evening.style.json'),JSON.stringify(got,null,2)+'\n')
  await dialog.getByRole('button',{name:'Close',exact:true}).click()
  const undo=page.waitForResponse(r=>r.request().postDataJSON()?.tool==='history.undo')
  await page.locator('[data-do=undo]').click()
  assert.equal((await (await undo).json()).ok,true)
  assert.deepEqual((await mcp('style.get')).result.style,before.result.style)
  const mcpReview=await mcp('style_profile.preview',{profile})
  const mcpApply=await mcp('style_profile.apply',{profile,fingerprint:mcpReview.result.fingerprint},
    {expectedVersion:mcpReview.result.reviewedVersion})
  assert.deepEqual(mcpApply.result.changes,applied.result.changes)
  assert.deepEqual((await mcp('style_profile.export')).result.profile,got)
  console.log('Browser and compact MCP: exact same portable profile, reviewed browser/MCP apply, read-only preview, and one undo.')
}finally{
  await browser?.close()
  await client.close()
  await server.stop()
  rmSync(temp,{force:true,recursive:true})
}
