import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'

const out=process.argv[2]
const inputProfile=process.argv[3]?JSON.parse(await readFile(process.argv[3],'utf8')):null
if(out)await mkdir(out,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'spriteforge-portable-style-'))
const database=join(dir,'proof.sqlite')
const s=await testServer(database)
const sdk=studio({database})
const client=new Client({name:'portable-style-acceptance',version:'1'})
const env={...process.env,SPRITEFORGE_DB:database}
let browser, page
try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  page=await browser.newPage({viewport:{width:1440,height:960}})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
  let projectId
  const api=async(tool,args={})=>{
    const r=await(await page.request.post(s.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const byName=tool=>r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool
  const read=async response=>{
    const r=await (await response).json()
    assert.ok(r.ok,r.error?.message);return r
  }
  async function newBlank(name){
    await page.locator('[data-do=project]').first().click()
    await b(page,'New project').click()
    const panel=page.getByRole('dialog',{name:'New project'})
    await panel.getByLabel('Project name').fill(name)
    const pending=page.waitForResponse(byName('project.create'))
    await b(panel,'Create').click()
    projectId=(await read(pending)).result.id
    await panel.waitFor({state:'hidden'})
    assert.equal((await api('workspace.inspect')).result.assets.length,0)
    return projectId
  }
  async function portable(){
    await b(page,'Palette options').click()
    await b(page,'Portable style profile').click()
    return page.getByRole('dialog',{name:'Portable style profile'})
  }
  async function download(panel,button){
    const arriving=page.waitForEvent('download')
    await b(panel,button).click()
    return readFile(await (await arriving).path())
  }
  async function generate(){
    await b(page,'Create').click()
    const panel=page.getByRole('dialog',{name:'Generator Lab'})
    await panel.locator('[data-kind=lantern]').click()
    await panel.locator('.styleCards [data-style=pixel]').click()
    await panel.locator('[name=seed]').fill('193')
    await panel.getByRole('checkbox',{name:'Item Kit',exact:true}).check()
    const pending=page.waitForResponse(r=>byName('generator.preview')(r)&&r.request().postDataJSON().args.geometrySource==='project')
    await panel.getByRole('checkbox',{name:'Camera and pixel scale from project profile',exact:true}).check()
    const event=await pending,args=event.request().postDataJSON().args
    // The project ID is a transport parameter, not part of the portable request.
    delete args.projectId
    const preview=await read(event)
    await panel.locator('#createArt:enabled').waitFor()
    const saved=page.waitForResponse(byName('generator.create'))
    await b(panel,'Generate').click()
    const {assetId}= (await read(saved)).result
    await panel.waitFor({state:'hidden'})
    await b(page,'Export asset').click()
    const exporter=page.getByRole('dialog',{name:'Export Center'})
    await exporter.getByLabel('Format').selectOption('reusable')
    const pack=await download(exporter,'Download')
    const parts=unzipSync(pack), bytes=Buffer.from(parts['asset.png'])
    const metadata=JSON.parse(Buffer.from(parts['asset.json']))
    assert.deepEqual(bytes,Buffer.from(preview.result.data,'base64'))
    assert.equal(metadata.sha256.rgba,preview.result.validation.sha256)
    await exporter.waitFor({state:'hidden'})
    return {args,preview,assetId,bytes,metadata,pack}
  }
  await page.goto(s.url+'?kind=lantern')
  const src=await newBlank('Style acceptance source')
  const base=(await api('style.get')).result.style
  const metals=['#392936','#765240','#bc8857','#f5d59d']
  const woods=['#362a29','#704d36','#a6764a','#d6a870']
  const lockedPalette=[...new Set([...base.palette,...metals,...woods])]
  const sourcePatch=inputProfile?{...inputProfile.style,notes:'Private fixture note; never copied.'}:{name:'Warm Workshop',pixelScale:2,lighting:'Upper right',
    perspective:'Three-quarter',palette:lockedPalette,locked:true,outline:1,outlineColor:base.palette[0],
    materials:{metal:metals,wood:woods},notes:'Private fixture note; never copied.'}
  await api('style.update',{patch:sourcePatch})
  await page.reload()
  const master=await generate()
  let panel=await portable()
  const downloaded=await download(panel,'Export style profile')
  const profile=JSON.parse(downloaded)
  assert.equal(profile.style.notes,undefined)
  if(inputProfile)assert.deepEqual(profile,inputProfile)
  else {
    assert.deepEqual(profile.style.materials,{metal:metals,wood:woods})
    assert.equal(profile.style.pixelScale,2)
    assert.equal(profile.style.lighting,'Upper right')
  }
  await b(panel,'Close').click()

  const dest=await newBlank('Unrelated blank project')
  assert.notEqual(src,dest)
  const virgin=(await api('workspace.inspect')).version
  const before=(await api('style_profile.export')).result.profile
  assert.notDeepEqual(before,profile)
  panel=await portable()
  await panel.getByLabel('Choose style profile JSON').setInputFiles({name:inputProfile?'Misli-Mese.style.json':'Warm-Workshop.style.json',mimeType:'application/json',buffer:downloaded})
  await panel.getByRole('table').waitFor()
  assert.equal((await api('workspace.inspect')).version,virgin,'Review cannot write')
  assert.equal((await api('workspace.inspect')).result.assets.length,0)
  if(out)await panel.screenshot({path:join(out,'profile-import-review.png')})
  const pending=page.waitForResponse(byName('style_profile.apply'))
  await b(panel,'Apply reviewed profile').click()
  const applied=await read(pending)
  assert.equal(applied.version,virgin+1)
  await panel.waitFor({state:'hidden'})
  const copied=(await api('style_profile.export')).result.profile
  assert.deepEqual(copied,profile)
  assert.equal((await api('workspace.inspect')).result.assets.length,0,'Import cannot create assets')
  assert.notEqual((await api('style.get')).result.style.notes,'Private fixture note; never copied.')
  const regenerated=await generate()
  assert.deepEqual(regenerated.args,master.args)
  assert.deepEqual(regenerated.preview.result.recipe,master.preview.result.recipe)
  assert.deepEqual(regenerated.bytes,master.bytes)
  assert.deepEqual(regenerated.metadata,master.metadata)
  assert.equal(regenerated.metadata.palette.outsidePalettePixels,0)
  assert.deepEqual(regenerated.metadata.camera,{yaw:26,pitch:32,projection:'orthographic'})
  assert.deepEqual(regenerated.metadata.pivot,[16*profile.style.pixelScale,25*profile.style.pixelScale])
  assert.equal(regenerated.metadata.pixelGrid.step,profile.style.pixelScale)

  const request=regenerated.args, tool='generator.preview'
  const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...request})],{env,encoding:'utf8'}))
  assert.deepEqual(cli.result,regenerated.preview.result)
  assert.deepEqual((await sdk.call(tool,{projectId,...request})).result,cli.result)
  assert.deepEqual((await api(tool,request)).result,cli.result)
  const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:request}})
  assert.equal(mcp.isError??false,false,JSON.stringify(mcp.structuredContent?.error))
  assert.deepEqual(mcp.content.filter(x=>x.type==='image').map(x=>x.data),[cli.result.data])
  assert.deepEqual(mcp.structuredContent.result.recipe,cli.result.recipe)
  assert.deepEqual(mcp.structuredContent.result.geometry,cli.result.geometry)
  assert.deepEqual(errors,[])
  if(out){
    await writeFile(join(out,inputProfile?'Misli-Mese.style.json':'Warm-Workshop.style.json'),downloaded)
    await writeFile(join(out,'Portable-Lantern.zip'),regenerated.pack)
    await writeFile(join(out,'browser-acceptance.json'),JSON.stringify({
      equivalence:['browser','CLI','SDK','REST','compact MCP'],
      request,sha256:regenerated.metadata.sha256,
      camera:regenerated.metadata.camera,pivot:regenerated.metadata.pivot,
      pixelGrid:regenerated.metadata.pixelGrid,importRevisions:1,assetCountAfterImport:0,
    },null,2)+'\n')
  }
  console.log('Two browser-created blank projects. Preview made no writes; importing added one revision and no assets. Same profile + recipe produced exact PNG and full asset metadata after re-creation. Browser, CLI, SDK, REST and lean MCP agree.')
}catch(error){
  if(page)console.error('Open dialogs:',await page.locator('dialog[open]').allTextContents())
  throw error
}finally{
  await browser?.close()
  await client.close();sdk.close();await s.stop();await rm(dir,{recursive:true,force:true})
}
