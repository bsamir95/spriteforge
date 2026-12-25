import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {testServer} from './test-server.js'
const output=resolve(process.argv[2]??'output/world-scene-browser')
mkdirSync(output,{recursive:true})
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 const report=[]
 for(const [az,width] of [[false,1440],[true,390]]){
  const page=await browser.newPage({viewport:{width,height:950},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(35000)
  const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const map=(await api('tileset.save',{name:'Ordinary map '+width,grid:['11','11']})).result
  const p=(await api('image.import',{png:readFileSync('sample/asset-production-pro/pilot12-undergrowth/meadow-tuft.png').toString('base64'),name:'Existing native tuft '+width})).result
  const version=(await api('workspace.inspect')).version
  await page.goto(server.url);await page.waitForFunction(async v=>{try{return (await import('/app.js')).s.version===v}catch{return false}},version)
  const d=page.getByRole('dialog'),sel=n=>d.locator('[name='+n+']'),button=key=>d.locator('[data-graph='+key+']')
  const pending=tool=>page.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const capture=async(tool,fn)=>{const wait=pending(tool);await fn();const r=await(await wait).json();assert.ok(r.ok,r.error?.message);return r.result}
  const ready=()=>page.waitForFunction(()=>document.querySelector('[data-graph=save]')?.disabled===false)
  await page.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
  await d.getByRole('button',{name:az?'Terrain dünyası':'Terrain World',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('[data-world=save]')?.disabled===false)
  const saved=await capture('terrain.world.save',()=>d.locator('[data-world=save]').click())
  await page.waitForFunction(()=>document.querySelector('[data-world=scene]')?.disabled===false)
  await d.locator('[data-world=scene]').click();await ready()
  assert.equal(await sel('graphMap').inputValue(),saved.assetId)
  await sel('graphAnchor').selectOption('2,12')
  const spawned=await capture('scene.stage.preview',()=>button('spawn').click());await ready()
  assert.deepEqual(spawned.scene.spawn,[2,12]);assert.equal(spawned.graph.originY,72)
  await sel('graphAnchor').selectOption('8,10');await sel('graphProp').selectOption(p.assetId)
  const placed=await capture('scene.stage.preview',()=>button('place').click());await ready()
  assert.equal(placed.scene.props.length,1);assert.deepEqual([placed.scene.props[0].x,placed.scene.props[0].y],placed.graph.nodes.find(n=>n.x===8&&n.y===10).pixel)
  const animated=await capture('scene.stage.preview',()=>sel('graphMotion').check());await ready()
  assert.equal(animated.graph.waterMotion,true);assert.ok(await button('phaser').isDisabled())
  await sel('graphName').fill('Graph scene review '+width)
  const scene=await capture('scene.stage.save',()=>button('save').click())
  await ready()
  await sel('graphSaved').selectOption(scene.assetId)
  const reopened=await capture('scene.stage.preview',()=>button('open').click());await ready()
  assert.deepEqual(reopened.scene,animated.scene);assert.equal(reopened.data,animated.data)
  const [godot]=await Promise.all([page.waitForEvent('download'),button('godot').click()])
  assert.equal(godot.suggestedFilename(),'terrain-graph-scene-godot.zip')
  await ready()
  await d.locator('#graph-preview-wrap').scrollIntoViewIfNeeded()
  assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth+2),false)
  await d.screenshot({path:join(output,(az?'az390':'en1440')+'.png')})
  await d.locator('#graph-preview-wrap').screenshot({path:join(output,(az?'az390':'en1440')+'-board.png')})
  await capture('scene.stage.preview',()=>sel('graphMotion').uncheck());await ready()
  const [phaser]=await Promise.all([page.waitForEvent('download'),button('phaser').click()])
  assert.equal(phaser.suggestedFilename(),'terrain-graph-scene-phaser.zip')
  await ready()
  await button('native').click()
  await d.locator('#stage-board [data-stage-cell]').first().waitFor()
  await sel('stageMap').selectOption(map.assetId)
  await page.waitForFunction(()=>document.querySelector('[data-stage=save]')?.disabled===false)
  assert.equal(await d.locator('#stage-board [data-stage-cell]').count(),4)
  assert.deepEqual(errors,[])
  report.push({locale:az?'az':'en',width,terrainWorldSaveAndOpen:true,projectedSpawn:[2,12],staticProp:placed.scene.props[0],motionGate:true,sceneReopenExact:true,nativeTilemapUnchanged:true,noOverflow:true})
  await page.close()
 }
 writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('GRAPH_SCENE_BROWSER_PASS EN1440/AZ390')
}finally{await browser?.close();await server.stop()}
