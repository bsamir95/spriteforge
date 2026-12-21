import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { bitmap, blit, decode, get, hex, png, region, resize } from '../core/raster.js'

const input=process.argv[2]
assert.ok(input,'Supply the approved potion-shelf .spriteforge project')
const out=resolve(process.argv[3]||'output/material-finish')
mkdirSync(out,{recursive:true})
const temp=mkdtempSync(join(out,'runtime-')), database=join(temp,'browser.sqlite')
const server=await testServer(database)
const client=new Client({name:'material-finish-proof',version:'1'})
let browser
const read=data=>decode(Buffer.from(data,'base64'))
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(20000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const apiPath=server.url+'/api/call'
  const response=tool=>page.waitForResponse(r=>r.url()===apiPath&&r.request().postDataJSON()?.tool===tool)
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
  const picker=page.getByRole('dialog')
  await button('Open editable project',picker).click()
  await picker.getByLabel('Spriteforge project file').setInputFiles(input)
  const importing=response('project.import_file')
  await button('Open project',picker).click()
  const opened=await (await importing).json()
  assert.ok(opened.ok,opened.error?.message)
  await picker.waitFor({state:'hidden'})
  const projectId=opened.result.id
  const api=async(tool,args={})=>{
    const r=await (await page.request.post(apiPath,{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const golden=(await api('workspace.inspect')).result.assets.find(a=>a.name.startsWith('03 SpriteForge redraw'))
  assert.ok(golden)
  const original=(await api('render.preview',{assetId:golden.id})).result.data
  const working=(await api('asset.duplicate',{assetId:golden.id,name:'Material proof | approved shelf working copy'})).result.asset
  await page.reload()
  await page.locator('#assets').getByText(working.name,{exact:true}).click()
  const layer=working.layers.find(l=>l.name.startsWith('Glass |'))
  await page.locator('[data-layer="'+layer.id+'"]').click()
  await page.locator('[data-do="tool:select"]').click()
  const canvas=page.locator('#canvas')
  await page.waitForFunction(()=>Boolean(document.querySelector('#canvas').dataset.ready))
  const box=await canvas.boundingBox()
  const pt=(x,y)=>[box.x+(x+.5)*box.width/working.width,box.y+(y+.5)*box.height/working.height]
  const selection=response('selection.create_mask')
  await page.mouse.move(...pt(11,4))
  await page.mouse.down()
  await page.mouse.move(...pt(13,11),{steps:5})
  await page.mouse.up()
  const selected=await (await selection).json()
  assert.ok(selected.ok,selected.error?.message)
  await button('Layer actions').click()
  await button('Material finish').click()
  const modal=page.getByRole('dialog',{name:'Material finish'})
  const saveCopy=button('Save as editable copy',modal)
  assert.equal(await saveCopy.isEnabled(),false)
  await modal.getByLabel('Material',{exact:true}).selectOption('glass')
  await modal.getByLabel('Strength (%)').fill('100')
  const runPreview=async()=>{
    const request=response('material_finish.preview')
    await button('Preview finish',modal).click()
    const r=await (await request).json()
    assert.ok(r.ok,r.error?.message)
    await modal.getByRole('img',{name:'After finish'}).waitFor()
    return r
  }
  await runPreview()
  assert.ok(await saveCopy.isEnabled())
  await modal.getByLabel('Light direction').selectOption('top-right')
  assert.equal(await saveCopy.isEnabled(),false)
  await modal.getByLabel('Light direction').selectOption('top-left')
  const reviewed=await runPreview()
  assert.equal(reviewed.version,selected.version)
  assert.equal(reviewed.result.before,original)
  assert.ok(reviewed.result.changedPixels>0)
  assert.equal((await api('workspace.inspect')).version,selected.version)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
    env:{...process.env,SPRITEFORGE_DB:database}}))
  const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_finish.preview',
    args:{assetId:working.id,layerId:layer.id,material:'glass',light:'top-left',strength:100}}})
  assert.equal(mcp.isError??false,false,JSON.stringify(mcp.structuredContent?.error))
  assert.deepEqual(mcp.content.filter(x=>x.type==='image').map(x=>x.data),[reviewed.result.before,reviewed.result.after])
  await modal.screenshot({path:join(out,'SpriteForge-Material-Preview.png')})
  const saving=response('material_finish.apply')
  await saveCopy.click()
  const committed=await (await saving).json()
  assert.ok(committed.ok,committed.error?.message)
  assert.equal(committed.version,reviewed.version+1)
  await modal.waitFor({state:'hidden'})
  const saved=committed.result.assetId
  const exported=(await api('export.asset',{assetId:saved,format:'png'})).result.data
  assert.equal(exported,reviewed.result.after)
  assert.equal((await api('render.preview',{assetId:golden.id})).result.data,original)
  assert.equal((await api('render.preview',{assetId:working.id})).result.data,original)
  const b=read(original), a=read(exported)
  let pixels=0
  for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++){
    const before=get(b,x,y), after=get(a,x,y)
    assert.equal(after[3],before[3])
    if(x<11||x>13||y<4||y>11) assert.deepEqual(after,before)
    else if(hex(after)!==hex(before)) pixels++
  }
  assert.equal(pixels,reviewed.result.changedPixels)
  const sheet=bitmap(396,252)
  blit(sheet,resize(b,144,162),17,0)
  blit(sheet,resize(a,144,162),235,0)
  blit(sheet,resize(region(b,8,2,11,13),66,78),56,174)
  blit(sheet,resize(region(a,8,2,11,13),66,78),274,174)
  save('SpriteForge-Material-Evvel-Sonra.png',png(sheet))
  save('before.png',original); save('after.png',exported)
  save('Iksir-Refi-Material.spriteforge',(await api('project.export_file')).result.data)
  const undo=response('history.undo')
  await button('Undo (Ctrl+Z)').click()
  assert.ok((await (await undo).json()).ok)
  assert.ok(!(await api('workspace.inspect')).result.assets.some(x=>x.id===saved))
  assert.deepEqual(errors,[])
  console.log('Material finish: real selection drag, before/after read-only, controls invalidate prior preview, two byte-identical MCP PNGs, '+pixels+' in-scope visual pixel changes, exact PNG, one Undo.')
} finally {
  await client.close()
  await browser?.close()
  await server.stop()
  rmSync(temp,{recursive:true,force:true})
}
