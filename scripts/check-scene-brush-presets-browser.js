import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 for(const width of [1440,390]){
  const az=width===390,page=await browser.newPage({viewport:{width,height:az?844:960},hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  page.setDefaultTimeout(15000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const api=async(tool,args={})=>{
   const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
   assert.ok(r.ok,tool+': '+r.error?.message);return r
  }
  const mapId=(await api('tileset.save',{name:'Preset map '+width,materialPair:'grass-stone',grid:Array(8).fill('00000000')})).result.assetId
  const scene={mapId,spawn:[0,0],blocked:[[4,3]],props:[]}
  const first=await api('scene.stage.save',{scene,name:'Empty scene A '+width})
  const second=await api('scene.stage.save',{scene,name:'Empty scene B '+width})
  const asset=async(name,color)=>{
   const r=(await api('asset.create',{name,width:32,height:32})).result
   await api('draw.stroke',{assetId:r.assetId,layerId:r.asset.layers[0].id,kind:'polygon',filled:true,color,points:[[3,22],[8,8],[20,6],[27,12],[28,25],[8,28]]})
   return {assetId:r.assetId,layerId:r.asset.layers[0].id}
  }
  const a=await asset('Library rock A '+width,'#614837'),b=await asset('Library rock B '+width,'#9c7652')
  await api('asset.update',{assetId:b.assetId,patch:{collision:{x:5,y:24,width:11,height:5}}})
  await page.goto(server.url)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click(az?'Mühit':'Environment');await click(az?'Səhnə redaktoru':'Scene Editor')
  const d=page.getByRole('dialog'),ready=()=>d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  const open=async id=>{await d.locator('[name=stageSaved]').selectOption(id);await d.locator('[data-stage=open]').click();await ready()}
  await ready();await open(first.result.assetId)
  await d.locator('#stage-brush summary').click()
  const brush=d.locator('#stage-brush')
  await brush.locator('[name=brushSource]').selectOption('library')
  const library=brush.locator('#stage-brush-library')
  for(const id of [a.assetId,b.assetId]){
   await library.locator('[name=brushLibraryAsset]').selectOption(id)
   await library.locator('[data-stage=brushAddMember]').click()
  }
  const members=library.locator('#stage-brush-library-members fieldset')
  assert.equal(await members.count(),2)
  // Native authored anchors are explicitly reviewed and changed; collision chosen deliberately.
  await members.first().getByLabel(az?'Daxili dayaq Y (px)':'Native anchor Y (px)',{exact:true}).fill('28')
  await members.first().getByLabel(az?'Üzvün toqquşması':'Member collision',{exact:true}).selectOption('center')
  await members.first().getByLabel(az?'Toqquşma eni (px)':'Collision width (px)',{exact:true}).fill('14')
  await members.last().getByText(az?'Obyektin toqquşma mərkəzi kəsrlidir. Saxlamazdan əvvəl ən yaxın tam piksel sürüşmələrini yoxlayın.':'Asset collision center is fractional. Review the nearest integer offsets before saving.',{exact:true}).waitFor()
  await members.last().getByLabel(az?'Daxili dayaq X (px)':'Native anchor X (px)',{exact:true}).fill('14')
  await brush.locator('[name=brushCount]').fill('3')
  await brush.locator('[name=brushTerrain]').selectOption('0')
  await library.locator('[name=brushPresetName]').fill('Native rock family '+width)
  await brush.locator('[data-stage=brushStart]').click()
  await d.locator('[data-stage-cell="5,5"]').press('Enter')
  assert.ok(await d.locator('[data-brush-overlay]').count())
  await brush.locator('[data-stage=brushStop]').click()
  const version=(await api('scene.stage.preview',{assetId:first.result.assetId})).version
  const capture=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.prop_brush_preset.save')
  await library.locator('[data-stage=brushNewPreset]').click()
  const saved=(await (await capture).json());assert.ok(saved.ok,saved.error?.message)
  assert.equal(saved.version,version+1)
  const preset=saved.result.preset;assert.equal(preset.members.length,2);assert.deepEqual(preset.members[0].anchor,[16,28]);assert.equal(preset.members[0].collision.width,14);assert.deepEqual(preset.members[1].anchor,[14,32]);assert.ok(preset.members[1].collisionFootprints.every(p=>Number.isInteger(p.dx)&&Number.isInteger(p.dy)))
  await ready();assert.ok(await d.locator('[data-brush-overlay]').count());await open(second.result.assetId)
  await library.locator('[name=brushPreset]').selectOption(preset.id)
  await library.locator('[data-stage=brushLoadPreset]').click()
  await library.getByText(az?'Fırça ayarları hazırdır.':'Brush preset ready.',{exact:true}).waitFor()
  await brush.locator('[data-stage=brushStart]').click()
  const board=d.locator('#stage-board');await board.scrollIntoViewIfNeeded()
  const box=await board.boundingBox(),positions=[[80,172],[120,172],[160,172],[202,172]].map(([x,y])=>[box.x+x/256*box.width,box.y+y/256*box.height])
  if(az){const cdp=await page.context().newCDPSession(page),touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1]}]:[]});await touch('touchStart',positions[0]);for(const point of positions.slice(1))await touch('touchMove',point);await touch('touchEnd')}
  else{await page.mouse.move(...positions[0]);await page.mouse.down();for(const point of positions.slice(1))await page.mouse.move(...point);await page.mouse.up()}
  const request=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.prop_brush_preset.preview')
  await brush.locator('[data-stage=brushPreview]').click()
  const response=await request,j=await response.json();assert.ok(j.ok,j.error?.message);assert.ok(j.result.placed>0)
  await page.waitForFunction(()=>!document.querySelector('[data-stage=brushSave]').disabled)
  const core=await api('scene.prop_brush_preset.preview',response.request().postDataJSON().args)
  assert.equal(core.result.data,j.result.data);assert.deepEqual(core.result.scene,j.result.scene)
  assert.equal((await api('scene.stage.preview',{assetId:second.result.assetId})).version,saved.version)
  assert.deepEqual((await api('scene.stage.preview',{assetId:second.result.assetId})).result.scene,scene)
  if(process.argv[2]){await library.locator('#stage-brush-preset-status').scrollIntoViewIfNeeded();await page.screenshot({path:process.argv[2]+'-preset-'+width+'.png'});await brush.locator('#stage-brush-images').scrollIntoViewIfNeeded();await page.screenshot({path:process.argv[2]+'-preview-'+width+'.png'})}
  await brush.locator('[data-stage=brushSave]').click();await ready()
  const out=await api('scene.stage.preview',{assetId:second.result.assetId});assert.deepEqual(out.result.scene,core.result.scene);assert.equal(out.version,saved.version+1)
  assert.deepEqual((await api('scene.stage.preview',{assetId:first.result.assetId})).result.scene,scene)
  assert.equal((await api('scene.prop_brush_preset.get',{presetId:preset.id})).result.preset.status,'ready')
  await api('history.undo');assert.deepEqual((await api('scene.stage.preview',{assetId:second.result.assetId})).result.scene,scene)
  await api('draw.stroke',{...a,kind:'polygon',filled:true,color:'#395337',points:[[12,12],[16,12],[16,16],[12,16]]})
  await page.reload();await click(az?'Mühit':'Environment');await click(az?'Səhnə redaktoru':'Scene Editor');await ready();await open(second.result.assetId)
  await brush.locator('summary').click();await brush.locator('[name=brushSource]').selectOption('library')
  await library.locator('[name=brushPreset]').selectOption(preset.id)
  await library.locator('[data-stage=brushLoadPreset]').click()
  await library.locator('#stage-brush-preset-status').filter({hasText:az?'Ayarlar yoxlanmalıdır':'Preset needs review'}).waitFor()
  await brush.locator('[data-stage=brushStart]').click();await d.locator('[data-stage-cell="5,5"]').press('Enter')
  assert.ok(await brush.locator('[data-stage=brushPreview]').isDisabled())
  await brush.locator('[name=brushSeed]').fill('44')
  assert.ok(await brush.locator('[data-stage=brushPreview]').isDisabled())
  assert.ok(await brush.locator('[data-stage=brushSave]').isDisabled())
  const repinResponse=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.prop_brush_preset.save')
  await library.locator('[data-stage=brushUpdatePreset]').click()
  const repinned=await (await repinResponse).json();assert.ok(repinned.ok,repinned.error?.message);assert.equal(repinned.result.preset.id,preset.id);assert.equal(repinned.result.preset.status,'ready')
  await ready();assert.ok(await d.locator('[data-brush-overlay]').count())
  assert.deepEqual((await api('scene.stage.preview',{assetId:second.result.assetId})).result.scene,scene)
  // Deleting a selected preset is a separate project commit and does not edit scenes.
  const deletion=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.prop_brush_preset.delete')
  await library.locator('[data-stage=brushDeletePreset]').click();assert.ok((await (await deletion).json()).ok);await ready()
  assert.ok(!(await api('scene.prop_brush_preset.list')).result.presets.some(p=>p.id===preset.id))
  await api('history.undo');assert.ok((await api('scene.prop_brush_preset.list')).result.presets.some(p=>p.id===preset.id))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await page.close()
 }
 console.log('PASS: library brush family preset created without placing exemplars, reused in different scene; desktop/AZ390 native anchors, collision, pinned API parity, no preview writes, one scene Undo.')
}finally{await browser?.close();await server.stop()}
