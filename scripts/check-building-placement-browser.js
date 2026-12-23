import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

const out=resolve(process.argv[2]??'output/building-placement-browser');await mkdir(out,{recursive:true})
const server=await testServer();let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(22000)
 await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
 const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
 const change=(tool,args={},open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
 const map=(await change('tileset.save',{name:'Building placement terrain',grid:Array(10).fill('000000000000')},true))
 const recipe={name:'Long L courtyard-free house',plan:{width:4,height:5,rooms:[{id:'front',x:0,y:0,width:3,height:3,roof:'gable-x',kind:'room',wallHeight:24},{id:'extension',x:0,y:3,width:1,height:2,roof:'gable-y',kind:'room',wallHeight:24}]},appearance:{seed:17,cellSize:16,roofPitch:8,facade:'plaster'}}
 const version=(await api('workspace.inspect')).version
 const reviewed=(await api('building_constructor.preview',{recipe,expectedVersion:version})).result
 assert.ok(reviewed.collisionRects.length>4)
 const saved=await change('building_constructor.apply',{recipe,expectedVersion:version,fingerprint:reviewed.fingerprint},true)
 const assetId=saved.assetId,asset=(await api('asset.inspect',{assetId})).result.asset
 const d=page.getByRole('dialog'),open=async()=>{
   await page.getByRole('button',{name:'Environment',exact:true}).click()
   await d.getByRole('button',{name:'Scene Editor',exact:true}).click()
   await d.getByText('Scene preview ready.',{exact:true}).waitFor()
 }
 const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
 const get=async event=>{const j=await(await event).json();assert.ok(j.ok,j.error?.message);return j}
 const boardCell=(x,y)=>d.locator('[data-stage-cell="'+x+','+y+'"]')
 await open()
 const mapSelect=d.locator('[name=stageMap]')
 if(await mapSelect.inputValue()!==map.assetId){const p=pending('scene.stage.preview');await mapSelect.selectOption(map.assetId);await get(p)}
 await d.locator('[name=stageMode]').selectOption('place');await d.locator('[name=stageProp]').selectOption(assetId)
 await d.locator('[name=stageCollision]').check()
 assert.ok(await d.getByText('The saved building uses its reviewed native footprint; edited artwork requires manual collision.',{exact:true}).isVisible())
 const v=(await api('workspace.inspect')).version,p=pending('building_constructor.placement'),sceneResult=pending('scene.stage.preview')
 await boardCell(2,4).click();const placement=await get(p),scene=await get(sceneResult)
 assert.equal(placement.version,v);assert.deepEqual(scene.result.scene.props[0],placement.result.prop);assert.equal(scene.result.scene.props[0].collisionFootprints.length,reviewed.collisionRects.length)
 assert.deepEqual(scene.result.scene.props[0].anchor,reviewed.pivot)
 await d.getByText('Scene preview ready.',{exact:true}).waitFor()
 await d.locator('#stage-board').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'building-scene-native.png')})
 await d.locator('[name=stageName]').fill('Native room collision scene')
 const ss=pending('scene.stage.save');await d.getByRole('button',{name:'Save scene',exact:true}).click();const stored=await get(ss)
 assert.deepEqual(stored.result.scene.props[0].collisionFootprints,placement.result.prop.collisionFootprints)
 await d.getByRole('button',{name:'Close',exact:true}).click()
 // Edit one source layer and verify the canonical placement helper rejects the stale bitmap.
 await change('draw.stroke',{assetId,layerId:asset.layers.at(-1).id,kind:'rectangle',filled:true,color:'#ff00ff',points:[[3,3],[4,4]]})
 await open();await d.locator('[name=stageMode]').selectOption('place');await d.locator('[name=stageProp]').selectOption(assetId);await d.locator('[name=stageCollision]').check()
 const rejected=pending('building_constructor.placement');await boardCell(2,4).click();const bad=await(await rejected).json();assert.equal(bad.ok,false);assert.match(bad.error.message,/changed/i)
 await d.locator('#err').waitFor({state:'visible'});assert.match(await d.locator('#err').textContent(),/changed/i);assert.equal(await d.locator('[name=placedProp] option').count(),0)
 // The explicit no-collision choice still places the edited sprite with the current native anchor.
 await d.locator('[name=stageCollision]').uncheck();const manual=pending('scene.stage.preview');await boardCell(2,4).click();const raw=(await get(manual)).result.scene.props[0]
 assert.equal(raw.assetId,assetId);assert.deepEqual(raw.anchor,reviewed.pivot);assert.equal(raw.collisionFootprints,undefined);assert.equal(raw.collision,undefined)
 assert.deepEqual(errors,[]);await writeFile(join(out,'report.json'),JSON.stringify({nativePlacement:true,canonicalStripCount:placement.result.prop.collisionFootprints.length,oneSceneSave:true,editedBuildingRejected:true,manualWithoutCollision:true,errors},null,2))
 console.log('PASS: Scene Editor uses reviewed native constructor colliders, rejects edited artwork and allows explicit collision-free placement.')
}finally{await browser?.close();await server.stop()}
