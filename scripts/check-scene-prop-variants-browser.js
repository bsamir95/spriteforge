import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 for(const width of [1440,390]){
  const az=width===390,page=await browser.newPage({viewport:{width,height:az?844:960}})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  page.setDefaultTimeout(12000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const api=async(tool,args={})=>{
   const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
   assert.ok(r.ok,tool+': '+r.error?.message);return r
  }
  const mapId=(await api('tileset.save',{name:'Variety map '+width,materialPair:'grass-stone',grid:Array(8).fill('00000000')})).result.assetId
  const create=async(name,color)=>{
   const r=(await api('asset.create',{name,width:32,height:32})).result
   await api('draw.stroke',{assetId:r.assetId,layerId:r.asset.layers[0].id,kind:'polygon',filled:true,color,points:[[3,22],[8,8],[20,6],[27,12],[28,25],[8,28]]})
   return r.assetId
  }
  const a=await create('Rock A '+width,'#614837'),b=await create('Rock B '+width,'#9c7652')
  const scene={mapId,spawn:[0,0],blocked:[],props:[
    ...[48,80,112,144].map(x=>({assetId:a,x,y:100,anchor:[16,28],collision:{width:14,height:8}})),
    {assetId:b,x:176,y:100,anchor:[14,27],collision:{width:10,height:6}}
  ]}
  const original=await api('scene.stage.save',{scene,name:'Variety scene '+width})
  const args={scene,families:[{id:'selected-variants',members:[{assetId:a,anchor:[16,28],collision:{width:14,height:8}},{assetId:b,anchor:[14,27],collision:{width:10,height:6}}]}],seed:42,maxNeighborDistance:96}
  const expected=await api('scene.prop_variants.preview',args)
  assert.ok(expected.result.changes.length)
  assert.ok(expected.result.afterSameNeighborPairs<expected.result.beforeSameNeighborPairs)
  await page.goto(server.url)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click(az?'Mühit':'Environment');await click(az?'Səhnə redaktoru':'Scene Editor')
  const d=page.getByRole('dialog')
  await d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  await d.getByLabel(az?'Saxlanmış səhnə':'Saved scene',{exact:true}).selectOption(original.result.assetId)
  await d.locator('[data-stage=open]').click()
  await d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  await d.locator('#stage-variants summary').click()
  await d.getByRole('checkbox',{name:'Rock A '+width,exact:true}).check()
  await d.getByRole('checkbox',{name:'Rock B '+width,exact:true}).check()
  const preview=d.locator('[data-stage=variantPreview]'),save=d.locator('[data-stage=variantSave]')
  assert.ok(await save.isDisabled())
  await preview.click();await page.waitForFunction(()=>!document.querySelector('[data-stage=variantSave]').disabled)
  const afterPreview=await api('scene.stage.preview',{assetId:original.result.assetId})
  assert.equal(afterPreview.version,expected.version);assert.deepEqual(afterPreview.result.scene,scene)
  const seed=d.locator('[name=variantSeed]')
  await seed.fill('43');assert.ok(await save.isDisabled());await seed.fill('42')
  await preview.click();await page.waitForFunction(()=>!document.querySelector('[data-stage=variantSave]').disabled)
  assert.ok(await d.locator('#stage-variant-images img').count()===2)
  assert.ok(await d.locator('#stage-variant-images img').last().getAttribute('src')==='data:image/png;base64,'+expected.result.data)
  await d.locator('#stage-variant-images').scrollIntoViewIfNeeded()
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+width+'.png'})
  await save.click();await d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  const saved=await api('scene.stage.preview',{assetId:original.result.assetId})
  assert.deepEqual(saved.result.scene,expected.result.scene)
  assert.equal(saved.version,expected.version+1)
  await api('history.undo');assert.deepEqual((await api('scene.stage.preview',{assetId:original.result.assetId})).result.scene,scene)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[]);await page.close()
 }
 console.log('PASS: scene prop variety desktop + AZ390; explicit anchors/collision, preview parity/no write, parameter invalidation, one save and undo.')
}finally{await browser?.close();await server.stop()}
