import assert from 'node:assert/strict'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const source=await readFile('sample/blank-asset-benchmark/environment/environment-motion.spriteforge')
const sources=Object.values(JSON.parse(source).project.assets)
const reed=sources.find(a=>a.name==='Wind bent river reed')
const butterfly=sources.find(a=>a.name==='Amber butterfly flutter')
assert.ok(reed&&butterfly)
const output=resolve(process.argv[2]??'output/scene-animated-decor-browser')
await mkdir(output,{recursive:true})
const server=await testServer(),report=[]
let browser
try {
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const [az,width] of [[false,1440],[true,390]]){
  const page=await browser.newPage({viewport:{width,height:950},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000)
  const pending=tool=>page.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const response=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
  const d=page.getByRole('dialog'),b=(en,a,root=d)=>root.getByRole('button',{name:az?a:en,exact:true})
  const capture=async(tool,fn)=>{const p=pending(tool);await fn();return (await response(p)).result}
  const ready=()=>d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  await page.goto(server.url)
  await page.locator('#project').click()
  // Native project picker is the same actual import route used in other UI probes.
  await b('Open editable project','Redaktə edilən layihəni aç',page).click()
  await d.locator('input[type=file]').setInputFiles({name:'Environment-motion.spriteforge',mimeType:'application/json',buffer:source})
  const imported=await capture('project.import_file',()=>b('Open project','Layihəni aç').click())
  const pid=imported.id
  await d.waitFor({state:'hidden'})
  await page.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,pid)
  const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId:pid,...args}}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const before=[]
  for(const a of [reed,butterfly])for(let frame=0;frame<a.frames.length;frame++)before.push((await api('render.preview',{assetId:a.id,frame})).result.data)
  const map=(await api('tileset.save',{name:'Decor test landscape',grid:Array(6).fill('0000000000')})).result
  const rock=(await api('asset.create',{name:'Static brush stone',width:8,height:8,category:'Props'})).result.assetId
  await api('draw.stroke',{assetId:rock,kind:'rectangle',filled:true,color:'#51505b',points:[[1,1],[6,6]]})
  const version=(await api('workspace.inspect')).version
  await page.reload();await page.waitForFunction(async v=>(await import('/app.js')).s.version===v,version)
  const open=async()=>{await b('Environment','Mühit',page).click();await b('Scene Editor','Səhnə redaktoru').click();await ready()}
  await open()
  const sel=n=>d.locator('[name='+n+']')
  assert.equal(await sel('stageMap').inputValue(),map.assetId)
  await sel('stageMode').selectOption('animate')
  assert.ok(await sel('stageAnimatedProp').isVisible())
  await sel('stageAnimatedProp').selectOption(reed.id)
  await sel('stageAnimatedClip').selectOption('wind')
  await sel('stageAnimatedPhase').fill('0')
  assert.ok(await sel('stageCollision').isDisabled())
  const put=async cell=>{const r=await capture('scene.stage.preview',()=>d.locator('[data-stage-cell="'+cell+'"]').click());await ready();return r}
  let preview=await put('2,2')
  assert.deepEqual(preview.scene.props[0].animation,{tag:'wind',phaseMs:0})
  assert.deepEqual(preview.scene.props[0].anchor,[16,29])
  await sel('stageAnimatedPhase').fill('270')
  preview=await put('4,2')
  assert.deepEqual(preview.scene.props[1].animation,{tag:'wind',phaseMs:270})
  const prior=preview.data
  await sel('stageSelectedAnimationPhase').fill('550')
  preview=await capture('scene.stage.preview',()=>b('Apply decor phase','Dekor fazasını tətbiq et').click());await ready()
  assert.equal(preview.scene.props[1].animation.phaseMs,550);assert.notEqual(preview.data,prior)
  assert.ok(!await d.locator('#stage-footprint').isVisible())
  assert.ok(await d.locator('[data-stage=brushStart]').isEnabled())
  assert.ok(await d.locator('[data-stage=variantPreview]').isDisabled())
  await sel('stageAnimatedProp').selectOption(butterfly.id)
  const flutterTag=butterfly.clips[0].tag
  await sel('stageAnimatedClip').selectOption(flutterTag)
  await sel('stageAnimatedPhase').fill('100')
  preview=await put('6,2')
  assert.deepEqual(preview.scene.props[2].anchor,[12,17])
  assert.deepEqual(preview.scene.props[2].animation,{tag:flutterTag,phaseMs:100})
  await sel('stageMode').selectOption('move')
  preview=await put('6,3')
  assert.deepEqual(preview.scene.props[2].animation,{tag:flutterTag,phaseMs:100})
  assert.equal(preview.scene.props[2].y,122)
  const finalScene=preview.scene
  await sel('stageName').fill('Animated decor review')
  const saved=await capture('scene.stage.save',()=>b('Save scene','Səhnəni saxla').click())
  assert.deepEqual(saved.scene,finalScene)
  await b('Close','Bağla').click();await open()
  await sel('stageSaved').selectOption(saved.assetId)
  const reopened=await capture('scene.stage.preview',()=>b('Open saved scene','Saxlanmış səhnəni aç').click());await ready()
  assert.deepEqual(reopened.scene,finalScene);assert.equal(reopened.data,preview.data)
  await sel('placedProp').selectOption('1');assert.equal(await sel('stageSelectedAnimationPhase').inputValue(),'550')
  await d.locator('#stage-brush summary').click()
  const brush=d.locator('#stage-brush')
  await brush.locator('[name=brushSource]').selectOption('library');await brush.locator('[name=brushLibraryAsset]').selectOption(rock);await brush.locator('[data-stage=brushAddMember]').click()
  await brush.locator('[name=brushTerrain]').selectOption('0')
  await brush.locator('[name=brushCount]').fill('2')
  await brush.locator('[data-stage=brushStart]').click()
  const board=d.locator('#stage-board')
  await board.scrollIntoViewIfNeeded()
  const rect=await board.boundingBox()
  const xy=[[80,160],[100,160],[140,160],[180,160]].map(([x,y])=>[rect.x+x/320*rect.width,rect.y+y/192*rect.height])
  if(az){
   const cdp=await page.context().newCDPSession(page)
   const touch=async(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1]}]:[]})
   await touch('touchStart',xy[0]);for(const p of xy.slice(1))await touch('touchMove',p);await touch('touchEnd')
  }else{
   await page.mouse.move(...xy[0]);await page.mouse.down();for(const p of xy.slice(1))await page.mouse.move(...p);await page.mouse.up()
  }
  const brushPreview=await capture('scene.prop_brush.preview',()=>brush.locator('[data-stage=brushPreview]').click())
  assert.equal(brushPreview.placed,2)
  assert.deepEqual(brushPreview.scene.props.slice(0,3),finalScene.props)
  assert.ok(brushPreview.scene.props.slice(3).every(p=>!p.animation&&p.assetId===rock))
  const original=(await api('scene.stage.preview',{assetId:saved.assetId})).result
  assert.deepEqual(original.scene,finalScene);assert.equal(original.data,reopened.data)
  await brush.locator('#stage-brush-images').scrollIntoViewIfNeeded()
  await d.screenshot({path:join(output,(az?'az390':'en1440')+'-brush-preview.png')})
  await brush.locator('[data-stage=brushSave]').click();await ready()
  const persisted=(await api('scene.stage.preview',{assetId:saved.assetId})).result
  assert.deepEqual(persisted.scene,brushPreview.scene);assert.equal(persisted.data,brushPreview.data)
  await api('history.undo')
  assert.deepEqual((await api('scene.stage.preview',{assetId:saved.assetId})).result.scene,finalScene)
  const after=[]
  for(const a of [reed,butterfly])for(let frame=0;frame<a.frames.length;frame++)after.push((await api('render.preview',{assetId:a.id,frame})).result.data)
  assert.deepEqual(after,before)
  const overflow=await d.evaluate(el=>el.scrollWidth>el.clientWidth+2)
  assert.equal(overflow,false,'dialog horizontal overflow')
  await d.screenshot({path:join(output,(az?'az390':'en1440')+'.png')})
  assert.deepEqual(errors,[])
  report.push({locale:az?'az':'en',width,actualNativeReedInstances:2,actualNativeButterfly:1,phaseChangedPixels:true,moveAndSaveReopenExact:true,sourceFramesUnchanged:before.length,nativeAnchor:true,collisionBlocked:true,staticBrushWithAnimatedDecor:true,varietyDisabled:true,brushPreviewSaveUndoExact:true,noHorizontalOverflow:true})
  await page.close()
 }
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: native animated decor UI EN1440 and AZ390 placement, independent phase, move, save/reopen, static brush preview/save/Undo.')
}finally{await browser?.close();await server.stop()}
