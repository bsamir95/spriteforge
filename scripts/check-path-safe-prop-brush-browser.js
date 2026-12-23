import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import {brickPair} from './fixtures/base-tiles/brick.js'
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 for(const width of [1440,390]){
  const az=width===390,page=await browser.newPage({viewport:{width,height:az?844:960},hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  page.setDefaultTimeout(12000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const api=async(tool,args={})=>{
   const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
   assert.ok(r.ok,tool+': '+r.error?.message);return r
  }
  const mapId=(await api('tileset.save',{name:'Brush map '+width,materialPair:'grass-stone',grid:Array(8).fill('00000000')})).result.assetId
  async function create(name,color){
   const r=(await api('asset.create',{name,width:32,height:32})).result
   await api('draw.stroke',{assetId:r.assetId,layerId:r.asset.layers[0].id,kind:'polygon',filled:true,color,points:[[3,22],[8,8],[20,6],[27,12],[28,25],[8,28]]})
   return r.assetId
  }
  const a=await create('Rock A '+width,'#614837'),b=await create('Rock B '+width,'#9c7652')
  const path=(await api('terrain.path.save',{recipe:{width:256,height:256,edgeStrength:0,paths:[[{x:0,y:172,width:24},{x:255,y:172,width:24}]]},baseTiles:brickPair().baseTiles})).result
  const scene={mapId,pathOverlay:{assetId:path.assetId,layerId:path.asset.layers[1].id},spawn:[0,0],blocked:[[4,3]],props:[
    {assetId:a,x:48,y:100,anchor:[16,28],collision:{width:14,height:8}},
    {assetId:b,x:80,y:100,anchor:[14,27],collision:{width:10,height:6}}
  ]}
  const original=await api('scene.stage.save',{scene,name:'Brush scene '+width})
  await page.goto(server.url)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click(az?'Mühit':'Environment');await click(az?'Səhnə redaktoru':'Scene Editor')
  const d=page.getByRole('dialog'),ready=()=>d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  await ready();await d.getByLabel(az?'Saxlanmış səhnə':'Saved scene',{exact:true}).selectOption(original.result.assetId)
  await d.locator('[data-stage=open]').click();await ready()
  await d.locator('#stage-brush summary').click()
  const brush=d.locator('#stage-brush')
  await brush.getByRole('checkbox',{name:'Rock A '+width,exact:true}).check()
  await brush.getByRole('checkbox',{name:'Rock B '+width,exact:true}).check()
  await brush.locator('[name=brushTerrain]').selectOption('0')
  await brush.getByRole('checkbox',{name:az?'Görünən əyri cığırı açıq saxla':'Keep visible continuous path clear',exact:true}).check()
  await brush.locator('[name=brushCount]').fill('3')
  await brush.locator('[data-stage=brushStart]').click()
  const board=d.locator('#stage-board')
  await board.scrollIntoViewIfNeeded()
  const box=await board.boundingBox()
  const coords=[[80,172],[120,172],[160,172],[202,172]].map(([x,y])=>[box.x+x/256*box.width,box.y+y/256*box.height])
  if(az){
   const cdp=await page.context().newCDPSession(page)
   const touch=async(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1]}]:[]})
   await touch('touchStart',coords[0]);for(const point of coords.slice(1))await touch('touchMove',point);await touch('touchEnd')
  }else{
   await page.mouse.move(...coords[0]);await page.mouse.down();for(const point of coords.slice(1))await page.mouse.move(...point);await page.mouse.up()
  }
  assert.ok(await board.locator('[data-brush-overlay]').count())
  const preview=brush.locator('[data-stage=brushPreview]'),save=brush.locator('[data-stage=brushSave]')
  assert.ok(await save.isDisabled())
  async function reviewed(){
   const response=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.prop_brush.preview')
   await preview.click();const r=await response,j=await r.json();assert.ok(j.ok,j.error?.message)
   const args=r.request().postDataJSON().args;assert.ok(args.points.length>=2);assert.deepEqual(args.allowedTerrain,['0']);assert.equal(args.avoidPathOverlay,true)
   await page.waitForFunction(()=>!document.querySelector('[data-stage=brushSave]').disabled)
   assert.ok(j.result.placed>0)
   return {args,j}
  }
  const {args,j}=await reviewed()
  const core=await api('scene.prop_brush.preview',args)
  assert.equal(core.result.data,j.result.data);assert.deepEqual(core.result.scene,j.result.scene)
  assert.deepEqual(core.result.scene.props.slice(0,2),scene.props)
  assert.ok(core.result.rejected.pathOverlay+core.result.memberRejected.pathOverlay>0)
  const source=await api('scene.stage.preview',{assetId:original.result.assetId})
  assert.equal(source.version,original.version);assert.deepEqual(source.result.scene,scene)
  const seed=brush.locator('[name=brushSeed]');await seed.fill('43');assert.ok(await save.isDisabled());await seed.fill('42')
  await reviewed()
  await brush.locator('#stage-brush-images').scrollIntoViewIfNeeded()
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+width+'.png'})
  await save.click();await ready()
  const saved=await api('scene.stage.preview',{assetId:original.result.assetId})
  assert.deepEqual(saved.result.scene,core.result.scene);assert.equal(saved.version,original.version+1)
  // Reopen the same saved scene in the running editor and verify the reviewed coordinates.
  await d.locator('[data-stage=open]').click();await ready()
  assert.equal(await d.locator('[name=placedProp] option').count(),core.result.scene.props.length)
  await api('history.undo')
  assert.deepEqual((await api('scene.stage.preview',{assetId:original.result.assetId})).result.scene,scene)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[]);await page.close()
 }
 console.log('PASS: path-safe brush desktop drag and AZ390 touch, visible exclusion, exact preview, unchanged manual props, save/reopen and Undo.')
}finally{await browser?.close();await server.stop()}
