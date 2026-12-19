import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server=await testServer()
let browser
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:960}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const fixture=JSON.parse(await readFile(new URL('../tests/fixtures/style-family-shapes.json',import.meta.url)))
  const api=async(tool,args={})=>{
    const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(r.ok,tool+': '+r.error?.message);return r.result
  }
  const {assetId:mapId}=await api('tileset.save',{system:'blob47',grid:Array(7).fill('111111111')})
  const ids=await Promise.all([0,2,5].map(i=>api('style_family.create',fixture[i]).then(r=>r.assetId)))
  const scene={mapId,spawn:[0,0],blocked:[],props:ids.map((assetId,i)=>({assetId,x:64+i*70,y:128}))}
  await api('scene.stage.save',{scene,name:'Workflow proof'})
  const d=page.getByRole('dialog')
  const b=name=>page.getByRole('button',{name,exact:true})
  const expected=assetId=>Promise.all(['flat','cartoon','wash','ink','neon'].map(style=>api('style_family.preview',{assetId,style}).then(x=>x.data)))
  const first=await expected(ids[0])
  await page.goto(server.url+'/?asset='+ids[0])
  await page.locator('#project').click()
  await b('Project style recipes').click()
  await d.getByLabel('Linked style',{exact:true}).selectOption('wash')
  await d.getByRole('textbox',{name:'Recipe name'}).fill('Matte Wash')
  await d.getByRole('spinbutton',{name:'Outline at 64 px'}).fill('.85')
  await d.getByRole('spinbutton',{name:'Shadow strength'}).fill('.18')
  await d.getByRole('spinbutton',{name:'Texture strength'}).fill('.25')
  await d.locator('[data-color-role=ink]').fill('#443246')
  await b('Apply project recipe').click()
  await d.getByText('Style settings saved.',{exact:true}).waitFor()
  const after=await expected(ids[0])
  assert.deepEqual(after.map((v,i)=>v!==first[i]),[false,false,true,false,false])
  const [download]=await Promise.all([page.waitForEvent('download'),b('Download style recipe').click()])
  const recipe=JSON.parse(await readFile(await download.path(),'utf8'))
  assert.equal(recipe.name,'Matte Wash')
  assert.deepEqual(recipe.finish,{outline:.85,shadow:.18,texture:.25})
  assert.deepEqual(recipe.colors,{ink:'#443246'})
  await d.locator('#style-look-import').setInputFiles(await download.path())
  await d.getByText('Recipe loaded. Apply to save it to this project.',{exact:true}).waitFor()
  await b('Close').click()
  await b('Properties').click()
  await b('Style Family').click()
  await b('Ink').click()
  await b('Edit this asset’s style finish').click()
  await d.getByRole('spinbutton',{name:'Outline at 64 px'}).fill('.3')
  const other=await expected(ids[1])
  await b('Save this asset’s finish').click()
  await d.getByText('Style settings saved.',{exact:true}).waitFor()
  const local=await expected(ids[0])
  assert.deepEqual(local.map((v,i)=>v!==after[i]),[false,false,false,true,false])
  assert.deepEqual(await expected(ids[1]),other)
  await b('Back to linked styles').click()
  assert.equal(await b('Ink').getAttribute('aria-pressed'),'true')
  await b('Close').click()
  await b('Environment').click()
  await b('Scene Editor').click()
  await d.getByText('Scene preview ready.',{exact:true}).waitFor()
  await d.getByLabel('Saved scene').selectOption({label:'Workflow proof'})
  const opened=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.stage.preview'&&r.request().postDataJSON()?.args?.assetId)
  await b('Open saved scene').click()
  assert.ok((await (await opened).json()).ok)
  await b('Compare linked styles on map').click()
  await d.getByRole('heading',{name:'Same map at 1×'}).waitFor()
  const images=await d.locator('#stage-style-views img').evaluateAll(list=>Promise.all(list.map(async img=>{
    await img.decode();return {natural:img.naturalWidth,width:img.getBoundingClientRect().width,height:img.getBoundingClientRect().height,name:img.alt}
  })))
  assert.deepEqual(images.map(i=>i.name),['Flat','Cartoon','Color Wash','Ink','Neon'])
  assert.ok(images.every(i=>i.width===288&&i.width===i.natural&&i.height===224))
  if(process.argv[2])await page.screenshot({path:resolve(process.argv[2])})
  assert.deepEqual(errors,[])
  console.log('Chromium: project recipe saved, downloaded and staged again; Ink override isolated; five scene renders display at 1×.')
}finally{await browser?.close();await server.stop()}
