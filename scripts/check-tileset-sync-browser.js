import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { makeTextures } from './fixtures/editable-terrain-scene/materials.js'

const output = process.argv[2]
if (output) await mkdir(output,{recursive:true})
const server = await testServer()
let browser
try {
  const api = async (tool,args={})=>{
    const r = await fetch(server.url+'/api/call',{ method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({tool,args}) }).then(r=>r.json())
    assert.ok(r.ok,tool+': '+r.error?.message)
    return r.result
  }
  const {foreground,background,prop} = makeTextures()
  const {assetId:mapId} = await api('tileset.save',{name:'Lantern Court',grid:[
    '000000000000','011111111100','011111111100','000011000000','000011000000','000000000000',
  ],baseTiles:{foregroundPng:foreground.toString('base64'),backgroundPng:background.toString('base64')}})
  const tree = (await api('image.import',{name:'Court tree',png:prop.toString('base64')})).assetId
  const draft = {mapId,spawn:[2,1],blocked:[[0,0]],props:[{assetId:tree,x:230,y:147,collision:{width:16,height:12}}]}
  const drafts = [draft,{...draft,spawn:[8,1],blocked:[[0,2]]}]
  const names = ['Lantern Court · East gate','Lantern Court · West gate']
  const ids = []
  for (const [i,scene] of drafts.entries()) ids.push((await api('scene.stage.save',{scene,name:names[i]})).assetId)
  browser = await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const pages = await Promise.all(Array.from({length:3},()=>browser.newPage({viewport:{width:1440,height:950}})))
  const errors = []
  for(const page of pages) page.on('pageerror',error=>errors.push(error.message))
  const button = (root,name)=>root.getByRole('button',{name,exact:true})
  const open = async (page,name)=> {
    await page.goto(server.url)
    await button(page,'Environment').click()
    await button(page,name).click()
    return page.getByRole('dialog',{name,exact:true})
  }
  const state = []
  for(const [i,id] of ids.entries()) {
    const dialog = await open(pages[i],'Scene Editor')
    await dialog.getByLabel('Saved scene',{exact:true}).selectOption(id)
    await button(dialog,'Open saved scene').click()
    await pages[i].waitForFunction(name=>document.querySelector('[name=stageName]')?.value===name,names[i])
    const image = dialog.getByRole('img',{name:'Scene preview',exact:true})
    const before = await image.getAttribute('src')
    await dialog.getByLabel('Scene name',{exact:true}).fill(names[i]+' draft')
    state.push({dialog,image,before})
  }
  const edit = await open(pages[2],'Tileset Creator')
  await edit.getByText('Recolor a linked atlas',{exact:true}).click()
  await edit.getByLabel('Original hex color').fill('#526269')
  await edit.getByLabel('Replacement hex color').fill('#886052')
  await button(edit,'Preview linked recolor').click()
  await edit.getByText(/pixels · 1 maps · 2 scenes/).waitFor()
  await edit.getByRole('img',{name:'Terrain before and after recolor'}).evaluate(img=>img.decode())
  for (const {image,before} of state) assert.equal(await image.getAttribute('src'),before)
  if(output) await edit.locator('#linked-recolor').screenshot({path:join(output,'spriteforge-linked-atlas.png'),animations:'disabled'})
  await button(edit,'Apply to linked scenes').click()
  await edit.getByText(/Linked recolor saved/).waitFor()
  for (const [i,{dialog,image,before}] of state.entries()) {
    await pages[i].bringToFront()
    await pages[i].waitForFunction(old => {
      const node=document.querySelector('#stage-board img')
      return node?.complete && Boolean(node.naturalWidth) && node.src!==old
    },before)
    assert.equal(await dialog.getByLabel('Scene name',{exact:true}).inputValue(),names[i]+' draft')
    assert.deepEqual((await api('scene.stage.preview',{assetId:ids[i]})).scene,drafts[i])
    assert.ok(await image.getAttribute('src'))
    if(output) await pages[i].screenshot({path:join(output,'spriteforge-live-scene-'+(i+1)+'.png')})
  }
  if (output) {
    const godot = await api('scene.stage.export',{assetId:ids[0]})
    await writeFile(join(output,'linked-atlas-godot.zip'),Buffer.from(godot.data,'base64'))
  }
  assert.deepEqual(errors,[])
  console.log('Chromium: one atlas recolor refreshed two open scenes without losing either draft.')
} finally {
  await browser?.close()
  await server.stop()
}
